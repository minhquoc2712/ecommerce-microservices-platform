'use strict';

// Coupon APIs. Mounted under the /api/v1 path.
//   POST   /coupons/validate        customer: check a code and see the discount
//   GET    /admin/coupons           Seller/Admin: list coupons
//   POST   /admin/coupons           Seller/Admin: create a coupon
//   PATCH  /admin/coupons/:couponId Seller/Admin: change a coupon
//   DELETE /admin/coupons/:couponId Seller/Admin: delete a coupon

const express = require('express');
const { verifyToken } = require('../../auth');
const requireAdmin = require('../../common/requireAdmin');
const { ApiError, checkId } = require('../../common/http');
const { readPaging } = require('../../catalog/validators');
const couponRepository = require('../repositories/couponRepository');
const couponService = require('../services/couponService');
const validators = require('../validators');

const router = express.Router();

/* ---------- Helper functions ---------- */

// Money in the API format { amount, currency } from a number of cents.
function centsToMoney(cents) {
  return { amount: cents / 100, currency: 'USD' };
}

// Read the expiry date. A date without a time ("2026-12-31") means the end of that day.
function readExpiresAt(text) {
  const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
  if (dateOnlyPattern.test(text)) {
    return new Date(text + 'T23:59:59.999Z');
  }
  return new Date(text);
}

// Turn a stored coupon into the JSON sent to the client.
function formatCoupon(coupon) {
  let expiresAt = null;
  if (coupon.expiresAt) {
    expiresAt = coupon.expiresAt;
  }

  let usageLimit = null;
  if (coupon.usageLimit !== undefined && coupon.usageLimit !== null) {
    usageLimit = coupon.usageLimit;
  }

  return {
    id: String(coupon._id),
    code: coupon.code,
    description: coupon.description || '',
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    maximumDiscount: coupon.maximumDiscount ?? null,
    perCustomerLimit: coupon.perCustomerLimit ?? null,
    minimumOrderAmount: coupon.minimumOrderAmount || 0,
    expiresAt: expiresAt,
    usageLimit: usageLimit,
    usedCount: coupon.usedCount || 0,
    isActive: coupon.isActive,
    createdAt: coupon.createdAt,
  };
}

function createNotFoundError() {
  return new ApiError(404, 'NOT_FOUND', 'Resource not found.');
}

/* ---------- Customer: check a coupon ---------- */

async function handleCheckCoupon(request, response) {
  validators.validateCouponCheck(request.body);

  const subtotalCents = couponService.dollarsToCents(request.body.subtotal);
  const checked = await couponService.checkCouponForSubtotal(request.body.code, subtotalCents, request.user.id);
  const coupon = checked.coupon;
  const totalCents = subtotalCents - checked.discountCents;

  response.json({
    code: coupon.code,
    description: coupon.description || '',
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount: centsToMoney(checked.discountCents),
    totalAfterDiscount: centsToMoney(totalCents),
  });
}

/* ---------- Seller/Admin: manage coupons ---------- */

async function handleListCoupons(request, response) {
  const paging = readPaging(request.query);
  const numberToSkip = (paging.page - 1) * paging.limit;

  const coupons = await couponRepository.findPage(numberToSkip, paging.limit);
  const total = await couponRepository.countAll();

  const items = [];
  for (const coupon of coupons) {
    items.push(formatCoupon(coupon));
  }
  response.json({ items: items, page: paging.page, limit: paging.limit, total: total });
}

async function handleCreateCoupon(request, response) {
  validators.validateCouponCreate(request.body);

  const body = request.body;
  const couponData = {
    maximumDiscount: body.maximumDiscount, perCustomerLimit: body.perCustomerLimit,
    code: couponService.normalizeCode(body.code),
    description: body.description || '',
    discountType: body.discountType,
    discountValue: body.discountValue,
  };
  if (body.minimumOrderAmount !== undefined) {
    couponData.minimumOrderAmount = body.minimumOrderAmount;
  }
  if (body.usageLimit !== undefined && body.usageLimit !== null) {
    couponData.usageLimit = body.usageLimit;
  }
  if (body.expiresAt !== undefined && body.expiresAt !== null) {
    couponData.expiresAt = readExpiresAt(body.expiresAt);
  }
  if (body.isActive !== undefined) {
    couponData.isActive = body.isActive;
  }

  let createdCoupon = null;
  try {
    createdCoupon = await couponRepository.create(couponData);
  } catch (error) {
    if (error && error.code === 11000) {
      throw new ApiError(409, 'DUPLICATE_COUPON_CODE', 'Coupon code already exists.');
    }
    throw error;
  }
  response.status(201);
  response.json(formatCoupon(createdCoupon));
}

async function handleUpdateCoupon(request, response) {
  const couponId = request.params.couponId;
  checkId(couponId, 'couponId');
  validators.validateCouponUpdate(request.body);

  const body = request.body;
  const changes = {};
  const simpleFields = ['description', 'isActive', 'minimumOrderAmount', 'usageLimit', 'maximumDiscount', 'perCustomerLimit'];
  for (const fieldName of simpleFields) {
    if (fieldName in body) {
      changes[fieldName] = body[fieldName];
    }
  }
  if ('expiresAt' in body) {
    if (body.expiresAt === null) {
      changes.expiresAt = null;
    } else {
      changes.expiresAt = readExpiresAt(body.expiresAt);
    }
  }

  const updatedCoupon = await couponRepository.updateById(couponId, changes);
  if (!updatedCoupon) {
    throw createNotFoundError();
  }
  response.json(formatCoupon(updatedCoupon));
}

async function handleDeleteCoupon(request, response) {
  const couponId = request.params.couponId;
  checkId(couponId, 'couponId');

  const deletedCoupon = await couponRepository.deleteById(couponId);
  if (!deletedCoupon) {
    throw createNotFoundError();
  }
  response.status(204);
  response.send();
}

router.get('/coupons/available', verifyToken, async (req, res) => {
  const { Coupon } = require('../models/Coupon');
  const items = await Coupon.find({ isActive: true, $and: [
    { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
    { $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] },
  ] }).sort({ minimumOrderAmount: 1, code: 1 }).lean();
  res.json({ items: items.filter(c => c.perCustomerLimit == null || (c.customerUses?.[req.user.id] || 0) < c.perCustomerLimit).map(formatCoupon) });
});
router.post('/coupons/validate', verifyToken, handleCheckCoupon);
router.get('/admin/coupons', requireAdmin, handleListCoupons);
router.post('/admin/coupons', requireAdmin, handleCreateCoupon);
router.patch('/admin/coupons/:couponId', requireAdmin, handleUpdateCoupon);
router.delete('/admin/coupons/:couponId', requireAdmin, handleDeleteCoupon);

module.exports = router;