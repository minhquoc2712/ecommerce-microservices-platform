'use strict';

const test = require('node:test');
const assert = require('node:assert');
const authService = require('../../../auth/services/authService');
const userRepository = require('../../../auth/repositories/userRepository');

test('authService - register: Đăng ký thành công (Happy Path)', async (t) => {
  // 1. Cấu hình biến môi trường giả cho bài test (vì hàm sign JWT cần JWT_SECRET)
  process.env.JWT_SECRET = 'secret_test_key';

  // 2. LÀM GIẢ (Mock) Database:
  // Giả lập hàm findByEmail trả về null (nghĩa là email này chưa ai đăng ký)
  t.mock.method(userRepository, 'findByEmail', async () => null);
  
  // Giả lập hàm create trả về một User object giống như Mongoose trả về
  t.mock.method(userRepository, 'create', async (data) => {
    return {
      _id: 'mock-mongo-id-12345',
      email: data.email,
      role: data.role,
      passwordHash: data.passwordHash
    };
  });

  // 3. Thực thi hàm cần test
  const result = await authService.register({
    email: 'khachmoi@gmail.com',
    password: 'ValidPassword123!',
    confirmPassword: 'ValidPassword123!'
  });

  // 4. Kiểm chứng kết quả trả về
  assert.ok(result.user, 'Phải trả về thông tin user');
  assert.strictEqual(result.user.email, 'khachmoi@gmail.com', 'Email phải khớp với lúc đăng ký');
  assert.strictEqual(result.user.role, 'CUSTOMER', 'Role mặc định phải là CUSTOMER');
  assert.ok(result.token, 'Phải sinh ra được JWT token');
  
  // Khôi phục lại các hàm mock sau khi test xong
  t.mock.restoreAll();
});

test('authService - register: Báo lỗi VALIDATION_FAILED nếu mật khẩu dưới 8 ký tự', async (t) => {
  try {
    await authService.register({
      email: 'test@gmail.com',
      password: 'short',
      confirmPassword: 'short'
    });
    assert.fail('Đáng lẽ phải văng lỗi validation nhưng lại chạy thành công');
  } catch (err) {
    assert.strictEqual(err.code, 'VALIDATION_FAILED');
    // Kiểm tra xem trong mảng details có lỗi của trường 'password' không
    const hasPasswordIssue = err.details.some(d => d.field === 'password');
    assert.strictEqual(hasPasswordIssue, true, 'Phải báo lỗi liên quan đến trường password');
  }
});

test('authService - register: Báo lỗi VALIDATION_FAILED nếu 2 mật khẩu không khớp', async (t) => {
  try {
    await authService.register({
      email: 'test@gmail.com',
      password: 'Password123!',
      confirmPassword: 'Password123_khac'
    });
    assert.fail('Đáng lẽ phải văng lỗi validation do 2 mật khẩu lệch nhau');
  } catch (err) {
    assert.strictEqual(err.code, 'VALIDATION_FAILED');
    const hasConfirmIssue = err.details.some(d => d.field === 'confirmPassword');
    assert.strictEqual(hasConfirmIssue, true, 'Phải báo lỗi ở trường confirmPassword');
  }
});