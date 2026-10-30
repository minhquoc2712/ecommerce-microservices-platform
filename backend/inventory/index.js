'use strict';

const inventoryService = require('./services/inventoryService');
const inventoryController = require('./controllers/inventoryController');
const router = require('./routes/inventoryRoutes');

module.exports = {
  inventoryService,
  inventoryController,
  router,
};
