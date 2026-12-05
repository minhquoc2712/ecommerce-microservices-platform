'use strict';

const mongoose = require('mongoose');
const { Order } = require('../models/Order');

async function create(orderData, options = {}) {
  const order = new Order(orderData);
  return order.save(options);
}

async function findById(orderId) {
  if (!mongoose.isObjectIdOrHexString(orderId)) return null;
  return Order.findById(orderId).lean();
}

function trackingFilter(lookup) {
  if (!lookup) return {};
  const code = lookup.replace(/^#/, '').toLowerCase();
  const matches = [{ 'shipment.trackingCode': lookup }];
  if (/^[0-9a-f]{24}$/.test(code)) matches.push({ _id: code });
  if (/^[0-9a-f]{6}$/.test(code)) {
    matches.push({ $expr: { $eq: [{ $substrBytes: [{ $toString: '$_id' }, 18, 6] }, code] } });
  }
  return { $or: matches };
}

async function findAll(filter = {}, { skip = 0, limit = 20, sort = { createdAt: -1, _id: -1 } } = {}) {
  return Order.find(filter)
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
}

async function countAll(filter = {}) {
  return Order.countDocuments(filter);
}

/**
 * Guarded status update to prevent race conditions (e.g. only update if status matches expected)
 */
async function updateStatusGuarded(orderId, expectedStatus, newStatus, extra = {}, options = {}) {
  const query = { _id: orderId };
  if (expectedStatus) {
    query.status = Array.isArray(expectedStatus) ? { $in: expectedStatus } : expectedStatus;
  }

  const update = {
    $set: {
      status: newStatus,
      updatedAt: new Date(),
      ...extra,
    },
  };

  if (options && options.historyEntry) {
    const entries = [...(options.previousHistory || []), options.historyEntry];
    update.$push = { statusHistory: { $each: entries } };
  }

  return Order.findOneAndUpdate(query, update, { returnDocument: 'after' }).lean();
}

async function clearPendingEffect(orderId, effect) {
  return Order.updateOne({ _id: orderId, pendingEffect: effect }, { $unset: { pendingEffect: 1 } });
}

// Sales are counted only once the parcel reaches the customer.
async function deliveredUnitsByProduct(productIds) {
  const rows = await Order.aggregate([
    { $match: { status: { $in: ['DELIVERED', 'COMPLETED'] } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.variantId', units: { $sum: '$items.quantity' } } },
    { $lookup: { from: 'variants', localField: '_id', foreignField: '_id', as: 'variant' } },
    { $unwind: '$variant' },
    { $match: { 'variant.productId': { $in: productIds } } },
    { $group: { _id: '$variant.productId', units: { $sum: '$units' } } },
  ]);
  return new Map(rows.map(row => [String(row._id), row.units]));
}

module.exports = {
  deliveredUnitsByProduct,
  clearPendingEffect,
  create,
  findById,
  trackingFilter,
  findAll,
  countAll,
  updateStatusGuarded,
};
