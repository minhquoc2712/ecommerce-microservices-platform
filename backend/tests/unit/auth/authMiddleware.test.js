'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { requireRole } = require('../../../auth/middlewares/authMiddleware');

test('authMiddleware - requireRole: Block CUSTOMER from accessing SELLER_ADMIN functions', (t) => {
  const req = { user: { role: 'CUSTOMER' } };
  let statusCode = null;
  let responseBody = null;
  
  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (body) => { responseBody = body; return res; }
  };
  
  const next = () => assert.fail('next() function must not be called');

  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  assert.strictEqual(statusCode, 403, 'Must return HTTP Status 403');
  assert.strictEqual(responseBody.code, 'FORBIDDEN', 'Error code must be FORBIDDEN');
});

test('authMiddleware - requireRole: Allow SELLER_ADMIN to proceed', (t) => {
  const req = { user: { role: 'SELLER_ADMIN' } };
  const res = {};
  let isNextCalled = false;
  
  const next = () => { isNextCalled = true; };

  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  assert.strictEqual(isNextCalled, true, 'next() function must be called to proceed');
});

test('authMiddleware - requireRole: Throw error if user info is missing in request', (t) => {
  const req = {}; // req.user is missing
  let statusCode = null;
  let responseBody = null;
  
  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (body) => { responseBody = body; return res; }
  };
  
  const next = () => assert.fail('next() function must not be called');

  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  assert.strictEqual(statusCode, 401, 'Must return HTTP Status 401 Unauthorized');
});