'use strict';

// Functions that check the data sent to the coupon APIs.
// If the data is wrong, they throw a 400 error with a list of the wrong fields (details).

const { createValidationError } = require('../common/http');
const { DISCOUNT_TYPES } = require('./models/Coupon');

const CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

/* ---------- Small check functions ---------- */

// A normal object (not null and not an array).
function isPlainObject(value) {
  if (value === null) {
    return false;
  }
  if (typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return false;
  }
  return true;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isDateText(value) {
  if (typeof value !== 'string') {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

// Each check adds an entry to "details" when the value is wrong.

function checkDescription(value, details) {
  if (typeof value !== 'string' || value.length > 200) {
    details.push({ field: 'description', issue: 'must be a string up to 200 characters' });
  }
}

function checkMinimumOrderAmount(value, details) {
  if (!isFiniteNumber(value) || value < 0) {
    details.push({ field: 'minimumOrderAmount', issue: 'must be a number >= 0' });
  }
}

function checkUsageLimit(value, details) {
  if (value === null) {
    return;
  }
  if (!Number.isInteger(value) || value < 1) {
    details.push({ field: 'usageLimit', issue: 'must be an integer >= 1 or null' });
  }
}

function checkExpiresAt(value, details) {
  if (value === null) {
    return;
  }
  if (!isDateText(value)) {
    details.push({ field: 'expiresAt', issue: 'must be a date (YYYY-MM-DD) or null' });
  }
}

function checkIsActive(value, details) {
  if (typeof value !== 'boolean') {
    details.push({ field: 'isActive', issue: 'must be a boolean' });
  }
}

function checkLimits(body, details) {
  if (body.perCustomerLimit != null && (!Number.isInteger(body.perCustomerLimit) || body.perCustomerLimit < 1))
    details.push({ field: 'perCustomerLimit', issue: 'Use a positive integer.' });
  if (body.maximumDiscount != null && (!isFiniteNumber(body.maximumDiscount) || body.maximumDiscount < 0.01))
    details.push({ field: 'maximumDiscount', issue: 'Use a positive amount.' });
}
function throwIfAny(details) {
  if (details.length > 0) {
    throw createValidationError(details);
  }
}

/* ---------- Checks for each API ---------- */

// POST /admin/coupons
function validateCouponCreate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: 'body', issue: 'must be an object' }]);
  }

  const details = [];

  let codeText = '';
  if (typeof body.code === 'string') {
    const trimmedCode = body.code.trim();
    codeText = trimmedCode.toUpperCase();
  }
  if (!CODE_PATTERN.test(codeText)) {
    details.push({ field: 'code', issue: 'must be 3-32 characters: letters, digits, "-" or "_"' });
  }

  const allowedTypes = Object.values(DISCOUNT_TYPES);
  if (!allowedTypes.includes(body.discountType)) {
    details.push({ field: 'discountType', issue: 'must be one of ' + allowedTypes.join(', ') });
  }

  if (!isFiniteNumber(body.discountValue) || body.discountValue <= 0) {
    details.push({ field: 'discountValue', issue: 'must be greater than 0' });
  } else if (body.discountType === DISCOUNT_TYPES.PERCENT && body.discountValue > 100) {
    details.push({ field: 'discountValue', issue: 'must be at most 100 for a PERCENT coupon' });
  }

  if (body.description !== undefined) {
    checkDescription(body.description, details);
  }
  if (body.minimumOrderAmount !== undefined) {
    checkMinimumOrderAmount(body.minimumOrderAmount, details);
  }
  if (body.usageLimit !== undefined) {
    checkUsageLimit(body.usageLimit, details);
  }
  if (body.expiresAt !== undefined) {
    checkExpiresAt(body.expiresAt, details);
  }
  if (body.isActive !== undefined) {
    checkIsActive(body.isActive, details);
  }

  checkLimits(body, details);
  throwIfAny(details);
}

// PATCH /admin/coupons/:couponId  (the code, type and value cannot be changed)
function validateCouponUpdate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: 'body', issue: 'must be an object' }]);
  }

  const details = [];
  const allowedFields = ['description', 'isActive', 'minimumOrderAmount', 'usageLimit', 'expiresAt', 'perCustomerLimit', 'maximumDiscount'];
  const sentFields = Object.keys(body);

  if (sentFields.length === 0) {
    details.push({ field: 'body', issue: 'must contain at least one field' });
  }
  for (const fieldName of sentFields) {
    if (!allowedFields.includes(fieldName)) {
      details.push({ field: fieldName, issue: 'cannot be changed' });
    }
  }

  if ('description' in body) {
    checkDescription(body.description, details);
  }
  if ('isActive' in body) {
    checkIsActive(body.isActive, details);
  }
  if ('minimumOrderAmount' in body) {
    checkMinimumOrderAmount(body.minimumOrderAmount, details);
  }
  if ('usageLimit' in body) {
    checkUsageLimit(body.usageLimit, details);
  }
  if ('expiresAt' in body) {
    checkExpiresAt(body.expiresAt, details);
  }

  checkLimits(body, details);
  throwIfAny(details);
}

// POST /coupons/validate  (the customer checks a code against the cart subtotal)
function validateCouponCheck(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: 'body', issue: 'must be an object' }]);
  }

  const details = [];

  if (typeof body.code !== 'string' || body.code.trim() === '') {
    details.push({ field: 'code', issue: 'is required' });
  }
  if (!isFiniteNumber(body.subtotal) || body.subtotal < 0) {
    details.push({ field: 'subtotal', issue: 'must be a number >= 0' });
  }

  throwIfAny(details);
}

module.exports = {
  validateCouponCreate,
  validateCouponUpdate,
  validateCouponCheck,
};