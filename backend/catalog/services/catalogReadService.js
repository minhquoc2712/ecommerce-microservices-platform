'use strict';

const orderRepository = require('../../orders/repositories/orderRepository');
const productRepository = require('../repositories/productRepository');
const variantRepository = require('../repositories/variantRepository');
const {
  ApiError,
  checkId,
  convertDecimalToMoney,
  createValidationError,
} = require('../../common/http');

const VALID_SORT_VALUES = Object.freeze([
  'featured',
  'best_selling',
  'name_asc',
  'price_asc',
  'price_desc',
  'rating_desc',
  'newest',
]);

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
  const brand = typeof query.brand === 'string' ? query.brand.trim() : '';
  const connection = typeof query.connection === 'string' ? query.connection.trim() : '';
  const inStockOnly = query.inStock === 'true' || query.inStock === true;
  const featuredOnly = query.featured === 'true' || query.featured === true;

  const minPrice =
    query.minPrice !== undefined && query.minPrice !== '' ? Number(query.minPrice) : null;
  const maxPrice =
    query.maxPrice !== undefined && query.maxPrice !== '' ? Number(query.maxPrice) : null;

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
  if (brand.length > 200) {
    details.push({ field: 'brand', issue: 'must be at most 200 characters' });
  }
  if (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) {
    details.push({ field: 'minPrice', issue: 'must be a number >= 0' });
  }
  if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
    details.push({ field: 'maxPrice', issue: 'must be a number >= 0' });
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }

  const brands = brand
    ? brand
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean)
    : [];

  return {
    page,
    limit,
    sort,
    q,
    category,
    brands,
    connection,
    inStockOnly,
    featuredOnly,
    minPrice,
    maxPrice,
  };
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
 * Conforms to GET /products in docs/task3/openapi-catalog-read.yaml,
 * extended with optional brand, stock, connection, featured, and price range filters.
 */
async function listPublicProducts(rawQuery = {}) {
  const {
    page,
    limit,
    sort,
    q,
    category,
    brands,
    connection,
    inStockOnly,
    featuredOnly,
    minPrice,
    maxPrice,
  } = _parseListQuery(rawQuery);

  const filter = {};
  if (q) {
    const regex = { $regex: _escapeRegex(q), $options: 'i' };
    filter.$or = [{ name: regex }, { brand: regex }, { subtitle: regex }, { category: regex }];
  }
  if (category) {
    filter.category = { $regex: `^${_escapeRegex(category)}$`, $options: 'i' };
  }
  if (brands.length > 0) {
    filter.brand = {
      $in: brands.map((b) => new RegExp(`^${_escapeRegex(b)}$`, 'i')),
    };
  }
  if (featuredOnly) {
    filter.featured = true;
  }
  if (connection) {
    filter['specs.connection'] = { $regex: _escapeRegex(connection), $options: 'i' };
  }

  const products = await productRepository.findVisible(filter, true);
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

  let summaries = products.map((product) => {
    const pid = String(product._id);
    const pVariants = variantsByProduct.get(pid) || [];
    const prices = pVariants.map((v) => convertDecimalToMoney(v.price).amount);
    const minAmount = prices.length > 0 ? Math.min(...prices) : 0;
    const maxAmount = prices.length > 0 ? Math.max(...prices) : 0;
    const totalStock = pVariants.reduce((sum, v) => sum + Number(v.stock ?? 0), 0);
    const outOfStockVariantsCount = pVariants.filter((v) => Number(v.stock ?? 0) <= 0).length;
    const images = Array.isArray(product.images) ? product.images : [];

    const variantSummaries = pVariants.slice(0, 5).map((v) => {
      const attrs = v.attributes || {};
      const label =
        attrs.color ||
        Object.values(attrs).filter(Boolean).join(' · ') ||
        v.sku;
      return {
        id: String(v._id),
        label: String(label).trim(),
        color: attrs.color ? String(attrs.color).trim() : '',
        inStock: Number(v.stock ?? 0) > 0,
        price: convertDecimalToMoney(v.price).amount,
      };
    });

    return {
      id: pid,
      name: product.name,
      brand: product.brand || '',
      subtitle: product.subtitle || '',
      category: product.category,
      specs: product.specs || {},
      rating: product.rating ?? null,
      reviewCount: product.reviewCount ?? 0,
      featured: Boolean(product.featured),
      imageUrl: images[0] ?? null,
      images,
      minPrice: {
        amount: Number(minAmount.toFixed(2)),
        currency: 'USD',
      },
      maxPrice: {
        amount: Number(maxAmount.toFixed(2)),
        currency: 'USD',
      },
      totalStock,
      inStock: totalStock > 0,
      variantCount: pVariants.length,
      outOfStockVariantsCount,
      variantSummaries,
    };
  });

  if (inStockOnly) {
    summaries = summaries.filter((item) => item.inStock);
  }
  if (minPrice !== null) {
    summaries = summaries.filter((item) => item.minPrice.amount >= minPrice);
  }
  if (maxPrice !== null) {
    summaries = summaries.filter((item) => item.minPrice.amount <= maxPrice);
  }

  if (sort === 'best_selling') {
    const sold = await orderRepository.deliveredUnitsByProduct(productIds);
    summaries = summaries.filter(item => sold.has(item.id));
    summaries.sort((a, b) => sold.get(b.id) - sold.get(a.id) || a.name.localeCompare(b.name));
  } else if (sort === 'featured') {
    summaries.sort(
      (a, b) =>
        Number(b.featured) - Number(a.featured) ||
        Number(b.inStock) - Number(a.inStock) ||
        b.rating - a.rating ||
        a.name.localeCompare(b.name)
    );
  } else if (sort === 'price_asc') {
    summaries.sort((a, b) => a.minPrice.amount - b.minPrice.amount || a.name.localeCompare(b.name));
  } else if (sort === 'price_desc') {
    summaries.sort((a, b) => b.minPrice.amount - a.minPrice.amount || a.name.localeCompare(b.name));
  } else if (sort === 'rating_desc') {
    summaries.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  } else if (sort === 'name_asc') {
    summaries.sort((a, b) => a.name.localeCompare(b.name));
  }
  // sort === 'newest' preserves _id: -1 order from productRepository.findVisible

  const totalItems = summaries.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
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

  const product = await productRepository.findById(productId, true);
  if (!product || product.isArchived) {
    throw new ApiError(404, 'NOT_FOUND', 'Resource not found.');
  }

  const variants = await variantRepository.findActiveByProductId(product._id);

  return {
    id: String(product._id),
    name: product.name,
    brand: product.brand || '',
    subtitle: product.subtitle || '',
    description: product.description || '',
    externalReviews: product.externalReviews,
    category: product.category,
    specs: product.specs || {},
    rating: product.rating ?? null,
    reviewCount: product.reviewCount ?? 0,
    featured: Boolean(product.featured),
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

/**
 * List distinct brands with product counts for sidebar filter facet.
 */
async function listBrands(rawQuery = {}) {
  const filter = {};
  if (typeof rawQuery.category === 'string' && rawQuery.category.trim() !== '') {
    filter.category = { $regex: `^${_escapeRegex(rawQuery.category.trim())}$`, $options: 'i' };
  }
  const products = await productRepository.findVisible(filter);
  const counts = new Map();
  for (const p of products) {
    const b = typeof p.brand === 'string' ? p.brand.trim() : '';
    if (!b) continue;
    counts.set(b, (counts.get(b) || 0) + 1);
  }
  const items = Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { items };
}

module.exports = {
  listPublicProducts,
  getPublicProductById,
  listCategories,
  listBrands,
};
