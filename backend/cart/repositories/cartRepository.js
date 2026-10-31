'use strict';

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

async function clearCart(userId, options = {}) {
  return Cart.findOneAndUpdate(
    { userId },
    { $set: { items: [], totalAmount: 0 } },
    { new: true, ...options }
  );
}

module.exports = {
  findByUserId,
  findById,
  getOrCreateCart,
  clearCart,
};
