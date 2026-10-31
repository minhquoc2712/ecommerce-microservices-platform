'use strict';

const cartRepository = require('../repositories/cartRepository');
const variantRepository = require('../../catalog/repositories/variantRepository');
const productRepository = require('../../catalog/repositories/productRepository');

/**
 * Format money amount to { amount, currency: 'USD' }
 */
function _toMoney(amount) {
  const num = typeof amount === 'number' ? amount : parseFloat(amount?.toString() || '0');
  return {
    amount: Number(num.toFixed(2)),
    currency: 'USD',
  };
}

/**
 * Get active cart for user, populated with fresh variant and product details,
 * stock warnings, and re-calculated totals.
 *
 * @param {string} userId
 */
async function getCart(userId) {
  const cart = await cartRepository.getOrCreateCart(userId);
  const items = [];
  let calculatedTotal = 0;

  for (const item of cart.items || []) {
    const variant = await variantRepository.findById(item.variantId);
    if (!variant || variant.isArchived) continue;

    const product = await productRepository.findById(variant.productId);
    const unitPrice = parseFloat(variant.price?.toString() || '0');
    const availableStock = variant.stock || 0;
    const requestedQty = item.quantity;
    const effectiveQty = Math.min(requestedQty, availableStock);

    const subtotal = effectiveQty * unitPrice;
    calculatedTotal += subtotal;

    let stockWarning = null;
    if (availableStock < requestedQty) {
      stockWarning = availableStock === 0 ? 'Out of stock' : `Only ${availableStock} left in stock`;
    }

    items.push({
      variantId: variant._id.toString(),
      productId: product ? product._id.toString() : variant.productId.toString(),
      productName: product ? product.name : 'Unknown Product',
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

async function clearCart(userId, options = {}) {
  return cartRepository.clearCart(userId, options);
}

module.exports = {
  getCart,
  clearCart,
};
