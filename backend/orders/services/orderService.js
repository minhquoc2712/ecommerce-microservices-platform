'use strict';

const orderRepository = require('../repositories/orderRepository');
const { settleOrder } = require('./orderEffects');
const { PaymentTransaction } = require('../../payment/models/PaymentTransaction');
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
    shipperName: shipment.shipperName, shipperPhone: shipment.shipperPhone, estimatedDate: shipment.estimatedDate,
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
        actorRole: 'SYSTEM',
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

  const detail = {
    ...summary,
    deliveryInfo: order.deliveryInfo || {},
    hasDeliveryPhoto: Boolean(order.hasDeliveryPhoto),
    receipt: order.receipt?.confirmedAt ? {
      confirmedAt: order.receipt.confirmedAt, deliveryRating: order.receipt.deliveryRating || null, hasPhoto: Boolean(order.receipt.hasPhoto),
    } : null,
    notReceivedReport: order.notReceivedReport?.reportedAt ? {
      reportedAt: order.notReceivedReport.reportedAt, note: order.notReceivedReport.note || '',
    } : null,
    paymentMethod: order.paymentMethod || 'MOCK_GATEWAY',
    items,
    cancelReason: order.cancelReason || null,
    shipment: _formatShipment(order.shipment),
    statusHistory: _formatStatusHistory(order),
    updatedAt: order.updatedAt ? new Date(order.updatedAt).toISOString() : summary.createdAt,
  };

  // Only orders that used a coupon show the coupon fields.
  if (order.couponCode) {
    detail.couponCode = order.couponCode;
    detail.discountAmount = _toMoney(order.discountAmount);
  }
  return detail;
}

/**
 * List orders for customer (UC6)
 */
async function getMyOrders(userId, { status, lookup, page = 1, limit = 10 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.max(1, Math.min(50, parseInt(limit, 10) || 10));
  const skip = (p - 1) * l;

  if ((lookup !== undefined && (typeof lookup !== 'string' || lookup.length > 100)) ||
      (status && !Object.values(ORDER_STATUS).includes(status))) {
    throw Object.assign(new Error('Invalid order filter'), { code: 'VALIDATION_FAILED' });
  }
  const filter = { userId, ...orderRepository.trackingFilter(lookup?.trim()) };
  if (status) filter.status = status;
  const [orders, totalItems] = await Promise.all([
    orderRepository.findAll(filter, { skip, limit: l }), orderRepository.countAll(filter),
  ]);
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
  await settleOrder(order);
  const detail = _formatOrderDetail(order);
  if (order.refundedAt) detail.refundStatus = 'Refunded';
  else if (['CANCELLED', 'RETURNED'].includes(order.status) && await PaymentTransaction.exists({ orderId, status: 'SUCCESS' })) {
    detail.refundStatus = 'Refund pending';
  }
  return detail;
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

  await settleOrder(order);
  if (typeof reason !== 'string' || reason.length > 255) {
    throw Object.assign(new Error('Enter a reason of up to 255 characters'), { code: 'VALIDATION_FAILED' });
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
    { cancelReason, pendingEffect: 'RESTOCK' },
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
  await settleOrder(updated);

  return _formatOrderDetail(updated);
}

async function refuseDelivery(orderId, userId, reason) {
  const order = await orderRepository.findById(orderId);
  if (!order || order.userId.toString() !== userId.toString()) {
    throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
  }
  if (![ORDER_STATUS.SHIPPED, ORDER_STATUS.DELIVERED].includes(order.status)) {
    throw Object.assign(new Error('Only a shipment in transit can be refused.'), { code: 'INVALID_STATUS_TRANSITION' });
  }
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 255) {
    throw Object.assign(new Error('Enter a reason of 1 to 255 characters.'), { code: 'VALIDATION_FAILED' });
  }
  await settleOrder(order);
  const updated = await orderRepository.updateStatusGuarded(orderId, order.status,
    ORDER_STATUS.RETURN_REQUESTED, {}, { previousHistory: order.statusHistory?.length ? [] : _formatStatusHistory(order), historyEntry: {
      status: ORDER_STATUS.RETURN_REQUESTED, at: new Date(), actorRole: 'CUSTOMER', note: reason.trim(),
    } });
  if (!updated) throw Object.assign(new Error('Only a shipment in transit can be refused.'), { code: 'INVALID_STATUS_TRANSITION' });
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

const previousStatus = new Map([
  ['CONFIRMED', ['PENDING']], ['SHIPPED', ['CONFIRMED']],
  ['DELIVERED', ['SHIPPED', 'DELIVERY_FAILED']], ['RETURNED', ['RETURN_REQUESTED']],
]);

async function adminUpdateStatus(orderId, newStatus, { carrier = null, trackingCode = null, note = null, shipperName, shipperPhone, estimatedDate, deliveryPhoto } = {}) {
  const order = await orderRepository.findById(orderId);
  if (!order) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
  await settleOrder(order);
  const allowedPreviousStatuses = previousStatus.get(newStatus) || [];
  if (!allowedPreviousStatuses.includes(order.status)) {
    throw Object.assign(new Error(`Cannot change order from ${order.status} to ${newStatus}.`), { code: 'INVALID_STATUS_TRANSITION' });
  }

  const cod = order.paymentMethod === 'COD';
  if (!cod && ['CONFIRMED', 'SHIPPED'].includes(newStatus)) {
    const paid = await PaymentTransaction.exists({ orderId, status: 'SUCCESS' });
    if (!paid) throw Object.assign(new Error('Waiting for payment confirmation.'), { code: 'PAYMENT_NOT_CONFIRMED' });
  }

  const now = new Date();
  const changes = {};
  const isRedelivery = order.status === 'DELIVERY_FAILED';
  if (newStatus === 'SHIPPED') changes.shipment = { carrier, trackingCode, note, shipperName, shipperPhone, estimatedDate, shippedAt: now };
  if (newStatus === 'DELIVERED') {
    if (deliveryPhoto) { changes.deliveryPhoto = deliveryPhoto; changes.hasDeliveryPhoto = true; }
    changes.shipment = { ...order.shipment, deliveredAt: now };
    if (cod) changes.pendingEffect = 'COLLECT_COD';
    if (isRedelivery) changes.notReceivedReport = { reportedAt: null, note: '' };
  }
  if (newStatus === 'RETURNED') changes.pendingEffect = 'RESTOCK';

  let deliveredNote = cod ? 'Delivered and cash payment collected.' : 'Order delivered.';
  if (isRedelivery) deliveredNote = 'The parcel was delivered again.';
  const notes = {
    CONFIRMED: 'The store accepted your order and is preparing it.',
    SHIPPED: carrier ? `Handed over to ${carrier}.` : 'The parcel has left the store.',
    DELIVERED: deliveredNote,
    RETURNED: 'The store received the returned parcel.',
  };
  const updated = await orderRepository.updateStatusGuarded(orderId, order.status, newStatus, changes, {
    previousHistory: order.statusHistory?.length ? [] : _formatStatusHistory(order),
    historyEntry: { status: newStatus, at: now, actorRole: 'SELLER_ADMIN', note: note || notes[newStatus] },
  });
  if (!updated) throw Object.assign(new Error('Order changed. Refresh its status.'), { code: 'INVALID_STATUS_TRANSITION' });
  await settleOrder(updated);
  return _formatOrderDetail(updated);
}

module.exports = {
  previousStatus,
  formatShipment: _formatShipment,
  formatStatusHistory: _formatStatusHistory,
  refuseDelivery,
  getMyOrders,
  getMyOrderDetails,
  cancelOrder,
  adminListOrders,
  adminGetOrder,
  adminUpdateStatus,
};
