'use strict';

const { Product } = require('../models/Product');

const Review = require('../../reviews/Review');

async function withRatings(products) {
  if (!products.length) return products;
  const rows = await Review.aggregate([
    { $match: { productId: { $in: products.map(product => product._id) } } },
    { $group: { _id: '$productId', average: { $avg: '$stars' }, count: { $sum: 1 } } },
  ]);
  const byId = new Map(rows.map(row => [String(row._id), row]));
  return products.map(product => {
    const row = byId.get(String(product._id));
    return { ...product, rating: row?.average ?? null, reviewCount: row?.count ?? 0 };
  });
}

async function findById(id, includeRatings = false) {
  if (!id) return null;
  const product = await Product.findById(id).lean();
  return product && includeRatings ? (await withRatings([product]))[0] : product;
}

async function findByIds(ids) {
  if (!ids || ids.length === 0) return [];
  return Product.find({ _id: { $in: ids } }).lean();
}

async function findVisible(filter = {}, includeRatings = false) {
  const products = await Product.find({ ...filter, isArchived: false })
    .sort({ _id: -1 })
    .lean();
  return includeRatings ? withRatings(products) : products;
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
