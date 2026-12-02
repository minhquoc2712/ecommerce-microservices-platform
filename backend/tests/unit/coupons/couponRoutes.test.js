'use strict';

// Tests for the coupon APIs. The repository is replaced by fakes, so no database is needed.

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jsonwebtoken = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret';

const couponRepository = require('../../../coupons/repositories/couponRepository');
const { router: couponsRouter } = require('../../../coupons');
const { errorHandler } = require('../../../common/http');

const EXAMPLE_COUPON_ID = '507f1f77bcf86cd799439011';

const adminToken = jsonwebtoken.sign(
  { sub: 'admin1', email: 'admin@test.com', role: 'SELLER_ADMIN' },
  process.env.JWT_SECRET
);
const customerToken = jsonwebtoken.sign(
  { sub: 'customer1', email: 'customer@test.com', role: 'CUSTOMER' },
  process.env.JWT_SECRET
);

let server = null;
let serverUrl = '';

test.before(async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', couponsRouter);
  app.use(errorHandler);

  await new Promise(function waitForListening(resolve) {
    server = app.listen(0, resolve);
  });
  serverUrl = 'http://127.0.0.1:' + server.address().port + '/api/v1';
});

test.after(async function stopServer() {
  await new Promise(function waitForClose(resolve) {
    server.close(resolve);
  });
});

// Send one request. Returns { status, body }.
async function sendRequest(method, urlPath, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }

  let bodyText = undefined;
  const methodCanHaveBody = method !== 'GET' && method !== 'HEAD';
  if (body !== undefined && methodCanHaveBody) {
    bodyText = JSON.stringify(body);
  }

  const response = await fetch(serverUrl + urlPath, { method: method, headers: headers, body: bodyText });
  const responseText = await response.text();
  let responseBody = null;
  if (responseText) {
    responseBody = JSON.parse(responseText);
  }
  return { status: response.status, body: responseBody };
}

// A stored coupon as the repository would return it.
function buildStoredCoupon(overrides) {
  const coupon = {
    _id: EXAMPLE_COUPON_ID,
    code: 'WELCOME10',
    description: '10% off',
    discountType: 'PERCENT',
    discountValue: 10,
    minimumOrderAmount: 0,
    expiresAt: null,
    usageLimit: null,
    usedCount: 0,
    isActive: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
  };
  return Object.assign(coupon, overrides);
}

function collectWrongFields(responseBody) {
  const wrongFields = [];
  for (const detail of responseBody.details) {
    wrongFields.push(detail.field);
  }
  return wrongFields;
}

/* ---------- Who can call what ---------- */

test('Admin coupon endpoints need a token (401) and the SELLER_ADMIN role (403)', async function checkAdminAccess() {
  const adminEndpoints = [
    { method: 'GET', path: '/admin/coupons' },
    { method: 'POST', path: '/admin/coupons' },
    { method: 'PATCH', path: '/admin/coupons/' + EXAMPLE_COUPON_ID },
    { method: 'DELETE', path: '/admin/coupons/' + EXAMPLE_COUPON_ID },
  ];

  for (const endpoint of adminEndpoints) {
    const label = endpoint.method + ' ' + endpoint.path;

    const withoutToken = await sendRequest(endpoint.method, endpoint.path, null, {});
    assert.equal(withoutToken.status, 401, label);

    const asCustomer = await sendRequest(endpoint.method, endpoint.path, customerToken, {});
    assert.equal(asCustomer.status, 403, label);
  }
});

test('Checking a coupon needs a login', async function checkValidateNeedsLogin() {
  const result = await sendRequest('POST', '/coupons/validate', null, { code: 'WELCOME10', subtotal: 100 });
  assert.equal(result.status, 401);
});

/* ---------- Customer: check a coupon ---------- */

test('Checking a valid coupon returns the discount and the new total', async function checkValidCoupon(testContext) {
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindByCode() {
    return buildStoredCoupon({});
  });

  const result = await sendRequest('POST', '/coupons/validate', customerToken, { code: 'welcome10', subtotal: 250 });

  assert.equal(result.status, 200);
  assert.equal(result.body.code, 'WELCOME10');
  assert.deepEqual(result.body.discountAmount, { amount: 25, currency: 'USD' });
  assert.deepEqual(result.body.totalAfterDiscount, { amount: 225, currency: 'USD' });
});

test('Checking an expired coupon returns 400 INVALID_COUPON', async function checkExpiredCoupon(testContext) {
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindByCode() {
    return buildStoredCoupon({ expiresAt: new Date('2020-01-01T00:00:00.000Z') });
  });

  const result = await sendRequest('POST', '/coupons/validate', customerToken, { code: 'WELCOME10', subtotal: 250 });

  assert.equal(result.status, 400);
  assert.equal(result.body.code, 'INVALID_COUPON');
  assert.equal(result.body.message, 'This coupon has expired.');
});

test('Checking an unknown coupon returns 400 INVALID_COUPON', async function checkUnknownCoupon(testContext) {
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindByCode() {
    return null;
  });

  const result = await sendRequest('POST', '/coupons/validate', customerToken, { code: 'NOPE', subtotal: 250 });

  assert.equal(result.status, 400);
  assert.equal(result.body.code, 'INVALID_COUPON');
});

test('Checking a coupon with bad data returns 400 with the wrong fields', async function checkBadCheckRequest() {
  const result = await sendRequest('POST', '/coupons/validate', customerToken, { code: '', subtotal: -5 });

  assert.equal(result.status, 400);
  assert.equal(result.body.code, 'VALIDATION_FAILED');
  const wrongFields = collectWrongFields(result.body);
  assert.ok(wrongFields.includes('code'));
  assert.ok(wrongFields.includes('subtotal'));
});

/* ---------- Seller/Admin: manage coupons ---------- */

test('Listing coupons returns one page', async function checkListCoupons(testContext) {
  let askedSkip = null;
  testContext.mock.method(couponRepository, 'findPage', async function fakeFindPage(numberToSkip) {
    askedSkip = numberToSkip;
    return [buildStoredCoupon({})];
  });
  testContext.mock.method(couponRepository, 'countAll', async function fakeCountAll() {
    return 11;
  });

  const result = await sendRequest('GET', '/admin/coupons?page=2&limit=10', adminToken);

  assert.equal(result.status, 200);
  assert.equal(askedSkip, 10);
  assert.equal(result.body.total, 11);
  assert.equal(result.body.page, 2);
  assert.equal(result.body.items.length, 1);
  assert.equal(result.body.items[0].id, EXAMPLE_COUPON_ID);
  assert.equal(result.body.items[0].usageLimit, null);
});

test('Creating a coupon returns 201 and saves the code in upper case', async function checkCreateCoupon(testContext) {
  let savedData = null;
  testContext.mock.method(couponRepository, 'create', async function fakeCreate(couponData) {
    savedData = couponData;
    return buildStoredCoupon({ code: couponData.code, usageLimit: couponData.usageLimit });
  });

  const result = await sendRequest('POST', '/admin/coupons', adminToken, {
    code: ' summer-5 ',
    discountType: 'FIXED',
    discountValue: 5,
    minimumOrderAmount: 50,
    usageLimit: 100,
    expiresAt: '2026-12-31',
  });

  assert.equal(result.status, 201);
  assert.equal(savedData.code, 'SUMMER-5');
  assert.equal(savedData.usageLimit, 100);
  assert.equal(savedData.minimumOrderAmount, 50);
  // A date without a time means the end of that day.
  assert.equal(savedData.expiresAt.toISOString(), '2026-12-31T23:59:59.999Z');
  assert.equal(result.body.code, 'SUMMER-5');
});

test('Creating a coupon with bad data returns 400 with the wrong fields', async function checkBadCreate() {
  const result = await sendRequest('POST', '/admin/coupons', adminToken, {
    code: 'a',
    discountType: 'BOGO',
    discountValue: 0,
    usageLimit: 0,
    expiresAt: 'not a date',
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.code, 'VALIDATION_FAILED');
  const wrongFields = collectWrongFields(result.body);
  assert.ok(wrongFields.includes('code'));
  assert.ok(wrongFields.includes('discountType'));
  assert.ok(wrongFields.includes('discountValue'));
  assert.ok(wrongFields.includes('usageLimit'));
  assert.ok(wrongFields.includes('expiresAt'));
});

test('A PERCENT coupon above 100 is rejected', async function checkPercentLimit() {
  const result = await sendRequest('POST', '/admin/coupons', adminToken, {
    code: 'TOOMUCH',
    discountType: 'PERCENT',
    discountValue: 150,
  });

  assert.equal(result.status, 400);
  const wrongFields = collectWrongFields(result.body);
  assert.ok(wrongFields.includes('discountValue'));
});

test('Creating a coupon with a code that already exists returns 409', async function checkDuplicateCode(testContext) {
  testContext.mock.method(couponRepository, 'create', async function fakeCreate() {
    const duplicateError = new Error('E11000 duplicate key');
    duplicateError.code = 11000;
    throw duplicateError;
  });

  const result = await sendRequest('POST', '/admin/coupons', adminToken, {
    code: 'WELCOME10',
    discountType: 'PERCENT',
    discountValue: 10,
  });

  assert.equal(result.status, 409);
  assert.equal(result.body.code, 'DUPLICATE_COUPON_CODE');
});

test('Updating a coupon changes only the allowed fields', async function checkUpdateCoupon(testContext) {
  let savedChanges = null;
  testContext.mock.method(couponRepository, 'updateById', async function fakeUpdate(couponId, changes) {
    savedChanges = changes;
    return buildStoredCoupon({ isActive: false });
  });

  const result = await sendRequest('PATCH', '/admin/coupons/' + EXAMPLE_COUPON_ID, adminToken, {
    isActive: false,
    expiresAt: null,
    usageLimit: 50,
  });

  assert.equal(result.status, 200);
  assert.deepEqual(savedChanges, { isActive: false, usageLimit: 50, expiresAt: null });
  assert.equal(result.body.isActive, false);
});

test('Updating the code, type or value of a coupon is rejected', async function checkUpdateNotAllowed() {
  const result = await sendRequest('PATCH', '/admin/coupons/' + EXAMPLE_COUPON_ID, adminToken, {
    code: 'OTHER',
    discountValue: 99,
  });

  assert.equal(result.status, 400);
  const wrongFields = collectWrongFields(result.body);
  assert.ok(wrongFields.includes('code'));
  assert.ok(wrongFields.includes('discountValue'));
});

test('Updating or deleting a coupon that does not exist returns 404', async function checkNotFound(testContext) {
  testContext.mock.method(couponRepository, 'updateById', async function fakeUpdate() {
    return null;
  });
  testContext.mock.method(couponRepository, 'deleteById', async function fakeDelete() {
    return null;
  });

  const updateResult = await sendRequest('PATCH', '/admin/coupons/' + EXAMPLE_COUPON_ID, adminToken, { isActive: true });
  assert.equal(updateResult.status, 404);

  const deleteResult = await sendRequest('DELETE', '/admin/coupons/' + EXAMPLE_COUPON_ID, adminToken);
  assert.equal(deleteResult.status, 404);
});

test('A bad coupon id returns 400', async function checkBadId() {
  const result = await sendRequest('DELETE', '/admin/coupons/not-an-id', adminToken);
  assert.equal(result.status, 400);
  assert.equal(result.body.code, 'VALIDATION_FAILED');
});

test('Deleting a coupon returns 204', async function checkDeleteCoupon(testContext) {
  testContext.mock.method(couponRepository, 'deleteById', async function fakeDelete() {
    return buildStoredCoupon({});
  });

  const result = await sendRequest('DELETE', '/admin/coupons/' + EXAMPLE_COUPON_ID, adminToken);
  assert.equal(result.status, 204);
});
