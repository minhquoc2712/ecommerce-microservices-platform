'use strict';

const { Product } = require('./models/Product');
const { Variant } = require('./models/Variant');
const productRepository = require('./repositories/productRepository');
const variantRepository = require('./repositories/variantRepository');

module.exports = {
  Product,
  Variant,
  productRepository,
  variantRepository,
};
