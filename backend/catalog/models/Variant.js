'use strict';

const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'productId is required'],
      index: true,
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      trim: true,
    },
    attributes: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'Price is required'],
    },
    stock: {
      type: Number,
      required: [true, 'Stock is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    restockedOrders: { type: [mongoose.Schema.Types.ObjectId], default: undefined, select: false },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: false, versionKey: false }
);

const Variant = mongoose.model('Variant', variantSchema, 'variants');

module.exports = { Variant };
