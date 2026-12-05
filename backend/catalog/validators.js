// Functions that check the data sent by the client. If the data is wrong, they throw a 400 error
// with a list of the wrong fields (details) so the client knows what to fix.

const { createValidationError } = require("../common/http");

/* ---------- Small check functions ---------- */

function isText(value) {
  return typeof value === "string";
}

// A normal object (not null and not an array).
function isPlainObject(value) {
  if (value === null) return false;
  if (typeof value !== "object") return false;
  if (Array.isArray(value)) return false;
  return true;
}

function isValidUrl(text) {
  if (/^\/(?:cdn|images|api\/v1\/cdn)\/[a-zA-Z0-9._/-]+$/.test(text) && !text.includes('..')) return true;
  try {
    if (!['https:', 'http:'].includes(new URL(text).protocol)) return false;
    return true;
  } catch (error) {
    return false;
  }
}

// Check the list of image links. If it is wrong, add an error entry to "details".
function checkExternalReviews(rows, details) {
  if (!Array.isArray(rows) || rows.length > 8 || rows.some(row => {
    if (!row || typeof row.title !== 'string' || !row.title.trim() || row.title.length > 160 ||
        typeof row.url !== 'string' || row.url.length > 2048) return true;
    try { return new URL(row.url).protocol !== 'https:'; } catch { return true; }
  })) details.push({ field: 'externalReviews', issue: 'Use up to 8 titles and HTTPS links.' });
}
function checkImages(images, details) {
  if (!Array.isArray(images)) {
    details.push({ field: "images", issue: "must be an array of valid URLs" });
    return;
  }
  for (const imageUrl of images) {
    if (!isText(imageUrl) || !isValidUrl(imageUrl)) {
      details.push({ field: "images", issue: "must be an array of valid URLs" });
      return;
    }
  }
}

// Check the price: amount must be greater than 0 and currency must be "USD".
function checkPrice(price, details, fieldName) {
  if (!isPlainObject(price) || typeof price.amount !== "number" || price.amount <= 0) {
    details.push({ field: fieldName + ".amount", issue: "must be greater than 0" });
  }
  if (!isPlainObject(price) || price.currency !== "USD") {
    details.push({ field: fieldName + ".currency", issue: "must be USD" });
  }
}

// Check the fields of a new variant. "prefix" is used when the variant is inside a list
// (for example "variants[0].") so the error message shows which variant is wrong.
function checkNewVariantFields(variant, details, prefix) {
  if (!isText(variant.sku) || variant.sku.trim() === "") {
    details.push({ field: prefix + "sku", issue: "is required" });
  }
  if (!isPlainObject(variant.attributes)) {
    details.push({ field: prefix + "attributes", issue: "must be an object" });
  }
  checkPrice(variant.price, details, prefix + "price");
  if (!Number.isInteger(variant.stock) || variant.stock < 0) {
    details.push({ field: prefix + "stock", issue: "must be an integer >= 0" });
  }
}

/* ---------- Checks for each API ---------- */

// POST /products
function validateProductCreate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: "body", issue: "must be an object" }]);
  }

  const details = [];

  if (!isText(body.name) || body.name.trim() === "" || body.name.length > 200) {
    details.push({ field: "name", issue: "is required (max 200 characters)" });
  }
  if (!isText(body.category) || body.category.trim() === "") {
    details.push({ field: "category", issue: "is required" });
  }
  if (body.brand !== undefined && !isText(body.brand)) {
    details.push({ field: "brand", issue: "must be a string" });
  }
  if (body.subtitle !== undefined && !isText(body.subtitle)) {
    details.push({ field: "subtitle", issue: "must be a string" });
  }
  if (body.description !== undefined && !isText(body.description)) {
    details.push({ field: "description", issue: "must be a string" });
  }
  if (body.specs !== undefined && !isPlainObject(body.specs)) {
    details.push({ field: "specs", issue: "must be an object" });
  }
  if (body.rating !== undefined && (typeof body.rating !== "number" || body.rating < 0 || body.rating > 5)) {
    details.push({ field: "rating", issue: "must be a number between 0 and 5" });
  }
  if (body.featured !== undefined && typeof body.featured !== "boolean") {
    details.push({ field: "featured", issue: "must be a boolean" });
  }
  if (body.externalReviews !== undefined) checkExternalReviews(body.externalReviews, details);
  if (body.images !== undefined) {
    checkImages(body.images, details);
  }

  if (body.variants !== undefined) {
    if (!Array.isArray(body.variants)) {
      details.push({ field: "variants", issue: "must be an array" });
    } else {
      for (let index = 0; index < body.variants.length; index++) {
        let variant = body.variants[index];
        if (!isPlainObject(variant)) {
          variant = {};
        }
        checkNewVariantFields(variant, details, "variants[" + index + "].");
      }
    }
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }
}

// PATCH /products/:productId  (only descriptive fields and isArchived may be changed)
function validateProductUpdate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: "body", issue: "must be an object" }]);
  }

  const details = [];
  const allowedFields = [
    "name",
    "brand",
    "subtitle",
    "description",
    "category",
    "specs",
    "rating",
    "featured",
    "images",
    "externalReviews",
    "isArchived",
  ];
  const sentFields = Object.keys(body);

  if (sentFields.length === 0) {
    details.push({ field: "body", issue: "must contain at least one field" });
  }
  for (const fieldName of sentFields) {
    if (!allowedFields.includes(fieldName)) {
      details.push({
        field: fieldName,
        issue: "cannot be changed here (price and stock use the variant endpoints)",
      });
    }
  }

  if ("name" in body) {
    if (!isText(body.name) || body.name.trim() === "" || body.name.length > 200) {
      details.push({ field: "name", issue: "must be 1-200 characters" });
    }
  }
  if ("category" in body) {
    if (!isText(body.category) || body.category.trim() === "") {
      details.push({ field: "category", issue: "must not be empty" });
    }
  }
  if ("brand" in body && !isText(body.brand)) {
    details.push({ field: "brand", issue: "must be a string" });
  }
  if ("subtitle" in body && !isText(body.subtitle)) {
    details.push({ field: "subtitle", issue: "must be a string" });
  }
  if ("description" in body && !isText(body.description)) {
    details.push({ field: "description", issue: "must be a string" });
  }
  if ("specs" in body && !isPlainObject(body.specs)) {
    details.push({ field: "specs", issue: "must be an object" });
  }
  if ("rating" in body && (typeof body.rating !== "number" || body.rating < 0 || body.rating > 5)) {
    details.push({ field: "rating", issue: "must be a number between 0 and 5" });
  }
  if ("featured" in body && typeof body.featured !== "boolean") {
    details.push({ field: "featured", issue: "must be a boolean" });
  }
  if (body.externalReviews !== undefined) checkExternalReviews(body.externalReviews, details);
  if ("images" in body) {
    checkImages(body.images, details);
  }
  if ("isArchived" in body && typeof body.isArchived !== "boolean") {
    details.push({ field: "isArchived", issue: "must be a boolean" });
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }
}

// POST /products/:productId/variants
function validateVariantCreate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: "body", issue: "must be an object" }]);
  }
  const details = [];
  checkNewVariantFields(body, details, "");
  if (details.length > 0) {
    throw createValidationError(details);
  }
}

// PATCH /products/:productId/variants/:variantId  (stock cannot be changed here)
function validateVariantUpdate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: "body", issue: "must be an object" }]);
  }

  const details = [];
  const allowedFields = ["sku", "attributes", "price", "isArchived"];
  const sentFields = Object.keys(body);

  if (sentFields.length === 0) {
    details.push({ field: "body", issue: "must contain at least one field" });
  }
  for (const fieldName of sentFields) {
    if (!allowedFields.includes(fieldName)) {
      let issue = "is not allowed";
      if (fieldName === "stock") {
        issue = "use PATCH .../stock to change stock";
      }
      details.push({ field: fieldName, issue: issue });
    }
  }

  if ("sku" in body) {
    if (!isText(body.sku) || body.sku.trim() === "") {
      details.push({ field: "sku", issue: "must not be empty" });
    }
  }
  if ("attributes" in body && !isPlainObject(body.attributes)) {
    details.push({ field: "attributes", issue: "must be an object" });
  }
  if ("price" in body) {
    checkPrice(body.price, details, "price");
  }
  if ("isArchived" in body && typeof body.isArchived !== "boolean") {
    details.push({ field: "isArchived", issue: "must be a boolean" });
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }
}

// PATCH .../stock  (send exactly ONE of: "stock" or "adjustment")
function validateStockUpdate(body) {
  if (!isPlainObject(body)) {
    throw createValidationError([{ field: "body", issue: "must be an object" }]);
  }

  const hasStock = "stock" in body;
  const hasAdjustment = "adjustment" in body;

  if (hasStock === hasAdjustment) {
    throw createValidationError([
      { field: "body", issue: "provide exactly one of stock or adjustment" },
    ]);
  }
  if (hasStock) {
    if (!Number.isInteger(body.stock) || body.stock < 0) {
      throw createValidationError([{ field: "stock", issue: "must be an integer >= 0" }]);
    }
  }
  if (hasAdjustment) {
    if (!Number.isInteger(body.adjustment) || body.adjustment === 0) {
      throw createValidationError([{ field: "adjustment", issue: "must be a non-zero integer" }]);
    }
  }
}

// Read page and limit from the URL (?page=2&limit=10). Defaults: page=1, limit=20.
function readPaging(query) {
  let page = 1;
  if (query.page !== undefined) {
    page = Number(query.page);
  }
  let limit = 20;
  if (query.limit !== undefined) {
    limit = Number(query.limit);
  }

  const details = [];
  if (!Number.isInteger(page) || page < 1) {
    details.push({ field: "page", issue: "must be an integer >= 1" });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    details.push({ field: "limit", issue: "must be an integer between 1 and 100" });
  }
  if (details.length > 0) {
    throw createValidationError(details);
  }

  return { page: page, limit: limit };
}

module.exports = {
  validateProductCreate,
  validateProductUpdate,
  validateVariantCreate,
  validateVariantUpdate,
  validateStockUpdate,
  readPaging,
};
