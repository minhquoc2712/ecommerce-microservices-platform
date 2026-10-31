'use strict';

const jwt = require('jsonwebtoken');

/**
 * Extract the Bearer token from the Authorization header.
 *
 * @param {import('express').Request} req
 * @returns {string | null}
 */
function _extractToken(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Middleware: Require a valid JWT Bearer token.
 * Attaches `req.user = { id, email, role }` on success.
 * Responds 401 with `{ code: "UNAUTHORIZED", message }` on failure.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function verifyToken(req, res, next) {
  const token = _extractToken(req);

  if (!token) {
    return res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Access token is missing',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
    return next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Access token has expired'
        : 'Access token is invalid';
    return res.status(401).json({
      code: 'UNAUTHORIZED',
      message,
    });
  }
}

/**
 * Middleware: Optionally verify a JWT Bearer token.
 * If a valid token is present, attaches `req.user = { id, email, role }`.
 * If absent or invalid, simply calls next() without setting `req.user`.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function optionalAuth(req, res, next) {
  const token = _extractToken(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch {
    // Silently ignore invalid / expired tokens for optional auth
  }

  return next();
}

/**
 * Middleware: Require one or more specific roles.
 * Must be placed after `verifyToken` in the middleware chain.
 * Responds 403 with `{ code: "FORBIDDEN", message }` if role doesn't match.
 *
 * @param {...string} allowedRoles
 * @returns {import('express').RequestHandler}
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Access denied: Insufficient role permissions',
      });
    }

    return next();
  };
}

module.exports = { verifyToken, optionalAuth, requireRole };
