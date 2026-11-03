'use strict';

const { randomUUID } = require('crypto');
const cartService = require('../services/cartService');

function _statusForCode(code) {
  switch (code) {
    case 'VALIDATION_FAILED':
      return 400;
    case 'UNAUTHORIZED':
      return 401;
    case 'NOT_FOUND':
      return 404;
    case 'INSUFFICIENT_STOCK':
      return 409;
    default:
      return 500;
  }
}

function _sendError(res, err, label) {
  const requestId = randomUUID();
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const status = _statusForCode(code);
  if (status === 500) {
    console.error(`[cartController.${label}]`, err);
  }
  const body = { code, message: err.message || 'Unexpected error', requestId };
  if (Array.isArray(err.details) && err.details.length > 0) {
    body.details = err.details;
  }
  return res.status(status).json(body);
}

async function getCart(req, res) {
  try {
    const cart = await cartService.getCart(req.user.id);
    return res.status(200).json(cart);
  } catch (err) {
    return _sendError(res, err, 'getCart');
  }
}

async function addItem(req, res) {
  try {
    const cart = await cartService.addItem(req.user.id, req.body || {});
    return res.status(200).json(cart);
  } catch (err) {
    return _sendError(res, err, 'addItem');
  }
}

async function updateItem(req, res) {
  try {
    const cart = await cartService.updateItemQuantity(
      req.user.id,
      req.params.variantId,
      req.body || {}
    );
    return res.status(200).json(cart);
  } catch (err) {
    return _sendError(res, err, 'updateItem');
  }
}

async function removeItem(req, res) {
  try {
    const cart = await cartService.removeItem(req.user.id, req.params.variantId);
    return res.status(200).json(cart);
  } catch (err) {
    return _sendError(res, err, 'removeItem');
  }
}

module.exports = {
  getCart,
  addItem,
  updateItem,
  removeItem,
};
