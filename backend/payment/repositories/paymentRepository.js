'use strict';

const { PaymentTransaction } = require('../models/PaymentTransaction');

async function findByIdempotencyKey(idempotencyKey) {
  if (!idempotencyKey) return null;
  return PaymentTransaction.findOne({ idempotencyKey }).lean();
}

async function findByOrderId(orderId) {
  if (!orderId) return null;
  return PaymentTransaction.find({ orderId }).lean();
}

async function create(data) {
  const transaction = new PaymentTransaction(data);
  return transaction.save();
}

async function updateStatus(idempotencyKey, status, orderId = null) {
  const update = { status };
  if (orderId) update.orderId = orderId;
  return PaymentTransaction.findOneAndUpdate(
    { idempotencyKey },
    { $set: update },
    { new: true }
  ).lean();
}

module.exports = {
  findByIdempotencyKey,
  findByOrderId,
  create,
  updateStatus,
};
