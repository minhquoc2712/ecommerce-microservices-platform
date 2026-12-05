'use strict';

const { Router } = require('express');
const paymentController = require('../controllers/paymentController');
const { verifyToken, requireRole, ROLES } = require('../../auth');

const router = Router();

/**
 * @route POST /api/v1/payment/confirm
 * @desc Confirm payment from mock gateway
 * @access Protected
 */
router.post('/confirm', verifyToken, requireRole(ROLES.SELLER_ADMIN), paymentController.confirmPayment);

module.exports = router;
