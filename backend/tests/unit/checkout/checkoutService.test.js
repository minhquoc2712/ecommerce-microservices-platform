'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const cartRepository = require('../../../cart/repositories/cartRepository');
const productRepository = require('../../../catalog/repositories/productRepository');
const variantRepository = require('../../../catalog/repositories/variantRepository');
const inventoryService = require('../../../inventory/services/inventoryService');
const orderRepository = require('../../../orders/repositories/orderRepository');
const paymentService = require('../../../payment/services/paymentService');
const checkoutService = require('../../../checkout/services/checkoutService');

const variantId = '507f1f77bcf86cd799439011';
const productId = '507f1f77bcf86cd799439012';
const userId = '507f1f77bcf86cd799439013';

function mockCatalog(t) {
  t.mock.method(variantRepository, 'findByIds', async () => [{
    _id: { toString: () => variantId },
    productId: { toString: () => productId },
    sku: 'SKU-1',
    attributes: { color: 'blue' },
    price: { toString: () => '10.25' },
    stock: 5,
    isArchived: false,
  }]);
  t.mock.method(productRepository, 'findByIds', async () => [{
    _id: { toString: () => productId },
    name: 'Test product',
    isArchived: false,
  }]);
}

function request(overrides = {}) {
  return {
    items: [{ variantId, quantity: 2 }],
    shippingAddress: { name: 'Taylor Doe', phone: '555-0100', address: '1 Main St' },
    paymentMethod: 'MOCK_GATEWAY',
    ...overrides,
  };
}

test('checkout prices current catalog data, reserves stock, charges, and clears cart', async (t) => {
  mockCatalog(t);
  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({ available: true, issues: [] }));
  let deductedItems;
  t.mock.method(inventoryService, 'deductStockWithCompensation', async (items) => {
    deductedItems = items;
  });
  let savedOrder;
  t.mock.method(orderRepository, 'create', async (data) => {
    savedOrder = data;
    return { _id: { toString: () => '507f1f77bcf86cd799439014' } };
  });
  t.mock.method(paymentService, 'processMockPayment', async () => ({
    success: true,
    transactionId: 'transaction-1',
    status: 'SUCCESS',
  }));
  let clearedUserId;
  t.mock.method(cartRepository, 'clearCart', async (id) => {
    clearedUserId = id;
  });

  const result = await checkoutService.checkout(userId, request());

  assert.deepEqual(result, {
    orderId: '507f1f77bcf86cd799439014',
    totalAmount: { amount: 20.5, currency: 'USD' },
    paymentStatus: 'SUCCESS',
    transactionId: 'transaction-1',
    paymentUrl: null,
  });
  assert.equal(savedOrder.totalAmount.toString(), '20.50');
  assert.equal(savedOrder.items[0].productName, 'Test product');
  assert.deepEqual(deductedItems, [{ variantId, quantity: 2 }]);
  assert.equal(clearedUserId, userId);
});

test('checkout does not create an order or clear the cart when stock is insufficient', async (t) => {
  mockCatalog(t);
  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({
    available: false,
    issues: [{ field: `items.${variantId}`, issue: 'Insufficient stock' }],
  }));
  t.mock.method(orderRepository, 'create', async () => {
    assert.fail('Order must not be created');
  });
  t.mock.method(cartRepository, 'clearCart', async () => {
    assert.fail('Cart must not be cleared');
  });

  await assert.rejects(
    checkoutService.checkout(userId, request()),
    (err) => err.code === 'INSUFFICIENT_STOCK'
  );
});

test('checkout restores stock and leaves the cart intact when mock payment fails', async (t) => {
  mockCatalog(t);
  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({ available: true, issues: [] }));
  t.mock.method(inventoryService, 'deductStockWithCompensation', async () => { });

  let restoredItems;
  t.mock.method(inventoryService, 'restoreStock', async (items) => {
    restoredItems = items;
  });

  const mockOrderId = '507f1f77bcf86cd799439014';
  t.mock.method(orderRepository, 'create', async () => ({
    _id: { toString: () => mockOrderId },
  }));

  let updateStatusArgs = null;
  t.mock.method(orderRepository, 'updateStatusGuarded', async (...args) => {
    updateStatusArgs = args;
    return { _id: mockOrderId, items: request().items, pendingEffect: 'RESTOCK' };
  });
  t.mock.method(orderRepository, 'clearPendingEffect', async () => {});

  t.mock.method(paymentService, 'processMockPayment', async () => ({
    success: false,
    transactionId: 'transaction-failed',
    status: 'FAILED',
  }));

  t.mock.method(cartRepository, 'clearCart', async () => {
    assert.fail('Cart must remain available for retry');
  });

  await assert.rejects(
    checkoutService.checkout(userId, request()),
    (err) => err.code === 'PAYMENT_FAILED'
  );

  assert.deepEqual(restoredItems, [{ variantId, quantity: 2 }]);

  // Additional Assert for CANCELLED status verification
  assert.ok(updateStatusArgs, 'updateStatusGuarded function must be called');
  assert.equal(updateStatusArgs[0].toString(), mockOrderId, 'Must update the correct order ID');
  assert.equal(updateStatusArgs[1], 'PENDING', 'Previous status must be PENDING');
  assert.equal(updateStatusArgs[2], 'CANCELLED', 'New status must be CANCELLED');
});

test('checkout validates shipping details and payment method', async () => {
  await assert.rejects(
    checkoutService.checkout(userId, request({
      shippingAddress: { address: '1 Main St' },
      paymentMethod: 'UNKNOWN',
    })),
    (err) => err.code === 'VALIDATION_FAILED' && err.details.length === 3
  );
});