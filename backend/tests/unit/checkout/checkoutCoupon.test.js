'use strict';

// Tests for checkout with a coupon. Repositories and services are replaced by fakes.

const test = require('node:test');
const assert = require('node:assert/strict');
const cartRepository = require('../../../cart/repositories/cartRepository');
const productRepository = require('../../../catalog/repositories/productRepository');
const variantRepository = require('../../../catalog/repositories/variantRepository');
const inventoryService = require('../../../inventory/services/inventoryService');
const orderRepository = require('../../../orders/repositories/orderRepository');
const paymentService = require('../../../payment/services/paymentService');
const couponRepository = require('../../../coupons/repositories/couponRepository');
const checkoutService = require('../../../checkout/services/checkoutService');

const variantId = '507f1f77bcf86cd799439011';
const productId = '507f1f77bcf86cd799439012';
const userId = '507f1f77bcf86cd799439013';
const orderId = '507f1f77bcf86cd799439014';

// An object that prints as the given text (like a MongoDB id or a Decimal128 price).
function createTextObject(text) {
  return {
    toString: function convertToText() {
      return text;
    },
  };
}

// One variant that costs 100.00 dollars.
function mockCatalog(testContext) {
  testContext.mock.method(variantRepository, 'findByIds', async function fakeFindVariants() {
    return [
      {
        _id: createTextObject(variantId),
        productId: createTextObject(productId),
        sku: 'SKU-1',
        attributes: {},
        price: createTextObject('100.00'),
        stock: 5,
        isArchived: false,
      },
    ];
  });
  testContext.mock.method(productRepository, 'findByIds', async function fakeFindProducts() {
    return [{ _id: createTextObject(productId), name: 'Test product', isArchived: false }];
  });
}

function buildRequest(overrides) {
  const request = {
    items: [{ variantId: variantId, quantity: 2 }],
    shippingAddress: { name: 'Taylor Doe', phone: '555-0100', address: '1 Main St' },
    paymentMethod: 'MOCK_GATEWAY',
  };
  return Object.assign(request, overrides);
}

// A stored coupon: 10% off. Any field can be overridden.
function buildCoupon(overrides) {
  const coupon = {
    code: 'WELCOME10',
    discountType: 'PERCENT',
    discountValue: 10,
    minimumOrderAmount: 0,
    expiresAt: null,
    usageLimit: null,
    usedCount: 0,
    isActive: true,
  };
  return Object.assign(coupon, overrides);
}

// Fake everything checkout needs except the coupon parts. Returns what the test wants to look at.
function mockCheckoutSteps(testContext, paymentSucceeds) {
  const seen = { savedOrder: null, restoredItems: null, paymentAmount: null };

  mockCatalog(testContext);
  testContext.mock.method(inventoryService, 'checkStockAvailability', async function fakeCheckStock() {
    return { available: true, issues: [] };
  });
  testContext.mock.method(inventoryService, 'deductStockWithCompensation', async function fakeDeduct() {});
  testContext.mock.method(inventoryService, 'restoreStock', async function fakeRestore(items) {
    seen.restoredItems = items;
  });
  testContext.mock.method(orderRepository, 'create', async function fakeCreateOrder(data) {
    seen.savedOrder = data;
    return { _id: createTextObject(orderId) };
  });
  testContext.mock.method(orderRepository, 'updateStatusGuarded', async function fakeUpdateStatus() {
    return { ...seen.savedOrder, _id: orderId, pendingEffect: 'RESTOCK' };
  });
  testContext.mock.method(orderRepository, 'clearPendingEffect', async () => {});
  testContext.mock.method(paymentService, 'processMockPayment', async function fakePayment(paymentData) {
    seen.paymentAmount = paymentData.amount;
    if (paymentSucceeds) {
      return { success: true, transactionId: 'transaction-1', status: 'SUCCESS' };
    }
    return { success: false, transactionId: 'transaction-failed', status: 'FAILED' };
  });
  testContext.mock.method(cartRepository, 'clearCart', async function fakeClearCart() {});

  return seen;
}

test('checkout with a coupon lowers the total, takes one use, and saves the coupon on the order', async function checkCouponApplied(testContext) {
  const seen = mockCheckoutSteps(testContext, true);
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindCoupon() {
    return buildCoupon({});
  });
  let reservedCode = null;
  testContext.mock.method(couponRepository, 'addOneUseIfAvailable', async function fakeAddUse(code) {
    reservedCode = code;
    return buildCoupon({ usedCount: 1 });
  });

  const result = await checkoutService.checkout(userId, buildRequest({ couponCode: ' welcome10 ' }));

  // 2 items x 100.00 = 200.00, minus 10% = 180.00
  assert.deepEqual(result.totalAmount, { amount: 180, currency: 'USD' });
  assert.equal(result.couponCode, 'WELCOME10');
  assert.deepEqual(result.discountAmount, { amount: 20, currency: 'USD' });
  assert.equal(reservedCode, 'WELCOME10');
  assert.equal(seen.savedOrder.totalAmount.toString(), '180.00');
  assert.equal(seen.savedOrder.discountAmount.toString(), '20.00');
  assert.equal(seen.savedOrder.couponCode, 'WELCOME10');
  assert.equal(seen.paymentAmount, 180);
});

test('checkout with an invalid coupon fails before any stock is taken', async function checkInvalidCoupon(testContext) {
  mockCatalog(testContext);
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindCoupon() {
    return buildCoupon({ isActive: false });
  });
  testContext.mock.method(inventoryService, 'checkStockAvailability', async function fakeCheckStock() {
    assert.fail('Stock must not be checked');
  });
  testContext.mock.method(orderRepository, 'create', async function fakeCreateOrder() {
    assert.fail('Order must not be created');
  });

  await assert.rejects(
    checkoutService.checkout(userId, buildRequest({ couponCode: 'WELCOME10' })),
    function checkError(error) {
      return error.code === 'INVALID_COUPON';
    }
  );
});

test('checkout puts the stock back when the coupon has no use left at the last moment', async function checkLastUseTaken(testContext) {
  const seen = mockCheckoutSteps(testContext, true);
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindCoupon() {
    return buildCoupon({ usageLimit: 1, usedCount: 0 });
  });
  testContext.mock.method(couponRepository, 'addOneUseIfAvailable', async function fakeAddUse() {
    return null;
  });
  testContext.mock.method(orderRepository, 'create', async function fakeCreateOrder() {
    assert.fail('Order must not be created');
  });

  await assert.rejects(
    checkoutService.checkout(userId, buildRequest({ couponCode: 'WELCOME10' })),
    function checkError(error) {
      return error.code === 'INVALID_COUPON';
    }
  );
  assert.deepEqual(seen.restoredItems, [{ variantId: variantId, quantity: 2 }]);
});

test('checkout gives the coupon use back when the payment fails', async function checkPaymentFailed(testContext) {
  mockCheckoutSteps(testContext, false);
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindCoupon() {
    return buildCoupon({});
  });
  testContext.mock.method(couponRepository, 'addOneUseIfAvailable', async function fakeAddUse() {
    return buildCoupon({ usedCount: 1 });
  });
  const givenBackCodes = [];
  testContext.mock.method(couponRepository, 'giveBackOneUse', async function fakeGiveBack(code) {
    givenBackCodes.push(code);
  });

  await assert.rejects(
    checkoutService.checkout(userId, buildRequest({ couponCode: 'WELCOME10' })),
    function checkError(error) {
      return error.code === 'PAYMENT_FAILED';
    }
  );
  assert.deepEqual(givenBackCodes, ['WELCOME10']);
});

test('checkout without a coupon does not touch coupons and has no coupon fields', async function checkNoCoupon(testContext) {
  mockCheckoutSteps(testContext, true);
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindCoupon() {
    assert.fail('Coupons must not be read');
  });

  const result = await checkoutService.checkout(userId, buildRequest({}));

  assert.deepEqual(result.totalAmount, { amount: 200, currency: 'USD' });
  assert.equal('couponCode' in result, false);
  assert.equal('discountAmount' in result, false);
});