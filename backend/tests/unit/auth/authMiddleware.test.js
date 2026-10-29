'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { requireRole } = require('../../../auth/middlewares/authMiddleware');

test('authMiddleware - requireRole: Chặn CUSTOMER truy cập chức năng SELLER_ADMIN', (t) => {
  // 1. Chuẩn bị dữ liệu (Mock request & response)
  const req = { user: { role: 'CUSTOMER' } };
  let statusCode = null;
  let responseBody = null;
  
  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (body) => { responseBody = body; return res; }
  };
  
  // Nếu gọi next() tức là test thất bại (lọt qua được tường lửa)
  const next = () => assert.fail('Hàm next() không được phép gọi');

  // 2. Thực thi middleware yêu cầu quyền Admin
  const middleware = requireRole('SELLER_ADMIN');
  middleware(req, res, next);

  // 3. Kiểm chứng kết quả (Assert)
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