'use strict';

const mongoose = require('mongoose');

const ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});

const orderItemSchema = new mongoose.Schema(
  {
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      required: [true, 'variantId is required'],
    },
    sku: {
      type: String,
      required: [true, 'SKU snapshot is required'],
    },
    productName: {
      type: String,
      required: [true, 'Product name snapshot is required'],
    },
    imageUrl: {
      type: String,
      default: null,
    },
    attributes: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    priceAtPurchase: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'priceAtPurchase is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
  },
  { _id: false }
);

const deliveryInfoSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Recipient name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Delivery address is required'],
      trim: true,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
      index: true,
    },
    totalAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'totalAmount is required'],
    },
    paymentMethod: {
      type: String,
      default: 'MOCK_GATEWAY',
    },
    couponCode: {
      type: String,
      default: null,
    },
    discountAmount: {
      type: mongoose.Schema.Types.Decimal128,
      default: 0,
    },
    deliveryInfo: {
      type: deliveryInfoSchema,
      required: [true, 'deliveryInfo is required'],
    },
    items: {
      type: [orderItemSchema],
      required: [true, 'Order items are required'],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Order must contain at least one item'],
    },
    cancelReason: {
      type: String,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false, versionKey: false }
);

orderSchema.index({ userId: 1, createdAt: -1 });

const Order = mongoose.model('Order', orderSchema, 'orders');

module.exports = { Order, ORDER_STATUS };
