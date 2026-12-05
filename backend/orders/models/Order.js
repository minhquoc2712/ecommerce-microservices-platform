'use strict';

const mongoose = require('mongoose');

const ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  SHIPPED: 'SHIPPED',
  RETURN_REQUESTED: 'RETURN_REQUESTED',
  RETURNED: 'RETURNED',
  DELIVERED: 'DELIVERED',
  DELIVERY_FAILED: 'DELIVERY_FAILED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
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

const shipmentSchema = new mongoose.Schema(
  {
    shipperName: String,
    shipperPhone: String,
    estimatedDate: String,
    carrier: {
      type: String,
      trim: true,
      default: null,
    },
    trackingCode: {
      type: String,
      trim: true,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: null,
    },
    shippedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
    actorRole: {
      type: String,
      enum: ['CUSTOMER', 'SELLER_ADMIN', 'SYSTEM'],
      default: 'SYSTEM',
    },
    note: {
      type: String,
      trim: true,
      default: null,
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
    deliveryPhoto: { type: Buffer, select: false },
    hasDeliveryPhoto: Boolean,
    receipt: {
      confirmedAt: Date,
      deliveryRating: { type: Number, min: 1, max: 5 },
      hasPhoto: Boolean,
      photo: { type: Buffer, select: false },
    },
    notReceivedReport: {
      reportedAt: Date,
      note: String,
    },
    refundedAt: Date,
    pendingEffect: { type: String, enum: ['RESTOCK', 'COLLECT_COD'], default: undefined },
    totalAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'totalAmount is required'],
    },
    paymentMethod: {
      type: String,
      default: 'MOCK_GATEWAY',
    },
    couponUsageTracked: Boolean,
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon' },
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
    shipment: {
      type: shipmentSchema,
      default: null,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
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

orderSchema.index({ 'shipment.trackingCode': 1 }, { sparse: true });
orderSchema.index({ userId: 1, createdAt: -1 });

const Order = mongoose.model('Order', orderSchema, 'orders');

module.exports = { Order, ORDER_STATUS };
