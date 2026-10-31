'use strict';

const { Product } = require('./models/Product');
const { Variant } = require('./models/Variant');
const productRepository = require('./repositories/productRepository');
const variantRepository = require('./repositories/variantRepository');
const router = require('./routes/catalogRoutes');

module.exports = {
  router,
  Product,
  Variant,
  productRepository,
  variantRepository,
};
