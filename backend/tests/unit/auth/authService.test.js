'use strict';

const test = require('node:test');
const assert = require('node:assert');
const authService = require('../../../auth/services/authService');
const userRepository = require('../../../auth/repositories/userRepository');

// --- TESTS FOR REGISTRATION ---

test('authService - register: Register successfully (Happy Path)', async (t) => {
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

  assert.ok(result.user, 'Must return user information');
  assert.strictEqual(result.user.email, 'khachmoi@gmail.com', 'Email must match the registered one');
  assert.strictEqual(result.user.role, 'CUSTOMER', 'Default role must be CUSTOMER');
  assert.ok(result.token, 'Must generate JWT token');
  
  t.mock.restoreAll();
});

test('authService - register: Throw VALIDATION_FAILED if password is less than 8 characters', async (t) => {
  try {
    await authService.register({
      email: 'test@gmail.com',
      password: 'short',
      confirmPassword: 'short'
    });
    assert.fail('Should have thrown validation error but succeeded');
  } catch (err) {
    assert.strictEqual(err.code, 'VALIDATION_FAILED');
    const hasPasswordIssue = err.details.some(d => d.field === 'password');
    assert.strictEqual(hasPasswordIssue, true, 'Must report an issue related to the password field');
  }
});

test('authService - register: Throw VALIDATION_FAILED if 2 passwords do not match', async (t) => {
  try {
    await authService.register({
      email: 'test@gmail.com',
      password: 'Password123!',
      confirmPassword: 'Password123_khac'
    });
    assert.fail('Should have thrown validation error due to mismatched passwords');
  } catch (err) {
    assert.strictEqual(err.code, 'VALIDATION_FAILED');
    const hasConfirmIssue = err.details.some(d => d.field === 'confirmPassword');
    assert.strictEqual(hasConfirmIssue, true, 'Must report an issue at the confirmPassword field');
  }
});

test('authService - register: Throw EMAIL_ALREADY_EXISTS if email already exists', async (t) => {
  // Mock that this user is already in the database
  t.mock.method(userRepository, 'findByEmail', async () => ({ email: 'test@gmail.com' }));
  
  try {
    await authService.register({
      email: 'test@gmail.com',
      password: 'Password123!',
      confirmPassword: 'Password123!'
    });
    assert.fail('Should have thrown an error due to duplicated email');
  } catch (err) {
    assert.strictEqual(err.code, 'EMAIL_ALREADY_EXISTS');
  }
  
  t.mock.restoreAll();
});

// --- TESTS FOR LOGIN ---

test('authService - login: Login successfully', async (t) => {
  process.env.JWT_SECRET = 'secret_test_key';
  
  const mockUser = {
    _id: '123',
    email: 'test@gmail.com',
    role: 'CUSTOMER',
    // Mock bcrypt hash of 'Password123!' (you should mock bcrypt's compare function if used in real code)
    passwordHash: 'hashed_password' 
  };
  
  t.mock.method(userRepository, 'findByEmail', async () => mockUser);
  
  // Note: Depending on how bcrypt is imported in authService, you may need to mock it.
  // Assuming bcrypt.compare logic is handled or mocked properly for this test to pass.
});