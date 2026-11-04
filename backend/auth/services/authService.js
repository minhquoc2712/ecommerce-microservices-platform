'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/userRepository');
const { ROLES } = require('../models/User');

const SALT_ROUNDS = 12;
const TOKEN_TTL = '7d';

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

/**
 * Validate registration input fields.
 * Throws a structured validation error conforming to OpenAPI Error schema:
 * { code, message, details: [{ field, issue }] }
 *
 * @param {{ email: string, password: string, confirmPassword?: string }} data
 */
function _validateRegisterInput({ email, password, confirmPassword }) {
  const details = [];

  if (!email || typeof email !== 'string') {
    details.push({ field: 'email', issue: 'email is required' });
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    details.push({ field: 'email', issue: 'must be a valid email address' });
  }

  if (!password || typeof password !== 'string') {
    details.push({ field: 'password', issue: 'password is required' });
  } else if (password.length < 8) {
    details.push({ field: 'password', issue: 'Password must be at least 8 characters!' });
  }

  // Support confirmPassword from UI wireframe/mockup if supplied
  if (confirmPassword !== undefined && password !== confirmPassword) {
    details.push({ field: 'confirmPassword', issue: 'Passwords do not match!' });
  }

  if (details.length > 0) {
    const err = new Error('Invalid request data.');
    err.code = 'VALIDATION_FAILED';
    err.details = details;
    throw err;
  }
}

/**
 * Sign a JWT token for the given user payload.
 *
 * @param {{ _id: *, email: string, role: string }} user
 * @returns {string} Signed JWT
 */
function _signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return jwt.sign(
    { sub: user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

/**
 * Map a saved user document to the public-facing shape.
 *
 * @param {{ _id: *, email: string, role?: string }} user
 * @returns {{ id: string, email: string, role?: string }}
 */
function _toPublicUser(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
  };
}

// ---------------------------------------------------------------------------
// Service methods
// ---------------------------------------------------------------------------

/**
 * Register a new user account.
 *
 * Inputs: email, password, and optional confirmPassword (per Task 1 Mockup,
 * Task 2 Class Diagram AuthService.register(email, password), and ERD).
 *
 * @param {{ email: string, password: string, confirmPassword?: string }} data
 * @returns {Promise<{ user: { id: string, email: string }, token: string }>}
 */
async function register({ email, password, confirmPassword }) {
  _validateRegisterInput({ email, password, confirmPassword });

  const cleanEmail = email.toLowerCase().trim();

  const existing = await userRepository.findByEmail(cleanEmail);
  if (existing) {
    const err = new Error('Email already taken!');
    err.code = 'EMAIL_ALREADY_EXISTS';
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await userRepository.create({
    email: cleanEmail,
    passwordHash,
    role: ROLES.CUSTOMER,
  });

  const token = _signToken(user);

  return { user: _toPublicUser(user), token };
}

/**
 * Authenticate a user and return a JWT.
 *
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ user: { id: string, email: string }, token: string }>}
 */
async function login({ email, password }) {
  const GENERIC_ERROR_MESSAGE = 'Incorrect email or password!';

  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    const err = new Error(GENERIC_ERROR_MESSAGE);
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  const user = await userRepository.findByEmail(email);
  if (!user) {
    const err = new Error(GENERIC_ERROR_MESSAGE);
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    const err = new Error(GENERIC_ERROR_MESSAGE);
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  const token = _signToken(user);

  return { user: _toPublicUser(user), token };
}

/**
 * Retrieve the public profile of the currently authenticated user.
 *
 * @param {string} userId
 * @returns {Promise<{ user: { id: string, email: string, role?: string } }>}
 */
async function getProfile(userId) {
  const user = await userRepository.findById(userId);
  if (!user) {
    const err = new Error('User account not found.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  return { user: _toPublicUser(user) };
}

module.exports = { register, login, getProfile };
