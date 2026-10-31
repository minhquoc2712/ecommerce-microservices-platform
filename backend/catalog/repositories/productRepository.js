'use strict';

const { Product } = require('../models/Product');

async function findById(id) {
  if (!id) return null;
  return Product.findById(id).lean();
}

async function findByIds(ids) {
  if (!ids || ids.length === 0) return [];
  return Product.find({ _id: { $in: ids } }).lean();
}

async function create(data) {
  const product = new Product(data);
  return product.save();
}

module.exports = { findById, findByIds, create };
