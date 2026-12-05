'use strict';

const paymentRepository = require('../repositories/paymentRepository');
const mockPaymentGateway = require('../gateways/mockPaymentGateway');
const { PAYMENT_STATUS } = require('../models/PaymentTransaction');

/**
 * Authorize payment via MockPaymentGateway and record transaction in MongoDB.
 *
 * @param {{
 *   amount: number,
 *   idempotencyKey: string,
 *   paymentInfo?: object,
 *   orderId?: string | null,
 *   paymentMethod?: string
 * }} params
 * @returns {Promise<{ success: boolean, transactionId: string, status: string }>}
 */
async function processMockPayment({
  amount,
  idempotencyKey,
  paymentInfo = {},
  orderId = null,
  paymentMethod = 'MOCK_GATEWAY',
}) {
  // Check for existing transaction with same idempotency key (idempotency check)
  const existing = await paymentRepository.findByIdempotencyKey(idempotencyKey);
  if (existing) {
    return {
      success: existing.status === PAYMENT_STATUS.SUCCESS,
      transactionId: existing._id.toString(),
      status: existing.status,
      isDuplicate: true,
    };
  }

  // Call mock gateway
  const gatewayResult = await mockPaymentGateway.processMockPayment(
    amount,
    paymentInfo,
    idempotencyKey
  );

  const status = gatewayResult.success ? PAYMENT_STATUS.SUCCESS : PAYMENT_STATUS.FAILED;

  // Persist transaction record
  const transaction = await paymentRepository.create({
    orderId,
    idempotencyKey,
    amount,
    status,
    paymentMethod,
  });

  return {
    success: gatewayResult.success,
    transactionId: transaction._id.toString(),
    status,
    message: gatewayResult.message,
  };
}

/**
 * Confirm payment status from external webhook or mock UI confirm.
 * Matches POST /payment/confirm declared in openapi-auth-checkout.yaml.
 *
 * @param {{ orderId: string, status: string, idempotencyKey: string }} params
 */
async function confirmPayment({ orderId, status, idempotencyKey }) {
  if (typeof orderId !== 'string' || !/^[a-f0-9]{24}$/i.test(orderId) || typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
    const err = new Error('orderId, status, and idempotencyKey are required');
    err.code = 'VALIDATION_FAILED';
    throw err;
  }

  if (![PAYMENT_STATUS.SUCCESS, PAYMENT_STATUS.FAILED].includes(status)) {
    const err = new Error('Invalid payment status');
    err.code = 'VALIDATION_FAILED';
    throw err;
  }

  const updatedTx = await paymentRepository.updateStatus(idempotencyKey, status, orderId);
  if (!updatedTx) {
    const err = new Error('Payment transaction or order not found');
    err.code = 'ORDER_NOT_FOUND';
    throw err;
  }
  return updatedTx;
}

module.exports = {
  processMockPayment,
  confirmPayment,
};
