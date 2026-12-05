'use strict';

const mongoose = require('mongoose');
const cartRepository = require('../../cart/repositories/cartRepository');
const productRepository = require('../../catalog/repositories/productRepository');
const variantRepository = require('../../catalog/repositories/variantRepository');
const inventoryService = require('../../inventory/services/inventoryService');
const orderRepository = require('../../orders/repositories/orderRepository');
const { ORDER_STATUS } = require('../../orders/models/Order');
const { settleOrder } = require('../../orders/services/orderEffects');
const paymentService = require('../../payment/services/paymentService');
const couponService = require('../../coupons/services/couponService');

const PAYMENT_METHODS = Object.freeze(['COD', 'MOCK_GATEWAY']);

function _validationError(message, details = []) {
  const err = new Error(message);
  err.code = 'VALIDATION_FAILED';
  err.details = details;
  return err;
}

function _validateRequest({ items, shippingAddress, paymentMethod }) {
  const details = [];

  if (!Array.isArray(items) || items.length === 0) {
    details.push({ field: 'items', issue: 'At least one item is required' });
  } else {
    items.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        details.push({ field: `items.${index}`, issue: 'Item must be an object' });
        return;
      }
      if (
        typeof item.variantId !== 'string' ||
        !/^[a-f\d]{24}$/i.test(item.variantId)
      ) {
        details.push({ field: `items.${index}.variantId`, issue: 'A valid variantId is required' });
      }
      if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
        details.push({ field: `items.${index}.quantity`, issue: 'Quantity must be a positive integer' });
      }
    });
  }

  if (!shippingAddress || typeof shippingAddress !== 'object' || Array.isArray(shippingAddress)) {
    details.push({ field: 'shippingAddress', issue: 'Recipient name, phone, and address are required' });
  } else {
    for (const field of ['name', 'phone', 'address']) {
      if (typeof shippingAddress[field] !== 'string' || !shippingAddress[field].trim()) {
        details.push({ field: `shippingAddress.${field}`, issue: `${field} is required` });
      }
    }
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    details.push({ field: 'paymentMethod', issue: 'Payment method must be COD or MOCK_GATEWAY' });
  }

  if (details.length > 0) {
    throw _validationError('Invalid checkout request', details);
  }
}

function _normalizeItems(items) {
  const quantities = new Map();
  for (const item of items) {
    const key = item.variantId.toLowerCase();
    const quantity = (quantities.get(key) || 0) + item.quantity;
    if (!Number.isSafeInteger(quantity)) {
      throw _validationError('Combined item quantity exceeds the supported limit', [
        { field: `items.${key}`, issue: 'Quantity is too large' },
      ]);
    }
    quantities.set(key, quantity);
  }
  return Array.from(quantities, ([variantId, quantity]) => ({ variantId, quantity }));
}

function _moneyFromCents(cents) {
  return {
    amount: cents / 100,
    currency: 'USD',
  };
}

function _decimalFromCents(cents) {
  const amount = `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
  return mongoose.Types.Decimal128.fromString(amount);
}

async function _buildOrderItems(items) {
  const variants = await variantRepository.findByIds(items.map((item) => item.variantId));
  const variantsById = new Map(variants.map((variant) => [variant._id.toString(), variant]));
  const missingVariantIds = items
    .filter((item) => !variantsById.has(item.variantId))
    .map((item) => item.variantId);

  if (missingVariantIds.length > 0) {
    throw _validationError('One or more variants are unavailable', missingVariantIds.map((id) => ({
      field: `items.${id}`,
      issue: 'Variant was not found',
    })));
  }

  const productIds = [...new Set(variants.map((variant) => variant.productId.toString()))];
  const products = await productRepository.findByIds(productIds);
  const productsById = new Map(products.map((product) => [product._id.toString(), product]));
  let totalCents = 0;
  const orderItems = items.map(({ variantId, quantity }) => {
    const variant = variantsById.get(variantId);
    const product = productsById.get(variant.productId.toString());
    if (variant.isArchived || !product || product.isArchived) {
      throw _validationError('One or more variants are unavailable', [
        { field: `items.${variantId}`, issue: 'Variant or product is archived or unavailable' },
      ]);
    }

    const price = Number(variant.price.toString());
    if (!Number.isFinite(price) || price < 0) {
      throw new Error(`Variant ${variantId} has an invalid catalog price`);
    }
    const unitPriceCents = Math.round(price * 100);
    const subtotalCents = unitPriceCents * quantity;
    if (!Number.isSafeInteger(subtotalCents) || !Number.isSafeInteger(totalCents + subtotalCents)) {
      throw _validationError('Order total exceeds the supported limit');
    }
    totalCents += subtotalCents;

    const imageUrl = Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : null;

    return {
      variantId,
      sku: variant.sku,
      productId: product._id,
      productName: product.name,
      imageUrl,
      attributes: variant.attributes || {},
      priceAtPurchase: _decimalFromCents(unitPriceCents),
      quantity,
    };
  });

  return { orderItems, totalCents };
}

// Check the coupon (if the customer sent one) against the subtotal.
async function _findCouponDiscount(couponCode, subtotalCents, userId) {
  const hasCouponCode = couponCode !== undefined && couponCode !== null && couponCode !== '';
  if (!hasCouponCode) {
    return { appliedCouponCode: null, discountCents: 0 };
  }

  const checked = await couponService.checkCouponForSubtotal(couponCode, subtotalCents, userId);
  return { appliedCouponCode: checked.coupon.code, couponId: checked.coupon._id, discountCents: checked.discountCents };
}

// Take one use of the coupon. If that fails, put the reserved stock back and rethrow the error.
async function _reserveCouponUse(discount, subtotalCents, normalizedItems, userId) {
  if (discount.appliedCouponCode === null) {
    return;
  }

  try {
    await couponService.reserveCouponUse(discount.appliedCouponCode, discount.couponId, subtotalCents, userId);
  } catch (error) {
    await inventoryService.restoreStock(normalizedItems);
    throw error;
  }
}

/**
 * Validate and place a customer's order using fresh catalog prices and inventory.
 */
async function checkout(userId, { items, shippingAddress, paymentMethod, paymentInfo, couponCode }) {
  _validateRequest({ items, shippingAddress, paymentMethod });
  const normalizedItems = _normalizeItems(items);
  const { orderItems, totalCents: subtotalCents } = await _buildOrderItems(normalizedItems);

  const discount = await _findCouponDiscount(couponCode, subtotalCents, userId);
  const totalCents = subtotalCents - discount.discountCents;

  const stockCheck = await inventoryService.checkStockAvailability(normalizedItems);
  if (!stockCheck.available) {
    const err = new Error('One or more items do not have enough stock');
    err.code = 'INSUFFICIENT_STOCK';
    err.details = stockCheck.issues;
    throw err;
  }

  await inventoryService.deductStockWithCompensation(normalizedItems);
  await _reserveCouponUse(discount, subtotalCents, normalizedItems, userId);

  let order;
  try {
    order = await orderRepository.create({
      userId,
      totalAmount: _decimalFromCents(totalCents),
      couponCode: discount.appliedCouponCode,
      couponId: discount.couponId,
      couponUsageTracked: Boolean(discount.couponId),
      discountAmount: _decimalFromCents(discount.discountCents),
      paymentMethod,
      deliveryInfo: {
        name: shippingAddress.name.trim(),
        phone: shippingAddress.phone.trim(),
        address: shippingAddress.address.trim(),
      },
      items: orderItems,
      statusHistory: [
        {
          status: ORDER_STATUS.PENDING,
          at: new Date(),
          actorRole: 'CUSTOMER',
          note: paymentMethod === 'COD' ? 'Order placed (Cash on Delivery)' : 'Order placed',
        },
      ],
    });
  } catch (err) {
    await inventoryService.restoreStock(normalizedItems);
    await couponService.releaseCouponUse(discount.appliedCouponCode, undefined, discount.couponId, userId);
    throw err;
  }

  let paymentStatus = 'NOT_REQUIRED';
  let transactionId = null;
  if (paymentMethod === 'MOCK_GATEWAY') {
    try {
      const payment = await paymentService.processMockPayment({
        amount: totalCents / 100,
        idempotencyKey: `checkout:${order._id.toString()}`,
        orderId: order._id.toString(),
        paymentMethod,
        paymentInfo: paymentInfo && typeof paymentInfo === 'object' ? paymentInfo : {},
      });
      paymentStatus = payment.status;
      transactionId = payment.transactionId;

      if (!payment.success) {
        const err = new Error('Mock payment was declined');
        err.code = 'PAYMENT_FAILED';
        err.details = [{ field: 'payment', issue: 'Payment was declined; cart items remain available for retry' }];
        throw err;
      }
    } catch (err) {
      const reason = err.code === 'PAYMENT_FAILED' ? 'Payment failed' : 'Payment processing failed';
      const cancelled = await orderRepository.updateStatusGuarded(order._id, ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED,
        { cancelReason: reason, pendingEffect: 'RESTOCK' }, {
          historyEntry: { status: ORDER_STATUS.CANCELLED, at: new Date(), actorRole: 'SYSTEM', note: reason },
        });
      if (cancelled) await settleOrder(cancelled);
      throw err;
    }
  }

  try {
    await cartRepository.clearCart(userId);
  } catch (cartErr) {
    console.error(`[Checkout] Failed to clear cart for user ${userId} on order ${order._id.toString()}`, cartErr);
  }

  const result = {
    orderId: order._id.toString(),
    totalAmount: _moneyFromCents(totalCents),
    paymentStatus,
    transactionId,
    paymentUrl: null,
  };

  // Only orders that used a coupon show the coupon fields.
  if (discount.appliedCouponCode !== null) {
    result.couponCode = discount.appliedCouponCode;
    result.discountAmount = _moneyFromCents(discount.discountCents);
  }
  return result;
}

module.exports = { checkout };