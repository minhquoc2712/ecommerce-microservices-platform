'use strict';

const variantRepository = require('../../catalog/repositories/variantRepository');

// Cache to prevent duplicate updates per idempotencyKey for PATCH /inventory/update
const processedIdempotencyKeys = new Set();

/**
 * Check if all requested items are in stock.
 */
async function checkStockAvailability(items) {
  const issues = [];
  for (const item of items) {
    const variant = await variantRepository.findById(item.variantId);
    if (!variant || variant.isArchived) {
      issues.push({
        field: `items.${item.variantId}`,
        issue: 'Product variant is unavailable or archived',
      });
      continue;
    }
    if (variant.stock < item.quantity) {
      issues.push({
        field: `items.${item.variantId}`,
        issue: `Insufficient stock for SKU ${variant.sku}. Available: ${variant.stock}, requested: ${item.quantity}`,
      });
    }
  }

  return {
    available: issues.length === 0,
    issues,
  };
}

/**
 * Atomically deduct stock for multiple items with compensation rollback.
 */
async function deductStockWithCompensation(items, options = {}) {
  const deductedItems = [];

  for (const item of items) {
    const updated = await variantRepository.deductStock(item.variantId, item.quantity, options);

    if (!updated) {
      for (const rolledBack of deductedItems) {
        await variantRepository.restoreStock(rolledBack.variantId, rolledBack.quantity, options);
      }
      const err = new Error(`Insufficient stock for variant ${item.variantId}`);
      err.code = 'INSUFFICIENT_STOCK';
      throw err;
    }

    deductedItems.push(item);
  }

  return true;
}

/**
 * Restore stock for all items in an order (UC11).
 */
async function restoreStock(items, options = {}) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    await variantRepository.restoreStock(item.variantId, item.quantity, options);
  }
}

/**
 * PATCH /api/v1/inventory/update
 * Atomically reserve or restock a variant.
 */
async function updateInventory({ variantId, quantityChange, idempotencyKey }) {
  if (!variantId || typeof quantityChange !== 'number' || !idempotencyKey) {
    const err = new Error('variantId, quantityChange, and idempotencyKey are required');
    err.code = 'VALIDATION_FAILED';
    throw err;
  }

  if (processedIdempotencyKeys.has(idempotencyKey)) {
    const err = new Error('Duplicate request with same idempotencyKey');
    err.code = 'CONFLICT';
    throw err;
  }

  const variant = await variantRepository.findById(variantId);
  if (!variant) {
    const err = new Error('Variant not found');
    err.code = 'NOT_FOUND';
    throw err;
  }

  let updatedVariant = null;

  if (quantityChange < 0) {
    const needed = Math.abs(quantityChange);
    updatedVariant = await variantRepository.deductStock(variantId, needed);
    if (!updatedVariant) {
      const err = new Error('Insufficient stock quantity');
      err.code = 'INSUFFICIENT_STOCK';
      throw err;
    }
  } else if (quantityChange > 0) {
    updatedVariant = await variantRepository.restoreStock(variantId, quantityChange);
  }

  processedIdempotencyKeys.add(idempotencyKey);

  return {
    variantId: variantId,
    newStock: updatedVariant ? updatedVariant.stock : variant.stock,
  };
}

module.exports = {
  checkStockAvailability,
  deductStockWithCompensation,
  restoreStock,
  updateInventory,
};