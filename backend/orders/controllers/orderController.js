'use strict';

const orderService = require('../services/orderService');
const { randomUUID } = require('crypto');

function _errorBody(code, message, details, requestId) {
  const body = { code, message };
  if (Array.isArray(details) && details.length > 0) body.details = details;
  if (requestId) body.requestId = requestId;
  return body;
}

function _statusForCode(code) {
  switch (code) {
    case 'VALIDATION_FAILED':
    case 'VALIDATION_ERROR':
      return 400;
    case 'UNAUTHORIZED':
      return 401;
    case 'FORBIDDEN':
      return 403;
    case 'NOT_FOUND':
      return 404;
    case 'ORDER_NOT_CANCELLABLE':
    case 'INVALID_STATUS_TRANSITION':
    case 'CONFLICT':
      return 409;
    default:
      return 500;
  }
}

/**
 * GET /api/v1/orders
 * Customer: list order history
 */
async function getMyOrders(req, res) {
  const requestId = randomUUID();
  try {
    const { status, lookup, page, limit } = req.query;
    const result = await orderService.getMyOrders(req.user.id, { status, lookup, page, limit });
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

/**
 * GET /api/v1/orders/:orderId
 * Customer: get single order details
 */
async function getMyOrderDetails(req, res) {
  const requestId = randomUUID();
  try {
    const { orderId } = req.params;
    const result = await orderService.getMyOrderDetails(orderId, req.user.id);
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

/**
 * POST /api/v1/orders/:orderId/cancel
 * Customer: cancel pending order and restore stock
 */
async function cancelMyOrder(req, res) {
  const requestId = randomUUID();
  try {
    const { orderId } = req.params;
    const { reason } = req.body || {};
    const result = await orderService.cancelOrder(orderId, {
      userId: req.user.id,
      role: 'CUSTOMER',
      reason,
    });
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

async function refuseDelivery(req, res) {
  try {
    const result = await orderService.refuseDelivery(req.params.orderId, req.user.id, req.body?.reason);
    return res.json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, randomUUID()));
  }
}

/**
 * GET /api/v1/admin/orders
 * Admin: list all incoming orders
 */
async function adminListOrders(req, res) {
  const requestId = randomUUID();
  try {
    const { status, startDate, endDate, page, limit } = req.query;
    const result = await orderService.adminListOrders({ status, startDate, endDate, page, limit });
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

/**
 * GET /api/v1/admin/orders/:orderId
 * Admin: get order details
 */
async function adminGetOrder(req, res) {
  const requestId = randomUUID();
  try {
    const { orderId } = req.params;
    const result = await orderService.adminGetOrder(orderId);
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

/**
 * PATCH /api/v1/admin/orders/:orderId/status
 * Admin: advance order status (PENDING -> SHIPPED -> DELIVERED)
 */
async function adminUpdateStatus(req, res) {
  const requestId = randomUUID();
  try {
    const { orderId } = req.params;
    const { status } = req.body;
    if (!status) {
      return res.status(400).json(_errorBody('VALIDATION_FAILED', 'status is required', undefined, requestId));
    }
    const result = await orderService.adminUpdateStatus(orderId, status);
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

/**
 * POST /api/v1/admin/orders/:orderId/cancel
 * Admin: cancel order and restore stock
 */
async function adminCancelOrder(req, res) {
  const requestId = randomUUID();
  try {
    const { orderId } = req.params;
    const { reason } = req.body || {};
    const result = await orderService.cancelOrder(orderId, {
      userId: req.user.id,
      role: 'SELLER_ADMIN',
      reason,
    });
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    return res.status(_statusForCode(code)).json(_errorBody(code, err.message, err.details, requestId));
  }
}

module.exports = {
  refuseDelivery,
  getMyOrders,
  getMyOrderDetails,
  cancelMyOrder,
  adminListOrders,
  adminGetOrder,
  adminUpdateStatus,
  adminCancelOrder,
};
