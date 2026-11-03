'use strict';

const productRepository = require('../repositories/productRepository');
const variantRepository = require('../repositories/variantRepository');
const {
  ApiError,
  checkId,
  convertDecimalToMoney,
  createValidationError,
} = require('../../common/http');

const VALID_SORT_VALUES = Object.freeze(['name_asc', 'price_asc', 'price_desc', 'newest']);

function _escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function _parseListQuery(query = {}) {
  const details = [];

  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 12 : Number(query.limit);
  const sort = query.sort === undefined || query.sort === '' ? 'name_asc' : String(query.sort);
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  const category = typeof query.category === 'string' ? query.category.trim() : '';

  if (!Number.isInteger(page) || page < 1) {
    details.push({ field: 'page', issue: 'must be an integer >= 1' });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    details.push({ field: 'limit', issue: 'must be between 1 and 50' });
  }
  if (!VALID_SORT_VALUES.includes(sort)) {
    details.push({ field: 'sort', issue: `must be one of ${VALID_SORT_VALUES.join(', ')}` });
  }
  if (q.length > 100) {
    details.push({ field: 'q', issue: 'must be at most 100 characters' });
  }
  if (category.length > 100) {
    details.push({ field: 'category', issue: 'must be at most 100 characters' });
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }

  return { page, limit, sort, q, category };
}

function _formatPublicVariant(variant) {
  return {
    id: String(variant._id),
    sku: variant.sku,
    attributes: variant.attributes || {},
    price: convertDecimalToMoney(variant.price),
    stock: Number(variant.stock ?? 0),
  };
}

/**
 * Browse & search visible products (UC2 / FR-02).
 * Conforms to GET /products in docs/task3/openapi-catalog-read.yaml.
 */
async function listPublicProducts(rawQuery = {}) {
  const { page, limit, sort, q, category } = _parseListQuery(rawQuery);

  const filter = {};
  if (q) {
    filter.name = { $regex: _escapeRegex(q), $options: 'i' };
  }
  if (category) {
    filter.category = { $regex: `^${_escapeRegex(category)}$`, $options: 'i' };
  }

  const products = await productRepository.findVisible(filter);
  if (products.length === 0) {
    return {
      items: [],
      pagination: {
        page,
        limit,
        totalItems: 0,
        totalPages: 0,
      },
    };
  }

  const productIds = products.map((p) => p._id);
  const activeVariants = await variantRepository.findActiveByProductIds(productIds);
  const variantsByProduct = new Map();

  for (const variant of activeVariants) {
    const pid = String(variant.productId);
    if (!variantsByProduct.has(pid)) {
      variantsByProduct.set(pid, []);
    }
    variantsByProduct.get(pid).push(variant);
  }

  const summaries = products.map((product) => {
    const pid = String(product._id);
    const pVariants = variantsByProduct.get(pid) || [];
    const prices = pVariants.map((v) => convertDecimalToMoney(v.price).amount);
    const minAmount = prices.length > 0 ? Math.min(...prices) : 0;
    const totalStock = pVariants.reduce((sum, v) => sum + Number(v.stock ?? 0), 0);
    const images = Array.isArray(product.images) ? product.images : [];

    return {
      id: pid,
      name: product.name,
      category: product.category,
      imageUrl: images[0] ?? null,
      images,
      minPrice: {
        amount: Number(minAmount.toFixed(2)),
        currency: 'USD',
      },
      totalStock,
      inStock: totalStock > 0,
    };
  });

  if (sort === 'price_asc') {
    summaries.sort((a, b) => a.minPrice.amount - b.minPrice.amount || a.name.localeCompare(b.name));
  } else if (sort === 'price_desc') {
    summaries.sort((a, b) => b.minPrice.amount - a.minPrice.amount || a.name.localeCompare(b.name));
  } else if (sort === 'name_asc') {
    summaries.sort((a, b) => a.name.localeCompare(b.name));
  }
  // sort === 'newest' preserves _id: -1 order from productRepository.findVisible

  const totalItems = summaries.length;
  const totalPages = Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const items = summaries.slice(start, start + limit);

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Get public product details with active variants and available stock (UC3 / FR-03).
 * Conforms to GET /products/:productId in docs/task3/openapi-catalog-read.yaml.
 */
async function getPublicProductById(productId) {
  checkId(productId, 'productId');

  const product = await productRepository.findById(productId);
  if (!product || product.isArchived) {
    throw new ApiError(404, 'NOT_FOUND', 'Resource not found.');
  }

  const variants = await variantRepository.findActiveByProductId(product._id);

  return {
    id: String(product._id),
    name: product.name,
    description: product.description || '',
    category: product.category,
    images: Array.isArray(product.images) ? product.images : [],
    variants: variants.map(_formatPublicVariant),
  };
}

/**
 * List distinct categories of visible products.
 * Conforms to GET /categories in docs/task3/openapi-catalog-read.yaml.
 */
async function listCategories() {
  const categories = await productRepository.distinctCategories();
  const sorted = categories
    .filter((c) => typeof c === 'string' && c.trim() !== '')
    .sort((a, b) => a.localeCompare(b));
  return { items: sorted };
}

module.exports = {
  listPublicProducts,
  getPublicProductById,
  listCategories,
};
