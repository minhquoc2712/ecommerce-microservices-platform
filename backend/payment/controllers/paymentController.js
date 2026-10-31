'use strict';

const paymentService = require('../services/paymentService');
const { randomUUID } = require('crypto');

function _errorBody(code, message, details, requestId) {
  const body = { code, message };
  if (Array.isArray(details) && details.length > 0) body.details = details;
  if (requestId) body.requestId = requestId;
  return body;
}

/**
 * POST /api/v1/payment/confirm
 * Confirm result from Mock Payment Gateway per openapi-auth-checkout_4.yaml
 */
async function confirmPayment(req, res) {
  const requestId = randomUUID();
  try {

    const { orderId, status, idempotencyKey, } = req.body;

    const result = await paymentService.confirmPayment({ orderId, status, idempotencyKey });

    // Trả về đủ orderId, status, message theo openapi-auth-checkout_4.yaml
    return res.status(200).json({
      orderId: result?.orderId || orderId,
      status: result?.status || status,
      message: 'Payment confirmed successfully',
    });
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    let statusCode = 500;
    if (code === 'VALIDATION_FAILED') statusCode = 400;
    if (code === 'ORDER_NOT_FOUND') statusCode = 404;

    return res.status(statusCode).json(_errorBody(code, err.message, err.details, requestId));
  }
}

module.exports = { confirmPayment };