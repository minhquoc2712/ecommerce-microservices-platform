'use strict';

const { Order } = require('../models/Order');

async function create(orderData, options = {}) {
  const order = new Order(orderData);
  return order.save(options);
}

async function findById(orderId) {
  if (!orderId) return null;
  return Order.findById(orderId).lean();
}

async function findByUserId(userId, { status, skip = 0, limit = 10 } = {}) {
  const query = { userId };
  if (status) query.status = status;
  return Order.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

async function countByUserId(userId, { status } = {}) {
  const query = { userId };
  if (status) query.status = status;
  return Order.countDocuments(query);
}

async function findAll(filter = {}, { skip = 0, limit = 20, sort = { createdAt: -1 } } = {}) {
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
    update.$push = { statusHistory: options.historyEntry };
  }

  return Order.findOneAndUpdate(query, update, { new: true }).lean();
}

module.exports = {
  create,
  findById,
  findByUserId,
  countByUserId,
  findAll,
  countAll,
  updateStatusGuarded,
};
