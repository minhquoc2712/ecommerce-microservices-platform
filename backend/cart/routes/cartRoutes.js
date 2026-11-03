'use strict';

const { Router } = require('express');
const cartController = require('../controllers/cartController');
const { verifyToken } = require('../../auth');

const router = Router();

router.use(verifyToken);

router.get('/', cartController.getCart);
router.post('/items', cartController.addItem);
router.patch('/items/:variantId', cartController.updateItem);
router.delete('/items/:variantId', cartController.removeItem);

module.exports = router;
