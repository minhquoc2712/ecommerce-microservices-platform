'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const cartRepository = require('../../../cart/repositories/cartRepository');
const variantRepository = require('../../../catalog/repositories/variantRepository');
const productRepository = require('../../../catalog/repositories/productRepository');
const cartService = require('../../../cart/services/cartService');

const userId = '507f1f77bcf86cd799439011';
const cartId = '507f1f77bcf86cd799439012';
const productId = '507f1f77bcf86cd799439013';
const variantId = '507f1f77bcf86cd799439014';

test('cartService - getCart recalculates live prices and caps quantity with stockWarning when stock drops', async (t) => {
  t.mock.method(cartRepository, 'getOrCreateCart', async () => ({
    _id: { toString: () => cartId },
    items: [{ variantId: { toString: () => variantId }, quantity: 5 }],
  }));

  t.mock.method(variantRepository, 'findById', async () => ({
    _id: { toString: () => variantId },
    productId: { toString: () => productId },
    sku: 'KBD-75-TAC',
    attributes: { switch: 'Tactile Brown' },
    price: { toString: () => '89.00' },
    stock: 3,
    isArchived: false,
  }));

  t.mock.method(productRepository, 'findById', async () => ({
    _id: { toString: () => productId },
    name: 'Mechanical Keyboard',
    images: ['https://example.com/kbd.jpg'],
    isArchived: false,
  }));

  const cart = await cartService.getCart(userId);

  assert.equal(cart.id, cartId);
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 3);
  assert.equal(cart.items[0].availableStock, 3);
  assert.equal(cart.items[0].stockWarning, 'Only 3 left in stock');
  assert.deepEqual(cart.items[0].subtotal, { amount: 267, currency: 'USD' });
  assert.deepEqual(cart.totalAmount, { amount: 267, currency: 'USD' });
});

test('cartService - addItem increments quantity and saves cart when stock is sufficient', async (t) => {
  let savedItems = [{ variantId: { toString: () => variantId }, quantity: 1 }];

  t.mock.method(cartRepository, 'getOrCreateCart', async () => ({
    _id: { toString: () => cartId },
    items: savedItems,
  }));

  t.mock.method(cartRepository, 'saveItems', async (_uid, nextItems) => {
    savedItems = nextItems.map((i) => ({
      variantId: { toString: () => i.variantId },
      quantity: i.quantity,
    }));
  });

  t.mock.method(variantRepository, 'findById', async () => ({
    _id: { toString: () => variantId },
    productId: { toString: () => productId },
    sku: 'HDP-ANC-RG',
    attributes: { color: 'Rose Gold' },
    price: { toString: () => '129.00' },
    stock: 10,
    isArchived: false,
  }));

  t.mock.method(productRepository, 'findById', async () => ({
    _id: { toString: () => productId },
    name: 'Wireless Headphones',
    images: [],
    isArchived: false,
  }));

  const updated = await cartService.addItem(userId, { variantId, quantity: 2 });

  assert.equal(updated.items[0].quantity, 3);
  assert.deepEqual(updated.totalAmount, { amount: 387, currency: 'USD' });
});

test('cartService - addItem throws INSUFFICIENT_STOCK when requested quantity exceeds available stock', async (t) => {
  t.mock.method(cartRepository, 'getOrCreateCart', async () => ({
    _id: { toString: () => cartId },
    items: [{ variantId: { toString: () => variantId }, quantity: 2 }],
  }));

  t.mock.method(variantRepository, 'findById', async () => ({
    _id: { toString: () => variantId },
    productId: { toString: () => productId },
    sku: 'KBD-75-TAC',
    price: { toString: () => '89.00' },
    stock: 3,
    isArchived: false,
  }));

  t.mock.method(productRepository, 'findById', async () => ({
    _id: { toString: () => productId },
    name: 'Mechanical Keyboard',
    isArchived: false,
  }));

  await assert.rejects(
    cartService.addItem(userId, { variantId, quantity: 2 }),
    (err) => err.code === 'INSUFFICIENT_STOCK'
  );
});

test('cartService - removeItem removes target variant and returns updated empty cart', async (t) => {
  let savedItems = [{ variantId: { toString: () => variantId }, quantity: 1 }];

  t.mock.method(cartRepository, 'getOrCreateCart', async () => ({
    _id: { toString: () => cartId },
    items: savedItems,
  }));

  t.mock.method(cartRepository, 'saveItems', async (_uid, nextItems) => {
    savedItems = nextItems;
  });

  const updated = await cartService.removeItem(userId, variantId);

  assert.equal(updated.items.length, 0);
  assert.deepEqual(updated.totalAmount, { amount: 0, currency: 'USD' });
});
