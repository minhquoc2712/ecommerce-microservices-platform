'use strict';

const { Router } = require('express');
const orderController = require('../controllers/orderController');
const { verifyToken, requireRole, ROLES } = require('../../auth');

const customerOrderRouter = Router();
customerOrderRouter.use(verifyToken);
customerOrderRouter.get('/', orderController.getMyOrders);
customerOrderRouter.get('/:orderId', orderController.getMyOrderDetails);
customerOrderRouter.post('/:orderId/cancel', orderController.cancelMyOrder);

const adminOrderRouter = Router();
adminOrderRouter.use(verifyToken);
adminOrderRouter.use(requireRole(ROLES.SELLER_ADMIN));

adminOrderRouter.get('/', orderController.adminListOrders);
adminOrderRouter.get('/:orderId', orderController.adminGetOrder);
adminOrderRouter.patch('/:orderId/status', orderController.adminUpdateStatus);
adminOrderRouter.post('/:orderId/cancel', orderController.adminCancelOrder);

module.exports = {
  customerOrderRouter,
  adminOrderRouter,
};