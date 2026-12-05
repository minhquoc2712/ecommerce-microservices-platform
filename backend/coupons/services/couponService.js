'use strict';

const couponRepository = require('../repositories/couponRepository');
const { DISCOUNT_TYPES } = require('../models/Coupon');
const { ApiError } = require('../../common/http');

// Turn the text typed by the customer into the stored form of a code: trimmed and upper case.
function normalizeCode(code) {
  if (typeof code !== 'string') {
    return '';
  }
  const trimmedCode = code.trim();
  return trimmedCode.toUpperCase();
}

// Create the error used for every coupon problem.
// It has both "errorCode" (for the coupon routes) and "code" (for the checkout controller).
function createInvalidCouponError(message) {
  const details = [{ field: 'couponCode', issue: message }];
  const error = new ApiError(400, 'INVALID_COUPON', message, details);
  error.code = 'INVALID_COUPON';
  return error;
}

// Convert dollars to whole cents (19.99 -> 1999).
function dollarsToCents(dollars) {
  return Math.round(dollars * 100);
}

// Work out the discount in cents. A discount can never be bigger than the subtotal.
function calculateDiscountCents(coupon, subtotalCents) {
  let discountCents = 0;
  if (coupon.discountType === DISCOUNT_TYPES.PERCENT) {
    discountCents = Math.round((subtotalCents * coupon.discountValue) / 100);
  } else {
    discountCents = dollarsToCents(coupon.discountValue);
  }

  if (coupon.maximumDiscount != null && coupon.discountType === 'PERCENT') {
    discountCents = Math.min(discountCents, dollarsToCents(coupon.maximumDiscount));
  }
  if (discountCents > subtotalCents) {
    discountCents = subtotalCents;
  }
  return discountCents;
}

// Throw an INVALID_COUPON error if the coupon cannot be used for this subtotal right now.
function checkCouponIsUsable(coupon, subtotalCents, now) {
  if (!coupon.isActive) {
    throw createInvalidCouponError('This coupon is not active.');
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) <= now) {
    throw createInvalidCouponError('This coupon has expired.');
  }

  const hasUsageLimit = coupon.usageLimit !== null && coupon.usageLimit !== undefined;
  if (hasUsageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw createInvalidCouponError('This coupon has reached its usage limit.');
  }

  const minimumOrderAmount = coupon.minimumOrderAmount || 0;
  if (subtotalCents < dollarsToCents(minimumOrderAmount)) {
    throw createInvalidCouponError(
      'This coupon needs an order of at least $' + minimumOrderAmount.toFixed(2) + '.'
    );
  }
}

// Find the coupon, check it, and return it with its discount in cents. Nothing is saved.
async function checkCouponForSubtotal(couponCode, subtotalCents, userId) {
  const code = normalizeCode(couponCode);
  if (code === '') {
    throw createInvalidCouponError('Please enter a coupon code.');
  }

  const coupon = await couponRepository.findByCode(code);
  if (!coupon) {
    throw createInvalidCouponError('This coupon code does not exist.');
  }

  checkCouponIsUsable(coupon, subtotalCents, new Date());
  if (userId && coupon.perCustomerLimit != null && (coupon.customerUses?.[userId] || 0) >= coupon.perCustomerLimit)
    throw createInvalidCouponError('You have used all your redemptions for this voucher.');
  const discountCents = calculateDiscountCents(coupon, subtotalCents);
  return { coupon: coupon, discountCents: discountCents };
}

// Take one use of the coupon. Throws if it can no longer be used (for example the limit was just reached).
async function reserveCouponUse(couponCode, couponId, subtotalCents, userId) {
  const updatedCoupon = await couponRepository.addOneUseIfAvailable(couponCode, couponId, subtotalCents, userId);
  if (!updatedCoupon) {
    throw createInvalidCouponError('This coupon can no longer be used.');
  }
}

// Give one use back. Does nothing when the order had no coupon.
async function releaseCouponUse(couponCode, orderId, couponId, userId) {
  if (!couponCode) {
    return;
  }
  await couponRepository.giveBackOneUse(couponCode, orderId, couponId, userId);
}

module.exports = {
  normalizeCode,
  dollarsToCents,
  calculateDiscountCents,
  checkCouponIsUsable,
  checkCouponForSubtotal,
  reserveCouponUse,
  releaseCouponUse,
};