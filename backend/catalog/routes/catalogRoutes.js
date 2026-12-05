// APIs for Seller/Admin to manage products, variants and stock.
// Based on docs/task3/openapi-admin.yaml. Mounted under the /api/v1 path.
//
// Note: requireAdmin is attached to EACH route (not to the whole router) so it does not
// accidentally block public routes of other modules that share the same paths.

const express = require("express");
// Models are owned by the team and live in their own files; we reuse them instead of redefining them.
const { Product } = require("../models/Product");
const { Variant } = require("../models/Variant");
const { Order } = require("../../orders/models/Order");
const requireAdmin = require("../../common/requireAdmin");
const {
  ApiError,
  checkId,
  convertDecimalToMoney,
  convertNumberToDecimal,
  createValidationError,
} = require("../../common/http");
const validators = require("../validators");
const catalogReadService = require("../services/catalogReadService");

const router = express.Router();

/* ---------- Helper functions ---------- */

function createNotFoundError() {
  return new ApiError(404, "NOT_FOUND", "Resource not found.");
}

function createDuplicateSkuError(sku) {
  return new ApiError(409, "DUPLICATE_SKU", "SKU " + sku + " already exists.");
}

// Turns a product from MongoDB into compact JSON to send to the client.
function formatProductSummary(product) {
  return {
    id: String(product._id),
    name: product.name,
    brand: product.brand || "",
    subtitle: product.subtitle || "",
    category: product.category,
    specs: product.specs || {},

    featured: Boolean(product.featured),
    externalReviews: product.externalReviews,
    images: product.images,
    isArchived: product.isArchived,
  };
}

// Turns a variant from MongoDB into JSON to send to the client.
function formatVariant(variant) {
  return {
    id: String(variant._id),
    productId: String(variant.productId),
    sku: variant.sku,
    attributes: variant.attributes || {},
    price: convertDecimalToMoney(variant.price),
    stock: variant.stock,
    isArchived: Boolean(variant.isArchived),
  };
}

// Full product: product info + description + list of variants.
function formatProductDetail(product, variants) {
  const result = formatProductSummary(product);
  result.description = product.description;
  result.variants = [];
  for (const variant of variants) {
    result.variants.push(formatVariant(variant));
  }
  return result;
}

// Adds a backslash before special characters so that if a user types ".*" it searches for the literal text ".*",
// instead of treating it as a search pattern.
function escapeSpecialCharacters(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Find a product by id. If it is not found, throw a 404 error.
async function findProductOrFail(productId) {
  checkId(productId, "productId");
  const product = await Product.findById(productId);
  if (!product) {
    throw createNotFoundError();
  }
  return product;
}

// Find a variant by id; it must belong to the given product. If it is not found, throw a 404 error.
async function findVariantOrFail(productId, variantId) {
  checkId(productId, "productId");
  checkId(variantId, "variantId");
  const variant = await Variant.findOne({ _id: variantId, productId: productId });
  if (!variant) {
    throw createNotFoundError();
  }
  return variant;
}

// Check whether any order has ever contained these variants.
async function hasBeenOrdered(variantIds) {
  const foundOrder = await Order.exists({ "items.variantId": { $in: variantIds } });
  if (foundOrder) {
    return true;
  }
  return false;
}

/* ---------- Public Storefront Catalog Routes (UC2, UC3) ---------- */

router.get("/products", async (request, response) => {
  const result = await catalogReadService.listPublicProducts(request.query);
  response.json(result);
});

router.get("/products/:productId", async (request, response) => {
  const result = await catalogReadService.getPublicProductById(request.params.productId);
  response.json(result);
});

router.get("/categories", async (request, response) => {
  const result = await catalogReadService.listCategories();
  response.json(result);
});

router.get("/brands", async (request, response) => {
  const result = await catalogReadService.listBrands(request.query);
  response.json(result);
});

/* ---------- Products ---------- */

// Create a new product (optionally with a list of variants).
router.post("/products", requireAdmin, async (request, response) => {
  validators.validateProductCreate(request.body);

  const name = request.body.name.trim();
  const category = request.body.category.trim();
  const brand = typeof request.body.brand === "string" ? request.body.brand.trim() : "";
  const subtitle = typeof request.body.subtitle === "string" ? request.body.subtitle.trim() : "";
  const description = request.body.description;
  const specs = request.body.specs || {};

  const featured = Boolean(request.body.featured);
  const images = request.body.images;
  let variantsFromClient = request.body.variants;
  if (variantsFromClient === undefined) {
    variantsFromClient = [];
  }

  // Step 1: check for duplicate SKUs BEFORE creating anything.
  const skuList = [];
  for (const variant of variantsFromClient) {
    const sku = variant.sku.trim();
    if (skuList.includes(sku)) {
      throw createDuplicateSkuError(sku); // duplicate inside the data sent by the client
    }
    skuList.push(sku);
  }
  if (skuList.length > 0) {
    const existingVariant = await Variant.findOne({ sku: { $in: skuList } });
    if (existingVariant) {
      throw createDuplicateSkuError(existingVariant.sku); // duplicate of a variant that already exists in the database
    }
  }

  // Step 2: create the product.
  const product = await Product.create({
    name: name,
    brand: brand,
    subtitle: subtitle,
    description: description,
    category: category,
    specs: specs,
    featured: featured,
    images: images,
    externalReviews: request.body.externalReviews,
  });

  // Step 3: create the variants. If this fails, delete the product just created so no half-finished data is left.
  const variantsToSave = [];
  for (const variant of variantsFromClient) {
    variantsToSave.push({
      productId: product._id,
      sku: variant.sku.trim(),
      attributes: variant.attributes,
      price: convertNumberToDecimal(variant.price.amount),
      stock: variant.stock,
    });
  }
  let savedVariants = [];
  try {
    savedVariants = await Variant.insertMany(variantsToSave);
  } catch (error) {
    await Product.deleteOne({ _id: product._id });
    throw error;
  }

  response.status(201).json(formatProductDetail(product, savedVariants));
});

// Product list for admin (includes archived products).
router.get("/admin/products", requireAdmin, async (request, response) => {
  const paging = validators.readPaging(request.query);
  const filter = {};

  // Filter by archive status: ?isArchived=true or false
  if (request.query.isArchived !== undefined) {
    if (request.query.isArchived !== "true" && request.query.isArchived !== "false") {
      throw createValidationError([{ field: "isArchived", issue: "must be true or false" }]);
    }
    filter.isArchived = request.query.isArchived === "true";
  }

  // Search by name or brand (case-insensitive): ?q=wooting
  if (typeof request.query.q === "string" && request.query.q.trim() !== "") {
    const searchText = escapeSpecialCharacters(request.query.q.trim());
    const regex = { $regex: searchText, $options: "i" };
    filter.$or = [{ name: regex }, { brand: regex }, { category: regex }];
  }

  const numberToSkip = (paging.page - 1) * paging.limit;
  const products = await Product.find(filter)
    .sort({ _id: -1 }) // newest first
    .skip(numberToSkip)
    .limit(paging.limit);
  const total = await Product.countDocuments(filter);

  const items = [];
  const stock = await Variant.aggregate([
    { $match: { productId: { $in: products.map(p => p._id) }, isArchived: { $ne: true } } },
    { $group: { _id: '$productId', stock: { $sum: '$stock' }, empty: { $min: '$stock' }, min: { $min: '$price' }, max: { $max: '$price' } } },
  ]);
  const byProduct = new Map(stock.map(row => [String(row._id), row]));
  for (const product of products) {
    const row = byProduct.get(String(product._id));
    items.push({ ...formatProductSummary(product), stock: row?.stock || 0, emptyVariant: row?.empty === 0,
      priceMin: row ? Number(row.min) : null, priceMax: row ? Number(row.max) : null });
  }
  response.json({ items: items, page: paging.page, limit: paging.limit, total: total });
});

// Update product information (does not change price or stock).
router.patch("/products/:productId", requireAdmin, async (request, response) => {
  const productId = request.params.productId;
  checkId(productId, "productId");
  validators.validateProductUpdate(request.body);

  // Take only the allowed fields, and trim extra spaces from text fields.
  const changes = { ...request.body };
  if (changes.name !== undefined) {
    changes.name = changes.name.trim();
  }
  if (changes.category !== undefined) {
    changes.category = changes.category.trim();
  }
  if (changes.brand !== undefined) {
    changes.brand = changes.brand.trim();
  }
  if (changes.subtitle !== undefined) {
    changes.subtitle = changes.subtitle.trim();
  }

  const product = await Product.findByIdAndUpdate(
    productId,
    { $set: changes },
    { returnDocument: "after", runValidators: true }
  );
  if (!product) {
    throw createNotFoundError();
  }

  const variants = await Variant.find({ productId: product._id });
  response.json(formatProductDetail(product, variants));
});

// Delete a product. If it has ever been ordered, only "archive" (hide) it so order history stays correct.
router.delete("/products/:productId", requireAdmin, async (request, response) => {
  const product = await findProductOrFail(request.params.productId);

  const variants = await Variant.find({ productId: product._id });
  const variantIds = [];
  for (const variant of variants) {
    variantIds.push(variant._id);
  }

  let alreadyOrdered = false;
  if (variantIds.length > 0) {
    alreadyOrdered = await hasBeenOrdered(variantIds);
  }

  if (alreadyOrdered) {
    // Has been ordered: archive the product and all its variants, return 200.
    product.isArchived = true;
    await product.save();
    await Variant.updateMany({ productId: product._id }, { $set: { isArchived: true } });
    response.status(200).json(formatProductSummary(product));
    return;
  }

  // Never ordered: delete the product and its variants completely, return 204 (no content).
  await Variant.deleteMany({ productId: product._id });
  await Product.deleteOne({ _id: product._id });
  response.status(204).end();
});

/* ---------- Variants ---------- */

// List the variants of a product.
router.get("/products/:productId/variants", requireAdmin, async (request, response) => {
  const product = await findProductOrFail(request.params.productId);
  const variants = await Variant.find({ productId: product._id }).sort({ _id: 1 });

  const items = [];
  for (const variant of variants) {
    items.push(formatVariant(variant));
  }
  response.json(items);
});

// Add a variant to a product.
router.post("/products/:productId/variants", requireAdmin, async (request, response) => {
  const product = await findProductOrFail(request.params.productId);
  validators.validateVariantCreate(request.body);

  const sku = request.body.sku.trim();
  const skuAlreadyUsed = await Variant.exists({ sku: sku });
  if (skuAlreadyUsed) {
    throw createDuplicateSkuError(sku);
  }

  const newVariant = await Variant.create({
    productId: product._id,
    sku: sku,
    attributes: request.body.attributes,
    price: convertNumberToDecimal(request.body.price.amount),
    stock: request.body.stock,
  });
  response.status(201).json(formatVariant(newVariant));
});

// Update a variant (sku, attributes, price, archive flag). Stock is not changed here.
router.patch("/products/:productId/variants/:variantId", requireAdmin, async (request, response) => {
  const currentVariant = await findVariantOrFail(request.params.productId, request.params.variantId);
  validators.validateVariantUpdate(request.body);

  const changes = { ...request.body };

  if (changes.sku !== undefined) {
    changes.sku = changes.sku.trim();
    if (changes.sku !== currentVariant.sku) {
      const skuAlreadyUsed = await Variant.exists({ sku: changes.sku });
      if (skuAlreadyUsed) {
        throw createDuplicateSkuError(changes.sku);
      }
    }
  }
  if (changes.price !== undefined) {
    changes.price = convertNumberToDecimal(changes.price.amount);
  }

  const updatedVariant = await Variant.findByIdAndUpdate(
    currentVariant._id,
    { $set: changes },
    { returnDocument: "after" }
  );
  response.json(formatVariant(updatedVariant));
});

// Delete a variant. If it has been ordered, only archive it (200); otherwise delete it completely (204).
router.delete("/products/:productId/variants/:variantId", requireAdmin, async (request, response) => {
  const variant = await findVariantOrFail(request.params.productId, request.params.variantId);

  const alreadyOrdered = await hasBeenOrdered([variant._id]);
  if (alreadyOrdered) {
    variant.isArchived = true;
    await variant.save();
    response.status(200).json(formatVariant(variant));
    return;
  }

  await Variant.deleteOne({ _id: variant._id });
  response.status(204).end();
});

// Update stock. Send ONE of two forms:
//   { "stock": 40 }        -> set stock to exactly 40
//   { "adjustment": -5 }   -> subtract 5 (or add if the number is positive)
router.patch("/products/:productId/variants/:variantId/stock", requireAdmin, async (request, response) => {
  const productId = request.params.productId;
  const variantId = request.params.variantId;
  checkId(productId, "productId");
  checkId(variantId, "variantId");
  validators.validateStockUpdate(request.body);

  const variantFilter = { _id: variantId, productId: productId };
  let updatedVariant = null;

  if (request.body.stock !== undefined) {
    // Form 1: set stock to a new number.
    updatedVariant = await Variant.findOneAndUpdate(
      variantFilter,
      { $set: { stock: request.body.stock } },
      { returnDocument: "after" }
    );
  } else {
    // Form 2: add/subtract. When subtracting, only do it if the current stock is enough.
    // The "is it enough" check and the subtraction happen in ONE command, so even many people subtracting at the same time cannot make stock negative.
    const adjustment = request.body.adjustment;
    let filterWithStockCheck = variantFilter;
    if (adjustment < 0) {
      filterWithStockCheck = { _id: variantId, productId: productId, stock: { $gte: -adjustment } };
    }

    updatedVariant = await Variant.findOneAndUpdate(
      filterWithStockCheck,
      { $inc: { stock: adjustment } },
      { returnDocument: "after" }
    );

    // The update failed: is it because the variant does not exist, or because there is not enough stock?
    if (!updatedVariant) {
      const variantExists = await Variant.exists(variantFilter);
      if (variantExists) {
        throw new ApiError(409, "INSUFFICIENT_STOCK", "Stock cannot be negative.");
      }
    }
  }

  if (!updatedVariant) {
    throw createNotFoundError();
  }
  response.json(formatVariant(updatedVariant));
});

module.exports = router;
