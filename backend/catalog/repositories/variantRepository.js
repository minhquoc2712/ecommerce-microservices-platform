'use strict';

const { Variant } = require('../models/Variant');

async function findById(id) {
  if (!id) return null;
  return Variant.findById(id).lean();
}

async function findByIds(ids) {
  if (!ids || ids.length === 0) return [];
  return Variant.find({ _id: { $in: ids } }).lean();
}

async function findActiveByProductIds(productIds) {
  if (!productIds || productIds.length === 0) return [];
  return Variant.find({
    productId: { $in: productIds },
    isArchived: false,
  })
    .sort({ _id: 1 })
    .lean();
}

async function findActiveByProductId(productId) {
  if (!productId) return [];
  return Variant.find({
    productId,
    isArchived: false,
  })
    .sort({ _id: 1 })
    .lean();
}

async function findBySku(sku) {
  if (!sku) return null;
  return Variant.findOne({ sku }).lean();
}

async function create(data) {
  const variant = new Variant(data);
  return variant.save();
}

/**
 * Atomically deduct stock using conditional update:
 * updates only if current stock >= quantity.
 *
 * @param {string | import('mongoose').Types.ObjectId} variantId
 * @param {number} quantity
 * @param {object} [options]
 * @returns {Promise<object | null>} Updated variant or null if insufficient stock
 */
async function deductStock(variantId, quantity, options = {}) {
  const query = {
    _id: variantId,
    stock: { $gte: quantity },
    isArchived: false,
  };
  const update = {
    $inc: { stock: -quantity },
  };
  const findOptions = { returnDocument: 'after', ...options };
  return Variant.findOneAndUpdate(query, update, findOptions).lean();
}

/**
 * Atomically restore stock on order cancellation or compensation rollback.
 *
 * @param {string | import('mongoose').Types.ObjectId} variantId
 * @param {number} quantity
 * @param {object} [options]
 * @returns {Promise<object | null>}
 */
async function restoreStock(variantId, quantity, options = {}) {
  const { orderId, ...dbOptions } = options;
  const query = { _id: variantId };
  const update = { $inc: { stock: quantity } };
  if (orderId) {
    query.restockedOrders = { $ne: orderId };
    update.$addToSet = { restockedOrders: orderId };
  }
  return Variant.findOneAndUpdate(query, update, { returnDocument: 'after', ...dbOptions }).lean();
}

module.exports = {
  findById,
  findByIds,
  findActiveByProductIds,
  findActiveByProductId,
  findBySku,
  create,
  deductStock,
  restoreStock,
};
