'use strict';

const inventoryService = require('../services/inventoryService');
const { randomUUID } = require('crypto');

function _errorBody(code, message, details, requestId) {
  const body = { code, message };
  if (Array.isArray(details) && details.length > 0) body.details = details;
  if (requestId) body.requestId = requestId;
  return body;
}

/**
 * PATCH /api/v1/inventory/update
 * Update inventory quantity (reserve or restock) per openapi-auth-checkout.yaml
 */
async function updateInventory(req, res) {
  const requestId = randomUUID();
  try {
    const { variantId, quantityChange, idempotencyKey } = req.body;
    const result = await inventoryService.updateInventory({
      variantId,
      quantityChange,
      idempotencyKey,
    });
    return res.status(200).json(result);
  } catch (err) {
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    let status = 500;
    if (code === 'VALIDATION_FAILED' || code === 'INSUFFICIENT_STOCK') status = 400;
    if (code === 'FORBIDDEN') status = 403;
    if (code === 'NOT_FOUND') status = 404;
    if (code === 'CONFLICT') status = 409;
    return res.status(status).json(_errorBody(code, err.message, err.details, requestId));
  }
}

module.exports = { updateInventory };
