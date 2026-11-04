'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const productRepository = require('../../../catalog/repositories/productRepository');
const variantRepository = require('../../../catalog/repositories/variantRepository');
const catalogReadService = require('../../../catalog/services/catalogReadService');

const p1 = '507f1f77bcf86cd799439021';
const p2 = '507f1f77bcf86cd799439022';
const v1 = '507f1f77bcf86cd799439031';
const v2 = '507f1f77bcf86cd799439032';
const v3 = '507f1f77bcf86cd799439033';

test('catalogReadService - listPublicProducts computes minPrice, inStock, and sorts by price_asc', async (t) => {
  t.mock.method(productRepository, 'findVisible', async () => [
    {
      _id: p1,
      name: 'Smartphone Pro',
      category: 'Electronics',
      images: ['https://example.com/phone.jpg'],
      isArchived: false,
    },
    {
      _id: p2,
      name: 'Smart Watch',
      category: 'Electronics',
      images: ['https://example.com/watch.jpg'],
      isArchived: false,
    },
  ]);

  t.mock.method(variantRepository, 'findActiveByProductIds', async () => [
    {
      _id: v1,
      productId: p1,
      sku: 'PHN-128',
      attributes: { storage: '128GB' },
      price: { toString: () => '699.00' },
      stock: 12,
      isArchived: false,
    },
    {
      _id: v2,
      productId: p1,
      sku: 'PHN-256',
      attributes: { storage: '256GB' },
      price: { toString: () => '799.00' },
      stock: 0,
      isArchived: false,
    },
    {
      _id: v3,
      productId: p2,
      sku: 'WCH-44',
      attributes: { size: '44mm' },
      price: { toString: () => '249.00' },
      stock: 0,
      isArchived: false,
    },
  ]);

  const res = await catalogReadService.listPublicProducts({ sort: 'price_asc', page: 1, limit: 12 });

  assert.equal(res.items.length, 2);
  // Sorted ascending by minPrice: Smart Watch ($249) before Smartphone Pro ($699)
  assert.equal(res.items[0].name, 'Smart Watch');
  assert.equal(res.items[0].inStock, false);
  assert.deepEqual(res.items[0].minPrice, { amount: 249, currency: 'USD' });

  assert.equal(res.items[1].name, 'Smartphone Pro');
  assert.equal(res.items[1].inStock, true);
  assert.equal(res.items[1].totalStock, 12);
  assert.deepEqual(res.items[1].minPrice, { amount: 699, currency: 'USD' });
  assert.deepEqual(res.pagination, { page: 1, limit: 12, totalItems: 2, totalPages: 1 });
});

test('catalogReadService - getPublicProductById throws 404 NOT_FOUND for archived products', async (t) => {
  t.mock.method(productRepository, 'findById', async () => ({
    _id: p1,
    name: 'Archived Mouse',
    isArchived: true,
  }));

  await assert.rejects(
    catalogReadService.getPublicProductById(p1),
    (err) => err.statusCode === 404 && err.errorCode === 'NOT_FOUND'
  );
});

test('catalogReadService - listPublicProducts validates limit range', async () => {
  await assert.rejects(
    catalogReadService.listPublicProducts({ limit: 999 }),
    (err) => err.statusCode === 400 && err.errorCode === 'VALIDATION_FAILED'
  );
});
