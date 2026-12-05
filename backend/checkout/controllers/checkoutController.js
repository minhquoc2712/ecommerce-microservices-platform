'use strict';

const { randomUUID } = require('crypto');
const checkoutService = require('../services/checkoutService');

function _statusForCode(code) {
  switch (code) {
    case 'VALIDATION_FAILED':
    case 'INVALID_COUPON':
      return 400;
    case 'INSUFFICIENT_STOCK':
      return 409;
    case 'PAYMENT_FAILED':
      return 402;
    default:
      return 500;
  }
}

async function checkout(req, res) {
  const requestId = randomUUID();
  try {
    const result = await checkoutService.checkout(req.user.id, req.body || {});
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    const status = _statusForCode(code);
    if (status === 500) {
      console.error('[checkoutController.checkout]', err);
    }
    const body = { code, message: err.message, requestId };
    if (Array.isArray(err.details) && err.details.length > 0) body.details = err.details;
    return res.status(status).json(body);
  }
}

module.exports = { checkout };
