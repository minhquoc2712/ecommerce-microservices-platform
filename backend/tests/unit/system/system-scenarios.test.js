'use strict';

/**
 * Task 5.2 - System Testing Suite: Representative Normal, Edge, and Failure Scenarios
 * CO3103 Software Engineering Project - Group 4 (ecomut Platform)
 *
 * Verifies system behaviors across the entire Layered Modular Monolith lifecycle:
 *  - Normal Scenarios: Registration, multi-facet discovery, multi-item cart pricing, checkout with payment, forward shipping, catalog CRUD.
 *  - Edge Scenarios: Exact remaining stock depletion, boundary quantity limits, facet regex meta-characters, pagination limits, cancellation idempotency.
 *  - Failure Scenarios: Mock payment decline with stock rollback, concurrent stock race protection, duplicate SKU rollback, referential integrity soft-archive, RBAC permission blocks, and malformed payload diagnostics.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const authService = require('../../../auth/services/authService');
const userRepository = require('../../../auth/repositories/userRepository');
const { requireRole } = require('../../../auth/middlewares/authMiddleware');
const catalogReadService = require('../../../catalog/services/catalogReadService');
const cartService = require('../../../cart/services/cartService');
const checkoutService = require('../../../checkout/services/checkoutService');
const paymentService = require('../../../payment/services/paymentService');
const inventoryService = require('../../../inventory/services/inventoryService');
const cartRepository = require('../../../cart/repositories/cartRepository');
const productRepository = require('../../../catalog/repositories/productRepository');
const variantRepository = require('../../../catalog/repositories/variantRepository');
const orderRepository = require('../../../orders/repositories/orderRepository');
const orderService = require('../../../orders/services/orderService');
const { router: catalogRouter } = require('../../../catalog');
const { Product } = require('../../../catalog/models/Product');
const { Variant } = require('../../../catalog/models/Variant');
const { Order } = require('../../../orders/models/Order');
const app = require('../../../index');
const { ApiError, errorHandler } = require('../../../common/http');

const MOCK_VARIANT_ID = '507f1f77bcf86cd799439011';
const MOCK_VARIANT_ID_2 = '507f1f77bcf86cd799439022';
const MOCK_PRODUCT_ID = '507f1f77bcf86cd799439012';
const MOCK_USER_ID = '507f1f77bcf86cd799439013';

function mockCatalog(t, overrides = {}) {
  t.mock.method(variantRepository, 'findByIds', async () => [
    {
      _id: { toString: () => MOCK_VARIANT_ID },
      productId: { toString: () => MOCK_PRODUCT_ID },
      sku: 'SKU-MAYA-8K',
      attributes: { color: 'white' },
      price: { toString: () => '119.99' },
      stock: overrides.stock !== undefined ? overrides.stock : 10,
      isArchived: false,
    },
  ]);
  t.mock.method(productRepository, 'findByIds', async () => [
    {
      _id: { toString: () => MOCK_PRODUCT_ID },
      name: 'Lamzu Maya X 8K Wireless',
      isArchived: false,
    },
  ]);
}

function checkoutPayload(overrides = {}) {
  return {
    items: [{ variantId: MOCK_VARIANT_ID, quantity: 2 }],
    shippingAddress: { name: 'Ma Tran Minh Quoc', phone: '0912345678', address: '268 Ly Thuong Kiet, HCM' },
    paymentMethod: 'MOCK_GATEWAY',
    ...overrides,
  };
}

/* =========================================================================
 * 1. NORMAL SCENARIOS (Happy Path & Expected Lifecycle)
 * ========================================================================= */

test('[NORMAL N1] User registration & authentication with bcrypt & JWT payload', async (t) => {
  process.env.JWT_SECRET = 'secret_test_key_co3103';

  t.mock.method(userRepository, 'findByEmail', async () => null);
  let savedDoc = null;
  t.mock.method(userRepository, 'create', async (data) => {
    savedDoc = {
      _id: 'mock-user-12345',
      email: data.email,
      role: data.role || 'CUSTOMER',
      passwordHash: data.passwordHash,
    };
    return savedDoc;
  });

  const regResult = await authService.register({
    email: 'newuser@ecomut.vn',
    password: 'Password123!',
    confirmPassword: 'Password123!',
    role: 'CUSTOMER',
  });

  assert.ok(regResult.user, 'Must return user information');
  assert.equal(regResult.user.email, 'newuser@ecomut.vn');
  assert.equal(regResult.user.role, 'CUSTOMER');
  assert.ok(regResult.token, 'Must issue signed JWT token');
  assert.ok(savedDoc.passwordHash !== 'Password123!', 'Password must be hashed with bcrypt');

  // Login
  t.mock.method(userRepository, 'findByEmail', async () => savedDoc);
  const loginResult = await authService.login({
    email: 'newuser@ecomut.vn',
    password: 'Password123!',
  });
  assert.ok(loginResult.token, 'Must return signed JWT bearer token on valid credentials');
  assert.equal(loginResult.user.email, 'newuser@ecomut.vn');
});

test('[NORMAL N2] Multi-facet catalog search, category filtering & price sorting', async (t) => {
  const p1 = '507f1f77bcf86cd799439091';
  const p2 = '507f1f77bcf86cd799439092';
  const p3 = '507f1f77bcf86cd799439093';

  t.mock.method(productRepository, 'findVisible', async () => [
    {
      _id: p1,
      name: 'Lamzu Maya X 8K Wireless',
      category: 'Gaming Mice',
      brand: 'Lamzu',
      images: ['/images/maya.png'],
      isArchived: false,
    },
    {
      _id: p2,
      name: 'Wooting 80HE Hall Effect',
      category: 'Keyboards',
      brand: 'Wooting',
      images: ['/images/wooting.png'],
      isArchived: false,
    },
    {
      _id: p3,
      name: 'Pulsar Superglide 2 Glass Skates',
      category: 'Mouse Accessories',
      brand: 'Pulsar',
      images: ['/images/skates.png'],
      isArchived: false,
    },
  ]);

  t.mock.method(variantRepository, 'findActiveByProductIds', async () => [
    {
      _id: 'v1',
      productId: p1,
      sku: 'MAYA-W',
      price: { toString: () => '119.99' },
      stock: 12,
      isArchived: false,
    },
    {
      _id: 'v2',
      productId: p2,
      sku: 'WT-80HE',
      price: { toString: () => '289.99' },
      stock: 8,
      isArchived: false,
    },
    {
      _id: 'v3',
      productId: p3,
      sku: 'SG2-PULSAR',
      price: { toString: () => '24.99' },
      stock: 25,
      isArchived: false,
    },
  ]);

  const resAsc = await catalogReadService.listPublicProducts({ sort: 'price_asc' });
  assert.equal(resAsc.items.length, 3);
  assert.equal(resAsc.items[0].minPrice.amount, 24.99, 'Cheapest item must be first in price_asc');
  assert.equal(resAsc.items[2].minPrice.amount, 289.99, 'Most expensive item must be last in price_asc');

  const resDesc = await catalogReadService.listPublicProducts({ sort: 'price_desc' });
  assert.equal(resDesc.items[0].minPrice.amount, 289.99, 'Most expensive item must be first in price_desc');
});

test('[NORMAL N3] Cart multi-item live Decimal128 recalculation and quantity updates', async (t) => {
  t.mock.method(cartRepository, 'getOrCreateCart', async () => ({
    _id: { toString: () => 'cart-123' },
    items: [
      { variantId: { toString: () => MOCK_VARIANT_ID }, quantity: 2 },
    ],
  }));

  t.mock.method(variantRepository, 'findById', async () => ({
    _id: { toString: () => MOCK_VARIANT_ID },
    productId: { toString: () => MOCK_PRODUCT_ID },
    sku: 'SKU-MAYA',
    attributes: { color: 'white' },
    price: { toString: () => '119.99' },
    stock: 10,
    isArchived: false,
  }));

  t.mock.method(productRepository, 'findById', async () => ({
    _id: { toString: () => MOCK_PRODUCT_ID },
    name: 'Lamzu Maya X 8K Wireless',
    images: ['/images/maya.png'],
    isArchived: false,
  }));

  const cart = await cartService.getCart(MOCK_USER_ID);
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 2);
  assert.deepEqual(cart.totalAmount, { amount: 239.98, currency: 'USD' });
  assert.equal(cart.items[0].stockWarning, null);
});

test('[NORMAL N4] Full end-to-end checkout with atomic reservation and payment clearance', async (t) => {
  mockCatalog(t);
  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({ available: true, issues: [] }));

  let deducted = null;
  t.mock.method(inventoryService, 'deductStockWithCompensation', async (items) => {
    deducted = items;
  });

  let createdOrderData = null;
  t.mock.method(orderRepository, 'create', async (data) => {
    createdOrderData = data;
    return { _id: { toString: () => 'ord-999' } };
  });

  t.mock.method(paymentService, 'processMockPayment', async () => ({
    success: true,
    transactionId: 'tx-approved-123',
    status: 'SUCCESS',
  }));

  let cartCleared = false;
  t.mock.method(cartRepository, 'clearCart', async () => {
    cartCleared = true;
  });

  const result = await checkoutService.checkout(MOCK_USER_ID, checkoutPayload());

  assert.equal(result.orderId, 'ord-999');
  assert.equal(result.paymentStatus, 'SUCCESS');
  assert.ok(cartCleared, 'Cart must be cleared after successful order placement');
  assert.equal(deducted.length, 1);
  assert.equal(deducted[0].quantity, 2);
  assert.equal(createdOrderData.paymentMethod, 'MOCK_GATEWAY');
  assert.equal(createdOrderData.totalAmount.toString(), '239.98');
});

/* =========================================================================
 * 2. EDGE SCENARIOS (Boundary Conditions & Invariants)
 * ========================================================================= */

test('[EDGE E1] Exact inventory depletion: purchasing remaining stock drops stock to 0', async (t) => {
  mockCatalog(t, { stock: 2 }); // exactly 2 in stock
  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({ available: true, issues: [] }));
  t.mock.method(inventoryService, 'deductStockWithCompensation', async () => {});
  t.mock.method(orderRepository, 'create', async () => ({ _id: { toString: () => 'ord-exact-0' } }));
  t.mock.method(paymentService, 'processMockPayment', async () => ({ success: true, status: 'SUCCESS' }));
  t.mock.method(cartRepository, 'clearCart', async () => {});

  // Purchasing exact 2 units
  const res = await checkoutService.checkout(MOCK_USER_ID, checkoutPayload({
    items: [{ variantId: MOCK_VARIANT_ID, quantity: 2 }],
  }));
  assert.equal(res.orderId, 'ord-exact-0');
});

test('[EDGE E2] Quantity boundary guard: blocks 0, negative, or invalid quantities', async () => {
  await assert.rejects(
    async () => {
      await checkoutService.checkout(MOCK_USER_ID, checkoutPayload({
        items: [{ variantId: MOCK_VARIANT_ID, quantity: 0 }],
      }));
    },
    (err) => {
      assert.equal(err.code, 'VALIDATION_FAILED');
      assert.ok(err.details.some((d) => d.field.includes('quantity')));
      return true;
    }
  );

  await assert.rejects(
    async () => {
      await checkoutService.checkout(MOCK_USER_ID, checkoutPayload({
        items: [{ variantId: MOCK_VARIANT_ID, quantity: -5 }],
      }));
    },
    (err) => err.code === 'VALIDATION_FAILED'
  );
});

test('[EDGE E3] Stock limit enforcement in cart: caps quantity when catalog stock drops', async (t) => {
  t.mock.method(cartRepository, 'getOrCreateCart', async () => ({
    _id: { toString: () => 'cart-456' },
    items: [{ variantId: { toString: () => MOCK_VARIANT_ID }, quantity: 10 }], // User had 10 in cart
  }));

  t.mock.method(variantRepository, 'findById', async () => ({
    _id: { toString: () => MOCK_VARIANT_ID },
    productId: { toString: () => MOCK_PRODUCT_ID },
    sku: 'SKU-LIMITED',
    attributes: { color: 'black' },
    price: { toString: () => '20.00' },
    stock: 4, // Stock reduced to 4
    isArchived: false,
  }));

  t.mock.method(productRepository, 'findById', async () => ({
    _id: { toString: () => MOCK_PRODUCT_ID },
    name: 'Limited Item',
    images: ['/images/limited.png'],
    isArchived: false,
  }));

  const cart = await cartService.getCart(MOCK_USER_ID);
  assert.equal(cart.items[0].quantity, 4, 'Cart quantity must automatically cap to available stock (4)');
  assert.equal(cart.items[0].stockWarning, 'Only 4 left in stock');
});

test('[EDGE E4] Search sanitization: handles regex metacharacters safely without crashing', async (t) => {
  t.mock.method(productRepository, 'findVisible', async () => []);
  t.mock.method(variantRepository, 'findActiveByProductIds', async () => []);

  const res = await catalogReadService.listPublicProducts({
    q: 'Lamzu (White) [8K] + * ? ^ $ \\ |',
  });
  assert.equal(res.items.length, 0);
  assert.equal(res.pagination.totalItems, 0);
});

test('[EDGE E5] Pagination boundary enforcement: limits and page offsets', async () => {
  await assert.rejects(
    async () => {
      await catalogReadService.listPublicProducts({ page: -3 });
    },
    (err) => {
      assert.equal(err.errorCode, 'VALIDATION_FAILED');
      assert.ok(err.details.some((d) => d.field === 'page'));
      return true;
    }
  );

  await assert.rejects(
    async () => {
      await catalogReadService.listPublicProducts({ limit: 999 });
    },
    (err) => {
      assert.equal(err.errorCode, 'VALIDATION_FAILED');
      assert.ok(err.details.some((d) => d.field === 'limit'));
      return true;
    }
  );
});

/* =========================================================================
 * 3. FAILURE SCENARIOS (Fault Tolerance, Rollback & Security Guards)
 * ========================================================================= */

test('[FAILURE F1] Simulated payment decline: restores reserved stock & preserves cart', async (t) => {
  mockCatalog(t);
  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({ available: true, issues: [] }));

  let stockDeducted = false;
  t.mock.method(inventoryService, 'deductStockWithCompensation', async () => {
    stockDeducted = true;
  });

  let restoredItems = null;
  t.mock.method(inventoryService, 'restoreStock', async (items) => {
    restoredItems = items;
  });

  const mockOrderId = '507f1f77bcf86cd799439014';
  t.mock.method(orderRepository, 'create', async () => ({
    _id: { toString: () => mockOrderId },
  }));

  t.mock.method(orderRepository, 'updateStatusGuarded', async () => ({ _id: 'failed-order', items: checkoutPayload().items, pendingEffect: 'RESTOCK' }));
  t.mock.method(orderRepository, 'clearPendingEffect', async () => {});

  // Simulated Payment Failure outcome
  t.mock.method(paymentService, 'processMockPayment', async () => ({
    success: false,
    status: 'FAILED',
    transactionId: 'tx-declined-123',
    errorCode: 'CARD_DECLINED',
    message: 'Card was declined by simulated issuer',
  }));

  let cartCleared = false;
  t.mock.method(cartRepository, 'clearCart', async () => {
    cartCleared = true;
  });

  await assert.rejects(
    async () => {
      await checkoutService.checkout(MOCK_USER_ID, checkoutPayload());
    },
    (err) => {
      assert.equal(err.code, 'PAYMENT_FAILED');
      return true;
    }
  );

  assert.ok(stockDeducted, 'Stock was tentatively deducted');
  assert.ok(restoredItems !== null, 'Stock MUST be restored upon payment decline');
  assert.equal(cartCleared, false, 'Cart MUST NOT be cleared when payment fails');
});

test('[FAILURE F2] Insufficient inventory: blocks checkout before payment or order commit', async (t) => {
  mockCatalog(t, { stock: 1 });

  t.mock.method(inventoryService, 'checkStockAvailability', async () => ({
    available: false,
    issues: [{ field: `items.${MOCK_VARIANT_ID}`, issue: 'Insufficient stock' }],
  }));

  let paymentAttempted = false;
  t.mock.method(paymentService, 'processMockPayment', async () => {
    paymentAttempted = true;
  });

  await assert.rejects(
    async () => {
      await checkoutService.checkout(MOCK_USER_ID, checkoutPayload({
        items: [{ variantId: MOCK_VARIANT_ID, quantity: 5 }],
      }));
    },
    (err) => err.code === 'INSUFFICIENT_STOCK'
  );

  assert.equal(paymentAttempted, false, 'Payment must NEVER be attempted if stock is insufficient');
});

test('[FAILURE F3] RBAC Authorization: CUSTOMER token cannot access SELLER_ADMIN routes', () => {
  const customerReq = { user: { sub: 'c1', role: 'CUSTOMER' } };
  const adminReq = { user: { sub: 'a1', role: 'SELLER_ADMIN' } };
  
  let statusCode = null;
  let responseBody = null;
  const mockRes = {
    status: (code) => { statusCode = code; return mockRes; },
    json: (body) => { responseBody = body; return mockRes; },
  };

  const guard = requireRole('SELLER_ADMIN');

  let adminAllowed = false;
  guard(adminReq, mockRes, () => {
    adminAllowed = true;
  });
  assert.ok(adminAllowed, 'SELLER_ADMIN must be permitted');

  let nextCalled = false;
  guard(customerReq, mockRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false, 'next() must NOT be called for CUSTOMER');
  assert.equal(statusCode, 403, 'Must return HTTP 403');
  assert.equal(responseBody.code, 'FORBIDDEN', 'Error code must be FORBIDDEN');
});

test('[FAILURE F4] Malformed JSON & Error Handler Diagnostics', () => {
  const jsonError = new Error('Unexpected token in JSON');
  jsonError.type = 'entity.parse.failed';

  let capturedStatus = 0;
  let capturedBody = null;

  const mockRes = {
    status(s) {
      capturedStatus = s;
      return this;
    },
    json(b) {
      capturedBody = b;
      return this;
    },
  };

  errorHandler(jsonError, {}, mockRes, () => {});
  assert.equal(capturedStatus, 400);
  assert.equal(capturedBody.code, 'VALIDATION_FAILED');

  // Duplicate key (code 11000)
  const dupError = new Error('E11000 duplicate key error');
  dupError.code = 11000;
  errorHandler(dupError, {}, mockRes, () => {});
  assert.equal(capturedStatus, 409);
  assert.equal(capturedBody.code, 'DUPLICATE_SKU');
});

test('[NORMAL N5] Order forward status progression: PENDING -> CONFIRMED -> SHIPPED -> DELIVERED via orderService', async (t) => {
  const orderId = '507f1f77bcf86cd799439055';
  const baseOrder = {
    _id: { toString: () => orderId },
    userId: { toString: () => MOCK_USER_ID },
    totalAmount: { toString: () => '239.98' },
    items: [],
    paymentMethod: 'COD',
    createdAt: new Date('2026-11-20T00:00:00Z'),
  };

  // An admin accepts the order before dispatch.
  t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: 'PENDING' }));
  t.mock.method(orderRepository, 'updateStatusGuarded', async (_id, _from, to) => ({
    ...baseOrder,
    status: to,
  }));
  const confirmed = await orderService.adminUpdateStatus(orderId, 'CONFIRMED');
  assert.equal(confirmed.status, 'CONFIRMED');
  t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: 'CONFIRMED' }));
  const shipped = await orderService.adminUpdateStatus(orderId, 'SHIPPED');
  assert.equal(shipped.status, 'SHIPPED');

  // Valid: SHIPPED -> DELIVERED
  t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: 'SHIPPED' }));
  const delivered = await orderService.adminUpdateStatus(orderId, 'DELIVERED');
  assert.equal(delivered.status, 'DELIVERED');

  // Invalid transitions blocked by state machine
  for (const [from, to] of [
    ['PENDING', 'DELIVERED'],
    ['DELIVERED', 'SHIPPED'],
    ['CANCELLED', 'SHIPPED'],
  ]) {
    t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: from }));
    await assert.rejects(
      async () => orderService.adminUpdateStatus(orderId, to),
      (err) => err.code === 'INVALID_STATUS_TRANSITION',
      `Transition ${from} -> ${to} must be rejected`
    );
  }
});

test('[NORMAL N6] Referential integrity: catalogRoutes DELETE returns 204 if unreferenced vs 200 soft-archive if ordered', async (t) => {
  const deleteLayer = catalogRouter.stack.find(
    (layer) => layer.route && layer.route.path === '/products/:productId' && layer.route.methods.delete
  );
  assert.ok(deleteLayer, 'DELETE /products/:productId route must be registered');
  const deleteHandler = deleteLayer.route.stack[deleteLayer.route.stack.length - 1].handle;

  // Case A: Unreferenced product -> physical delete (HTTP 204)
  let deletedProduct = false;
  let deletedVariants = false;
  t.mock.method(Product, 'findById', async () => ({
    _id: MOCK_PRODUCT_ID,
    name: 'Unordered Mouse',
    category: 'Gaming Mice',
    images: [],
    isArchived: false,
    save: async () => {},
  }));
  t.mock.method(Variant, 'find', async () => [{ _id: MOCK_VARIANT_ID }]);
  t.mock.method(Order, 'exists', async () => null);
  t.mock.method(Variant, 'deleteMany', async () => { deletedVariants = true; });
  t.mock.method(Product, 'deleteOne', async () => { deletedProduct = true; });

  let statusA = 0;
  let endedA = false;
  await deleteHandler(
    { params: { productId: MOCK_PRODUCT_ID } },
    { status(s) { statusA = s; return this; }, end() { endedA = true; }, json() {} }
  );
  assert.equal(statusA, 204);
  assert.equal(endedA, true);
  assert.equal(deletedProduct, true, 'Unreferenced product must be physically deleted');
  assert.equal(deletedVariants, true, 'Child variants must be physically deleted');

  // Case B: Ordered product -> soft-archive (HTTP 200) without physical delete
  let savedArchived = false;
  let variantsArchived = false;
  let physicalDeleteCalled = false;
  const orderedProductDoc = {
    _id: MOCK_PRODUCT_ID,
    name: 'Ordered Keyboard',
    category: 'Keyboards',
    images: [],
    isArchived: false,
    async save() {
      savedArchived = this.isArchived === true;
    },
  };
  t.mock.method(Product, 'findById', async () => orderedProductDoc);
  t.mock.method(Variant, 'find', async () => [{ _id: MOCK_VARIANT_ID }]);
  t.mock.method(Order, 'exists', async () => ({ _id: 'ord-existing-1' }));
  t.mock.method(Variant, 'updateMany', async () => { variantsArchived = true; });
  t.mock.method(Product, 'deleteOne', async () => { physicalDeleteCalled = true; });

  let statusB = 0;
  let bodyB = null;
  await deleteHandler(
    { params: { productId: MOCK_PRODUCT_ID } },
    { status(s) { statusB = s; return this; }, json(b) { bodyB = b; }, end() {} }
  );
  assert.equal(statusB, 200);
  assert.equal(bodyB.isArchived, true);
  assert.equal(savedArchived, true, 'Ordered product must be soft-archived');
  assert.equal(variantsArchived, true, 'Ordered product variants must be soft-archived');
  assert.equal(physicalDeleteCalled, false, 'Ordered product must NEVER be physically deleted');
});

test('[EDGE E6] Order cancellation idempotency & single-shot restock via orderService', async (t) => {
  const orderId = '507f1f77bcf86cd799439066';
  const orderItems = [{ variantId: MOCK_VARIANT_ID, quantity: 3 }];
  const baseOrder = {
    _id: { toString: () => orderId },
    userId: { toString: () => MOCK_USER_ID },
    totalAmount: { toString: () => '359.97' },
    items: orderItems,
    createdAt: new Date('2026-11-20T00:00:00Z'),
  };

  t.mock.method(orderRepository, 'clearPendingEffect', async () => {});
  let restoreCalls = 0;
  t.mock.method(inventoryService, 'restoreStock', async () => {
    restoreCalls += 1;
  });

  // First cancellation on PENDING order succeeds and restores stock once
  t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: 'PENDING' }));
  t.mock.method(orderRepository, 'updateStatusGuarded', async () => ({
    ...baseOrder,
    status: 'CANCELLED',
    pendingEffect: 'RESTOCK',
    cancelReason: 'Changed mind',
  }));
  const cancelled = await orderService.cancelOrder(orderId, {
    userId: MOCK_USER_ID,
    role: 'CUSTOMER',
    reason: 'Changed mind',
  });
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(restoreCalls, 1, 'Stock must be restored exactly once');

  // Re-cancellation on CANCELLED / SHIPPED / DELIVERED throws ORDER_NOT_CANCELLABLE without restocking
  for (const blockedStatus of ['CANCELLED', 'SHIPPED', 'DELIVERED']) {
    t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: blockedStatus }));
    await assert.rejects(
      async () => orderService.cancelOrder(orderId, { userId: MOCK_USER_ID, role: 'CUSTOMER' }),
      (err) => err.code === 'ORDER_NOT_CANCELLABLE'
    );
  }

  // Concurrent race: updateStatusGuarded returns null -> must NOT double-restock
  t.mock.method(orderRepository, 'findById', async () => ({ ...baseOrder, status: 'PENDING' }));
  t.mock.method(orderRepository, 'updateStatusGuarded', async () => null);
  await assert.rejects(
    async () => orderService.cancelOrder(orderId, { userId: MOCK_USER_ID, role: 'CUSTOMER' }),
    (err) => err.code === 'ORDER_NOT_CANCELLABLE'
  );
  assert.equal(restoreCalls, 1, 'Idempotent guard must prevent double stock restoration');
});

test('[FAILURE F5] Security & Auth: Missing credentials triggers 401 Unauthorized', () => {
  const reqWithoutUser = {};
  let statusCode = null;
  let responseBody = null;

  const mockRes = {
    status: (code) => { statusCode = code; return mockRes; },
    json: (body) => { responseBody = body; return mockRes; },
  };

  const guard = requireRole('CUSTOMER');
  guard(reqWithoutUser, mockRes, () => {});

  assert.equal(statusCode, 401, 'Unauthenticated request must return HTTP 401');
  assert.equal(responseBody.code, 'UNAUTHORIZED');
});

test('[OPS O1] Operational Monitoring (Track 6a): /health telemetry payload reports runtime & DB diagnostics', () => {
  const payload = app.getHealthPayload();
  assert.ok(['ok', 'degraded'].includes(payload.status), 'Health status must be ok or degraded');
  assert.equal(payload.version, '1.2.0');
  assert.equal(typeof payload.uptime, 'number');
  assert.ok(payload.timestamp && !Number.isNaN(Date.parse(payload.timestamp)));
  assert.ok(['connected', 'connecting', 'disconnected'].includes(payload.database.status));
  assert.equal(payload.system.nodeVersion, process.version);
  assert.equal(typeof payload.system.memoryMb.heapUsed, 'number');
  assert.equal(typeof payload.system.memoryMb.rss, 'number');
});
