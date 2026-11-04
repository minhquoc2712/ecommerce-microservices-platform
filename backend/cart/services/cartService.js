'use strict';

const cartRepository = require('../repositories/cartRepository');
const variantRepository = require('../../catalog/repositories/variantRepository');
const productRepository = require('../../catalog/repositories/productRepository');

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

function _toMoney(amount) {
  const num = typeof amount === 'number' ? amount : parseFloat(amount?.toString() || '0');
  return {
    amount: Number(num.toFixed(2)),
    currency: 'USD',
  };
}

function _serviceError(code, message, details = []) {
  const err = new Error(message);
  err.code = code;
  if (details.length > 0) err.details = details;
  return err;
}

function _validateVariantId(variantId) {
  if (typeof variantId !== 'string' || !OBJECT_ID_REGEX.test(variantId)) {
    throw _serviceError('VALIDATION_FAILED', 'Invalid variantId', [
      { field: 'variantId', issue: 'must be a valid 24-character ObjectId' },
    ]);
  }
}

function _validateQuantity(quantity) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw _serviceError('VALIDATION_FAILED', 'Quantity must be a positive integer', [
      { field: 'quantity', issue: 'must be an integer >= 1' },
    ]);
  }
}

/**
 * Get active cart for user, populated with fresh variant and product details,
 * stock warnings, and re-calculated totals.
 */
async function getCart(userId) {
  const cart = await cartRepository.getOrCreateCart(userId);
  const items = [];
  let calculatedTotal = 0;

  for (const item of cart.items || []) {
    const variant = await variantRepository.findById(item.variantId);
    if (!variant || variant.isArchived) continue;

    const product = await productRepository.findById(variant.productId);
    if (!product || product.isArchived) continue;

    const unitPrice = parseFloat(variant.price?.toString() || '0');
    const availableStock = variant.stock || 0;
    const requestedQty = item.quantity;
    const effectiveQty = availableStock > 0 ? Math.min(requestedQty, availableStock) : requestedQty;

    const subtotal = (availableStock > 0 ? effectiveQty : 0) * unitPrice;
    calculatedTotal += subtotal;

    let stockWarning = null;
    if (availableStock === 0) {
      stockWarning = 'Out of stock';
    } else if (availableStock < requestedQty) {
      stockWarning = `Only ${availableStock} left in stock`;
    }

    items.push({
      variantId: variant._id.toString(),
      productId: product._id.toString(),
      productName: product.name,
      imageUrl: product.images?.[0] || null,
      sku: variant.sku,
      attributes: variant.attributes || {},
      unitPrice: _toMoney(unitPrice),
      quantity: effectiveQty,
      availableStock,
      subtotal: _toMoney(subtotal),
      stockWarning,
    });
  }

  return {
    id: cart._id.toString(),
    items,
    totalAmount: _toMoney(calculatedTotal),
  };
}

/**
 * Add an item to cart or increment its quantity (capped by physical stock).
 */
async function addItem(userId, { variantId, quantity = 1 } = {}) {
  _validateVariantId(variantId);
  _validateQuantity(quantity);

  const variant = await variantRepository.findById(variantId);
  if (!variant || variant.isArchived) {
    throw _serviceError('NOT_FOUND', 'Product variant not found or unavailable');
  }

  const product = await productRepository.findById(variant.productId);
  if (!product || product.isArchived) {
    throw _serviceError('NOT_FOUND', 'Product not found or archived');
  }

  const cart = await cartRepository.getOrCreateCart(userId);
  const rawItems = (cart.items || []).map((i) => ({
    variantId: i.variantId.toString(),
    quantity: i.quantity,
  }));

  const existingIndex = rawItems.findIndex((i) => i.variantId === variantId);
  const existingQty = existingIndex >= 0 ? rawItems[existingIndex].quantity : 0;
  const nextQty = existingQty + quantity;

  if (variant.stock <= 0 || nextQty > variant.stock) {
    throw _serviceError(
      'INSUFFICIENT_STOCK',
      variant.stock <= 0 ? 'This option is currently out of stock' : `Only ${variant.stock} left in stock`,
      [{ field: 'quantity', issue: `Max available stock is ${variant.stock}` }]
    );
  }

  if (existingIndex >= 0) {
    rawItems[existingIndex].quantity = nextQty;
  } else {
    rawItems.push({ variantId, quantity: nextQty });
  }

  await cartRepository.saveItems(userId, rawItems);
  return getCart(userId);
}

/**
 * Set exact quantity for an item already in cart.
 */
async function updateItemQuantity(userId, variantId, { quantity } = {}) {
  _validateVariantId(variantId);
  _validateQuantity(quantity);

  const variant = await variantRepository.findById(variantId);
  if (!variant || variant.isArchived) {
    throw _serviceError('NOT_FOUND', 'Product variant not found or unavailable');
  }

  const cart = await cartRepository.getOrCreateCart(userId);
  const rawItems = (cart.items || []).map((i) => ({
    variantId: i.variantId.toString(),
    quantity: i.quantity,
  }));

  const existingIndex = rawItems.findIndex((i) => i.variantId === variantId);
  if (existingIndex < 0) {
    throw _serviceError('NOT_FOUND', 'Item is not in cart');
  }

  if (variant.stock <= 0 || quantity > variant.stock) {
    throw _serviceError(
      'INSUFFICIENT_STOCK',
      variant.stock <= 0 ? 'This option is currently out of stock' : `Only ${variant.stock} left in stock`,
      [{ field: 'quantity', issue: `Max available stock is ${variant.stock}` }]
    );
  }

  rawItems[existingIndex].quantity = quantity;
  await cartRepository.saveItems(userId, rawItems);
  return getCart(userId);
}

/**
 * Remove a variant item from cart.
 */
async function removeItem(userId, variantId) {
  _validateVariantId(variantId);

  const cart = await cartRepository.getOrCreateCart(userId);
  const rawItems = (cart.items || [])
    .map((i) => ({
      variantId: i.variantId.toString(),
      quantity: i.quantity,
    }))
    .filter((i) => i.variantId !== variantId);

  await cartRepository.saveItems(userId, rawItems);
  return getCart(userId);
}

async function clearCart(userId, options = {}) {
  return cartRepository.clearCart(userId, options);
}

module.exports = {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
};
