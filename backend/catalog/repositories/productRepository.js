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

async function findVisible(filter = {}) {
  return Product.find({ ...filter, isArchived: false })
    .sort({ _id: -1 })
    .lean();
}

async function distinctCategories() {
  return Product.distinct('category', { isArchived: false });
}

async function distinctBrands(filter = {}) {
  return Product.distinct('brand', { ...filter, isArchived: false });
}

async function create(data) {
  const product = new Product(data);
  return product.save();
}

module.exports = {
  findById,
  findByIds,
  findVisible,
  distinctCategories,
  distinctBrands,
  create,
};
