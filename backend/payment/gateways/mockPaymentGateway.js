'use strict';

const { randomUUID } = require('crypto');

/**
 * MockPaymentGateway
 * Simulates external payment processing for UC10.
 */
class MockPaymentGateway {
  /**
   * Process a mock payment authorization.
   *
   * @param {number} amount
   * @param {object} [paymentInfo]
   * @param {string} [idempotencyKey]
   * @returns {Promise<{ success: boolean, transactionId: string, message?: string }>}
   */
  async processMockPayment(amount, paymentInfo = {}, idempotencyKey = '') {
    // If the request explicitly requests a simulated failure (for testing or UX simulation)
    if (paymentInfo.simulateOutcome === 'FAILED' || paymentInfo.failPayment === true) {
      return {
        success: false,
        transactionId: `txn_mock_failed_${randomUUID()}`,
        message: 'Payment simulation: transaction was declined by bank or user',
      };
    }

    // Default mock behavior is success
    return {
      success: true,
      transactionId: `txn_mock_${randomUUID()}`,
      message: 'Payment simulated successfully',
    };
  }
}

module.exports = new MockPaymentGateway();
