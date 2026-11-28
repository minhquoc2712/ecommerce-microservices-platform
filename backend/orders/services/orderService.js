'use strict';

const orderRepository = require('../repositories/orderRepository');
const inventoryService = require('../../inventory/services/inventoryService');
const { ORDER_STATUS } = require('../models/Order');

function _toMoney(val) {
  const num = typeof val === 'number' ? val : parseFloat(val?.toString() || '0');
  return {
    amount: Number(num.toFixed(2)),
    currency: 'USD',
  };
}

function _formatOrderSummary(order) {
  const rawItems = order.items || [];
  const itemCount = rawItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const previewItems = rawItems.slice(0, 3).map((item) => ({
    productName: item.productName || '',
    imageUrl: item.imageUrl || null,
    quantity: item.quantity || 1,
  }));

  return {
    id: order._id.toString(),
    userId: order.userId ? order.userId.toString() : undefined,
    status: order.status,
    totalAmount: _toMoney(order.totalAmount),
    itemCount,
    previewItems,
    createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString(),
  };
}

function _formatShipment(shipment) {
  if (!shipment) return null;
  const hasInfo = Boolean(
    shipment.carrier || shipment.trackingCode || shipment.note || shipment.shippedAt || shipment.deliveredAt
  );
  if (!hasInfo) return null;
  return {
    carrier: shipment.carrier || null,
    trackingCode: shipment.trackingCode || null,
    note: shipment.note || null,
    shippedAt: shipment.shippedAt ? new Date(shipment.shippedAt).toISOString() : null,
    deliveredAt: shipment.deliveredAt ? new Date(shipment.deliveredAt).toISOString() : null,
  };
}

function _formatStatusHistory(order) {
  const createdIso = order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString();
  const updatedIso = order.updatedAt ? new Date(order.updatedAt).toISOString() : createdIso;
  const raw = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  const entries = raw.map((entry) => ({
    status: entry.status,
    at: entry.at ? new Date(entry.at).toISOString() : createdIso,
    actorRole: entry.actorRole || 'SYSTEM',
    note: entry.note || null,
  }));

  if (entries.length === 0) {
    entries.push({
      status: ORDER_STATUS.PENDING,
      at: createdIso,
      actorRole: 'CUSTOMER',
      note: order.paymentMethod === 'COD' ? 'Order placed (Cash on Delivery)' : 'Order placed',
    });
    if (order.status && order.status !== ORDER_STATUS.PENDING) {
      entries.push({
        status: order.status,
        at: updatedIso,
        actorRole: order.status === ORDER_STATUS.CANCELLED ? 'CUSTOMER' : 'SELLER_ADMIN',
        note: order.status === ORDER_STATUS.CANCELLED ? order.cancelReason || 'Order cancelled' : null,
      });
    }
  } else if (entries[0].status !== ORDER_STATUS.PENDING) {
    entries.unshift({
      status: ORDER_STATUS.PENDING,
      at: createdIso,
      actorRole: 'CUSTOMER',
      note: order.paymentMethod === 'COD' ? 'Order placed (Cash on Delivery)' : 'Order placed',
    });
  }

  return entries;
}

function _formatOrderDetail(order) {
  const summary = _formatOrderSummary(order);
  const items = (order.items || []).map((item) => {
    const priceAtPurchaseNum = parseFloat(item.priceAtPurchase?.toString() || '0');
    const subtotalNum = priceAtPurchaseNum * (item.quantity || 1);

    // Conforms to OrderItem Schema in openapi-auth-checkout_4.yaml + optional imageUrl snapshot
    return {
      variantId: item.variantId ? item.variantId.toString() : '',
      sku: item.sku || '',
      productName: item.productName || '',
      imageUrl: item.imageUrl || null,
      attributes: item.attributes || {},
      priceAtPurchase: _toMoney(priceAtPurchaseNum),
      quantity: item.quantity,
      subtotal: _toMoney(subtotalNum),
    };
  });

  return {
    ...summary,
    deliveryInfo: order.deliveryInfo || {},
    paymentMethod: order.paymentMethod || 'MOCK_GATEWAY',
    items,
    cancelReason: order.cancelReason || null,
    shipment: _formatShipment(order.shipment),
    statusHistory: _formatStatusHistory(order),
    updatedAt: order.updatedAt ? new Date(order.updatedAt).toISOString() : summary.createdAt,
  };
}

/**
 * List orders for customer (UC6)
 */
async function getMyOrders(userId, { status, page = 1, limit = 10 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.max(1, Math.min(50, parseInt(limit, 10) || 10));
  const skip = (p - 1) * l;

  const orders = await orderRepository.findByUserId(userId, { status, skip, limit: l });
  const totalItems = await orderRepository.countByUserId(userId, { status });
  const totalPages = Math.ceil(totalItems / l) || (totalItems === 0 ? 0 : 1);

  return {
    items: orders.map(_formatOrderSummary),
    pagination: {
      page: p,
      limit: l,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Get single order details for customer (UC6)
 */
async function getMyOrderDetails(orderId, userId) {
  const order = await orderRepository.findById(orderId);
  if (!order || order.userId.toString() !== userId.toString()) {
    const err = new Error('Resource not found');
    err.code = 'NOT_FOUND';
    throw err;
  }
  return _formatOrderDetail(order);
}

/**
 * Cancel an order and restore stock (UC11)
 * Callable by customer (for their own pending order) or admin
 */
async function cancelOrder(orderId, { userId = null, role = 'CUSTOMER', reason = '' } = {}) {
  const order = await orderRepository.findById(orderId);
  if (!order) {
    const err = new Error('Order not found');
    err.code = 'NOT_FOUND';
    throw err;
  }

  // Authorization check for customer
  if (role !== 'SELLER_ADMIN' && (!userId || order.userId.toString() !== userId.toString())) {
    const err = new Error('Order not found');
    err.code = 'NOT_FOUND';
    throw err;
  }

  // State check: only PENDING can be cancelled
  if (order.status !== ORDER_STATUS.PENDING) {
    const err = new Error(`Only PENDING orders can be cancelled. Current status: ${order.status}`);
    err.code = 'ORDER_NOT_CANCELLABLE';
    throw err;
  }

  // Guarded update ensures atomic state transition
  const cancelReason = reason || (role === 'SELLER_ADMIN' ? 'Cancelled by Seller/Admin' : 'Cancelled by customer');
  const updated = await orderRepository.updateStatusGuarded(
    orderId,
    ORDER_STATUS.PENDING,
    ORDER_STATUS.CANCELLED,
    { cancelReason },
    {
      historyEntry: {
        status: ORDER_STATUS.CANCELLED,
        at: new Date(),
        actorRole: role === 'SELLER_ADMIN' ? 'SELLER_ADMIN' : 'CUSTOMER',
        note: cancelReason,
      },
    }
  );

  if (!updated) {
    const err = new Error('Order could not be cancelled; state has changed');
    err.code = 'ORDER_NOT_CANCELLABLE';
    throw err;
  }

  // Restore inventory for all items (UC11)
  await inventoryService.restoreStock(order.items);

  return _formatOrderDetail(updated);
}

/**
 * Admin: list all incoming orders (UC9)
 */
async function adminListOrders({ status, startDate, endDate, page = 1, limit = 20 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (p - 1) * l;

  const filter = {};
  if (status) filter.status = status;
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  const orders = await orderRepository.findAll(filter, { skip, limit: l });
  const total = await orderRepository.countAll(filter);

  return {
    items: orders.map(_formatOrderSummary),
    page: p,
    limit: l,
    total,
  };
}

/**
 * Admin: get single order details
 */
async function adminGetOrder(orderId) {
  const order = await orderRepository.findById(orderId);
  if (!order) {
    const err = new Error('Resource not found');
    err.code = 'NOT_FOUND';
    throw err;
  }
  return _formatOrderDetail(order);
}

/**
 * Admin: advance order status (PENDING -> SHIPPED -> DELIVERED)
 */
async function adminUpdateStatus(orderId, newStatus) {
  const order = await orderRepository.findById(orderId);
  if (!order) {
    const err = new Error('Resource not found');
    err.code = 'NOT_FOUND';
    throw err;
  }

  const validTransitions = {
    [ORDER_STATUS.PENDING]: [ORDER_STATUS.SHIPPED],
    [ORDER_STATUS.SHIPPED]: [ORDER_STATUS.DELIVERED],
  };

  const allowedNext = validTransitions[order.status] || [];
  if (!allowedNext.includes(newStatus)) {
    const err = new Error(
      `Cannot change order from ${order.status} to ${newStatus}. Valid transitions are: ${allowedNext.join(', ') || 'None (terminal state)'}`
    );
    err.code = 'INVALID_STATUS_TRANSITION';
    throw err;
  }

  const updated = await orderRepository.updateStatusGuarded(
    orderId,
    order.status,
    newStatus
  );

  if (!updated) {
    const err = new Error('Status transition conflict; order was updated concurrently');
    err.code = 'INVALID_STATUS_TRANSITION';
    throw err;
  }

  return _formatOrderDetail(updated);
}

module.exports = {
  getMyOrders,
  getMyOrderDetails,
  cancelOrder,
  adminListOrders,
  adminGetOrder,
  adminUpdateStatus,
};
