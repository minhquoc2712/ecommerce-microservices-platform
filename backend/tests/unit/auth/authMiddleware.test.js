'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { requireRole } = require('../../../auth/middlewares/authMiddleware');

test('authMiddleware - requireRole: Chặn CUSTOMER truy cập chức năng SELLER_ADMIN', (t) => {
  const req = { user: { role: 'CUSTOMER' } };
  let statusCode = null;
  let responseBody = null;
  
  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (body) => { responseBody = body; return res; }
  };
  
  const next = () => assert.fail('Hàm next() không được phép gọi');

  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  assert.strictEqual(statusCode, 403, 'Phải trả về HTTP Status 403');
  assert.strictEqual(responseBody.code, 'FORBIDDEN', 'Mã lỗi phải là FORBIDDEN');
});

test('authMiddleware - requireRole: Cho phép SELLER_ADMIN đi tiếp', (t) => {
  const req = { user: { role: 'SELLER_ADMIN' } };
  const res = {};
  let isNextCalled = false;
  
  const next = () => { isNextCalled = true; };

  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  assert.strictEqual(isNextCalled, true, 'Hàm next() phải được gọi để đi tiếp');
});

test('authMiddleware - requireRole: Báo lỗi nếu thông tin user không tồn tại trong request', (t) => {
  const req = {}; // Không có req.user
  let statusCode = null;
  let responseBody = null;
  
  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (body) => { responseBody = body; return res; }
  };
  
  const next = () => assert.fail('Hàm next() không được phép gọi');

  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  assert.strictEqual(statusCode, 401, 'Phải trả về HTTP Status 401 Unauthorized');
});