// This file holds small helper functions shared by the Seller/Admin routes:
//   - ApiError: an error with an HTTP status code and its own error code (as defined in OpenAPI)
//   - checking that an id is valid
//   - converting money between MongoDB's format (Decimal128) and the API format ({ amount, currency })
//   - errorHandler: the last place that catches every error and sends JSON back to the client

const mongoose = require("mongoose");

// An error the server throws on purpose (for example: not found, invalid data, no permission).
class ApiError extends Error {
  constructor(statusCode, errorCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
  }
}

// Returns true if the text is a valid MongoDB id.
function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

// Throws a 400 error if the id is not valid. fieldName is used in the error message.
function checkId(id, fieldName) {
  if (!isValidId(id)) {
    throw new ApiError(400, "VALIDATION_FAILED", "Invalid request data.", [
      { field: fieldName, issue: "must be a valid id" },
    ]);
  }
}

// Creates a 400 "invalid data" error with a list of the fields that are wrong.
function createValidationError(details) {
  return new ApiError(400, "VALIDATION_FAILED", "Invalid request data.", details);
}

// MongoDB stores money as Decimal128. The API returns it as { amount: 19.99, currency: "USD" }.
function convertDecimalToMoney(decimalValue) {
  let amount = 0;
  if (decimalValue !== null && decimalValue !== undefined) {
    amount = parseFloat(decimalValue.toString());
  }
  return { amount: amount, currency: "USD" };
}

// The other direction: number (19.99) -> Decimal128 so it can be saved in MongoDB.
function convertNumberToDecimal(number) {
  const text = Number(number).toFixed(2);
  return mongoose.Types.Decimal128.fromString(text);
}

// Express calls this function when an error happens in any route.
// It must be registered AFTER all the routes.
// (It must have 4 parameters so Express recognizes it as an error handler, even though "next" is not used.)
// eslint-disable-next-line no-unused-vars
function errorHandler(error, request, response, next) {
  // Case 1: an error we threw on purpose.
  if (error instanceof ApiError) {
    const body = { code: error.errorCode, message: error.message };
    if (error.details) {
      body.details = error.details;
    }
    return response.status(error.statusCode).json(body);
  }

  if (error?.type === 'entity.too.large') {
    return response.status(413).json({ code: 'PHOTO_TOO_LARGE', message: 'Choose a smaller photo.' });
  }
  // Case 2: the client sent broken JSON.
  if (error && error.type === "entity.parse.failed") {
    return response.status(400).json({ code: "VALIDATION_FAILED", message: "Invalid JSON body." });
  }

  // Case 3: MongoDB reports a duplicate value in a unique field (here, the SKU).
  if (error && error.code === 11000) {
    return response.status(409).json({ code: "DUPLICATE_SKU", message: "SKU already exists." });
  }

  // Case 4: an unexpected error. Log it for developers, but do not leak details to the client.
  console.error(error);
  return response.status(500).json({ code: "INTERNAL_ERROR", message: "Unexpected server error." });
}

module.exports = {
  ApiError,
  isValidId,
  checkId,
  createValidationError,
  convertDecimalToMoney,
  convertNumberToDecimal,
  errorHandler,
};
