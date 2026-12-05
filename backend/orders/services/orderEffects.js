'use strict';

const orders = require('../repositories/orderRepository');
const { PaymentTransaction } = require('../../payment/models/PaymentTransaction');
const inventory = require('../../inventory/services/inventoryService');
const coupons = require('../../coupons/services/couponService');

// Standalone MongoDB cannot transact across collections. Each write carries the order id
// so a detail read or a repeated action can finish an interrupted settlement safely.
async function settleOrder(order) {
  if (!order.pendingEffect) return;
  if (order.pendingEffect === 'RESTOCK') {
    await inventory.restoreStock(order.items, { orderId: order._id });
    await coupons.releaseCouponUse(order.couponCode, order._id, order.couponId, order.couponUsageTracked ? order.userId : undefined);
  } else if (order.pendingEffect === 'COLLECT_COD') {
    const idempotencyKey = 'cod-delivered:' + order._id;
    const collected = await PaymentTransaction.exists({ orderId: order._id, status: 'SUCCESS' });
    if (!collected) await PaymentTransaction.updateOne({ idempotencyKey }, { $setOnInsert: {
      idempotencyKey, orderId: order._id, amount: order.totalAmount,
      status: 'SUCCESS', paymentMethod: 'COD', createdAt: order.updatedAt,
    } }, { upsert: true });
  }
  await orders.clearPendingEffect(order._id, order.pendingEffect);
}

module.exports = { settleOrder };
