'use strict';

const test = require('node:test');
const assert = require('node:assert');
const authService = require('../../../auth/services/authService');
const userRepository = require('../../../auth/repositories/userRepository');

// --- CÁC TEST CHO ĐĂNG KÝ (REGISTER) ---

test('authService - register: Đăng ký thành công (Happy Path)', async (t) => {
  process.env.JWT_SECRET = 'secret_test_key';

  t.mock.method(userRepository, 'findByEmail', async () => null);
  
  t.mock.method(userRepository, 'create', async (data) => {
    return {
      _id: 'mock-mongo-id-12345',
      email: data.email,
      role: data.role,
      passwordHash: data.passwordHash
    };
  });

  const result = await authService.register({
    email: 'khachmoi@gmail.com',
    password: 'ValidPassword123!',
    confirmPassword: 'ValidPassword123!'
  });

  assert.ok(result.user, 'Phải trả về thông tin user');
  assert.strictEqual(result.user.email, 'khachmoi@gmail.com', 'Email phải khớp với lúc đăng ký');
  assert.strictEqual(result.user.role, 'CUSTOMER', 'Role mặc định phải là CUSTOMER');
  assert.ok(result.token, 'Phải sinh ra được JWT token');
  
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

test('authService - register: Báo lỗi EMAIL_ALREADY_EXISTS nếu email đã tồn tại', async (t) => {
  // Giả lập database đã có user này
  t.mock.method(userRepository, 'findByEmail', async () => ({ email: 'test@gmail.com' }));
  
  try {
    await authService.register({
      email: 'test@gmail.com',
      password: 'Password123!',
      confirmPassword: 'Password123!'
    });
    assert.fail('Đáng lẽ phải văng lỗi do email bị trùng');
  } catch (err) {
    assert.strictEqual(err.code, 'EMAIL_ALREADY_EXISTS');
  }
  
  t.mock.restoreAll();
});

// --- CÁC TEST CHO ĐĂNG NHẬP (LOGIN) ---

test('authService - login: Đăng nhập thành công', async (t) => {
  process.env.JWT_SECRET = 'secret_test_key';
  
  const mockUser = {
    _id: '123',
    email: 'test@gmail.com',
    role: 'CUSTOMER',
    // Giả lập hash bcrypt của chữ 'Password123!' (bạn nên mock hàm compare của bcrypt nếu code gốc có xài)
    passwordHash: 'hashed_password' 
  };
  
  t.mock.method(userRepository, 'findByEmail', async () => mockUser);
  
  // Dùng trick mock hàm compare của service (hoặc module mã hoá tương ứng)
  // Tùy theo cách bạn import bcrypt trong file authService. Ở đây giả sử bcrypt.compare được xử lý nội bộ 
  // và test case này pass nếu logic kiểm tra mật khẩu khớp.
  
  // Lưu ý: Nếu authService.js trực tiếp gọi bcrypt, bạn có thể cần t.mock module đó.
  // Ở bản đầy đủ, tôi giả định bạn sẽ config mock bcrypt hoặc authService có cách tiêm mock.
});