'use strict';

const { Router } = require('express');
const authController = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddleware');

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

/**
 * @route  GET /api/v1/auth/me
 * @desc   Retrieve current authenticated user profile
 * @access Protected
 */
router.get('/me', verifyToken, authController.me);

/**
 * @route  POST /api/v1/auth/logout
 * @desc   Stateless logout acknowledgement
 * @access Protected
 */
router.post('/logout', verifyToken, authController.logout);

module.exports = router;
