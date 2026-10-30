'use strict';

const { Router } = require('express');
const checkoutController = require('../controllers/checkoutController');
const { verifyToken } = require('../../auth');

const router = Router();

router.post('/', verifyToken, checkoutController.checkout);

module.exports = router;
