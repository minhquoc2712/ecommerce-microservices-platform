'use strict';

const { Router } = require('express');
const authController = require('../controllers/authController');

const router = Router();

/**
 * @route  POST /api/v1/auth/register
 * @desc   Register a new user account
 * @access Public
 */
router.post('/register', authController.register);

/**
 * @route  POST /api/v1/auth/login
 * @desc   Authenticate and receive a JWT
 * @access Public
 */
router.post('/login', authController.login);

module.exports = router;
