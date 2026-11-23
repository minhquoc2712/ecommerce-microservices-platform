'use strict';

const { Router } = require('express');
const inventoryController = require('../controllers/inventoryController');
const { verifyToken, requireRole, ROLES } = require('../../auth');

const router = Router();

/**
 * @route PATCH /api/v1/inventory/update
 * @desc Reserve or restock variant inventory
 * @access Seller/Admin only (RBAC guarded)
 */
router.patch('/update', verifyToken, requireRole(ROLES.SELLER_ADMIN), inventoryController.updateInventory);

module.exports = router;
