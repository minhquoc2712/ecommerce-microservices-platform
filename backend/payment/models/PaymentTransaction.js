'use strict';

const mongoose = require('mongoose');

const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
});

const paymentTransactionSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      index: true,
      default: null,
    },
    idempotencyKey: {
      type: String,
      required: [true, 'idempotencyKey is required'],
      unique: true,
      trim: true,
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'Payment amount is required'],
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    paymentMethod: {
      type: String,
      default: 'MOCK_GATEWAY',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false, versionKey: false }
);

paymentTransactionSchema.index({ idempotencyKey: 1 }, { unique: true });

const PaymentTransaction = mongoose.model(
  'PaymentTransaction',
  paymentTransactionSchema,
  'payment_transactions'
);

module.exports = { PaymentTransaction, PAYMENT_STATUS };
