'use strict';

const authService = require('../services/authService');
const { randomUUID } = require('crypto');

/**
 * Build a consistent error response body matching the OpenAPI Error schema:
 *   { code: string, message: string, details?: Array<{field,issue}>, requestId?: string }
 *
 * @param {string} code
 * @param {string} message
 * @param {Array<{field:string,issue:string}> | undefined} details
 * @param {string | undefined} requestId
 */
function _errorBody(code, message, details, requestId) {
  const body = { code, message };
  if (Array.isArray(details) && details.length > 0) body.details = details;
  if (requestId) body.requestId = requestId;
  return body;
}

/**
 * Map a service-layer error code to the correct HTTP status code.
 * Matches exactly the status codes declared in openapi-auth-checkout.yaml:
 *   POST /auth/register: 201 (ok) | 400 (VALIDATION_FAILED, EMAIL_ALREADY_EXISTS)
 *   POST /auth/login:    200 (ok) | 401 (INVALID_CREDENTIALS)
 *
 * @param {string} code
 * @returns {number}
 */
function _statusForCode(code) {
  switch (code) {
    case 'VALIDATION_FAILED':
    case 'EMAIL_ALREADY_EXISTS':
      return 400;
    case 'INVALID_CREDENTIALS':
    case 'UNAUTHORIZED':
      return 401;
    default:
      return 500;
  }
}

/**
 * POST /api/v1/auth/register
 * Register a new user account.
 * Success: 201 AuthResponse  { user: { id, email }, token }
 * Failure: 400 Error         { code, message, details?, requestId }
 */
async function register(req, res) {
  const requestId = randomUUID();
  try {
    const { email, password, confirmPassword } = req.body;
    const result = await authService.register({ email, password, confirmPassword });
    return res.status(201).json(result);
  } catch (err) {
    let code = err.code;
    let message = err.message;

    // Handle concurrent MongoDB duplicate key error (E11000)
    if (code === 11000) {
      code = 'EMAIL_ALREADY_EXISTS';
      message = 'Email already taken!';
    } else if (!code || typeof code === 'number') {
      code = 'INTERNAL_SERVER_ERROR';
    }

    const status = _statusForCode(code);
    if (status === 500) {
      console.error('[authController.register]', err);
    }
    return res
      .status(status)
      .json(_errorBody(code, message, err.details, requestId));
  }
}

/**
 * POST /api/v1/auth/login
 * Authenticate a user and return a JWT.
 * Success: 200 AuthResponse  { user: { id, email }, token }
 * Failure: 401 Error         { code: "INVALID_CREDENTIALS", message, requestId }
 */
async function login(req, res) {
  const requestId = randomUUID();
  try {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    const status = _statusForCode(code);
    if (status === 500) {
      console.error('[authController.login]', err);
    }
    return res
      .status(status)
      .json(_errorBody(code, err.message, undefined, requestId));
  }
}

/**
 * GET /api/v1/auth/me
 * Return the currently authenticated user's profile.
 */
async function me(req, res) {
  const requestId = randomUUID();
  try {
    const result = await authService.getProfile(req.user.id);
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    const status = _statusForCode(code);
    if (status === 500) {
      console.error('[authController.me]', err);
    }
    return res
      .status(status)
      .json(_errorBody(code, err.message, undefined, requestId));
  }
}

/**
 * POST /api/v1/auth/logout
 * Stateless JWT session clearance acknowledgement.
 */
function logout(_req, res) {
  return res.status(200).json({ message: 'Logged out successfully.' });
}

module.exports = { register, login, me, logout };
