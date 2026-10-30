'use strict';

const { Router } = require('express');
const inventoryController = require('../controllers/inventoryController');
const { verifyToken } = require('../../auth');

const router = Router();

/**
 * @route PATCH /api/v1/inventory/update
 * @desc Reserve or restock variant inventory
 * @access Protected
 */
router.patch('/update', verifyToken, inventoryController.updateInventory);

module.exports = router;
