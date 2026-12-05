'use strict';

const mongoose = require('mongoose');

const DISCOUNT_TYPES = Object.freeze({
  PERCENT: 'PERCENT',
  FIXED: 'FIXED',
});

// A coupon code a customer can type at checkout.
// PERCENT: discountValue is a percentage (10 means 10% off).
// FIXED: discountValue is an amount in dollars (5 means $5 off).
const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    discountType: {
      type: String,
      enum: Object.values(DISCOUNT_TYPES),
      required: [true, 'Discount type is required'],
    },
    discountValue: {
      type: Number,
      required: [true, 'Discount value is required'],
      min: [0.01, 'Discount value must be greater than 0'],
    },
    maximumDiscount: { type: Number, min: 0.01, default: null },
    perCustomerLimit: { type: Number, min: 1, default: null },
    customerUses: { type: Map, of: Number, default: undefined },
    minimumOrderAmount: {
      type: Number,
      default: 0,
      min: [0, 'Minimum order amount cannot be negative'],
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    usageLimit: {
      type: Number,
      default: null,
      min: [1, 'Usage limit must be at least 1'],
    },
    usedCount: {
      type: Number,
      default: 0,
      min: [0, 'Used count cannot be negative'],
    },
    releasedOrders: { type: [mongoose.Schema.Types.ObjectId], default: undefined, select: false },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false, versionKey: false }
);

const Coupon = mongoose.model('Coupon', couponSchema, 'coupons');

module.exports = { Coupon, DISCOUNT_TYPES };
