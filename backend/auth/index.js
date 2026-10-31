'use strict';

/**
 * Auth module entry point.
 *
 * Exports:
 *   - router: Express router with /register and /login routes
 *   - verifyToken: Express middleware requiring Bearer JWT
 *   - optionalAuth: Express middleware optionally decoding Bearer JWT
 */

const router = require('./routes/authRoutes');
const { verifyToken, optionalAuth, requireRole } = require('./middlewares/authMiddleware');
const { ROLES } = require('./models/User');

module.exports = { router, verifyToken, optionalAuth, requireRole, ROLES };
