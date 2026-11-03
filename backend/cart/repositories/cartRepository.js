'use strict';

const mongoose = require('mongoose');
const { Cart } = require('../models/Cart');

async function findByUserId(userId) {
  if (!userId) return null;
  return Cart.findOne({ userId }).lean();
}

async function findById(id) {
  if (!id) return null;
  return Cart.findById(id).lean();
}

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }
  return cart;
}

async function saveItems(userId, items, totalAmount = 0) {
  const decimalTotal = mongoose.Types.Decimal128.fromString(Number(totalAmount || 0).toFixed(2));
  return Cart.findOneAndUpdate(
    { userId },
    { $set: { items, totalAmount: decimalTotal } },
    { upsert: true, returnDocument: 'after' }
  );
}

async function clearCart(userId, options = {}) {
  const decimalZero = mongoose.Types.Decimal128.fromString('0.00');
  return Cart.findOneAndUpdate(
    { userId },
    { $set: { items: [], totalAmount: decimalZero } },
    { returnDocument: 'after', ...options }
  );
}

module.exports = {
  findByUserId,
  findById,
  getOrCreateCart,
  saveItems,
  clearCart,
};
