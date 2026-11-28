// APIs for Seller/Admin to process orders.
// Based on docs/task3/openapi-admin.yaml. Mounted under the /api/v1 path.

const express = require("express");
// Models are owned by the team and live in their own files; we reuse them instead of redefining them.
const { Order } = require("../orders/models/Order");
const { PaymentTransaction } = require("../payment/models/PaymentTransaction");
const { Variant } = require("../catalog/models/Variant");
const requireAdmin = require("../common/requireAdmin");
const {
  ApiError,
  checkId,
  convertDecimalToMoney,
  createValidationError,
} = require("../common/http");
const { readPaging } = require("../catalog/validators");

const router = express.Router();

const ALL_ORDER_STATUSES = ["PENDING", "SHIPPED", "DELIVERED", "CANCELLED"];

/* ---------- Helper functions ---------- */

function createNotFoundError() {
  return new ApiError(404, "NOT_FOUND", "Resource not found.");
}

// Round to 2 decimal places (for example 59.970000001 -> 59.97).
function roundToTwoDecimals(number) {
  return Number(number.toFixed(2));
}

// Work out the payment status for many orders at once.
// Rules:
//   - An order with at least one SUCCESS transaction -> SUCCESS
//   - Otherwise use the status of the latest transaction (PENDING or FAILED)
//   - An order with no transactions yet              -> PENDING
// The result is a Map: order id -> payment status.
async function findPaymentStatuses(orderIds) {
  const paymentStatusByOrderId = new Map();
  if (orderIds.length === 0) {
    return paymentStatusByOrderId;
  }

  // Sort newest transactions first, so the first transaction we see for each order is its latest one.
  const transactions = await PaymentTransaction.find({ orderId: { $in: orderIds } }).sort({
    createdAt: -1,
  });

  for (const transaction of transactions) {
    const orderId = String(transaction.orderId);

    if (transaction.status === "SUCCESS") {
      paymentStatusByOrderId.set(orderId, "SUCCESS");
    } else if (!paymentStatusByOrderId.has(orderId)) {
      paymentStatusByOrderId.set(orderId, transaction.status);
    }
  }
  return paymentStatusByOrderId;
}

// Get the payment status of one order from the Map above (PENDING if there is none).
function getPaymentStatus(paymentStatusByOrderId, order) {
  const status = paymentStatusByOrderId.get(String(order._id));
  if (status === undefined) {
    return "PENDING";
  }
  return status;
}

// Compact JSON of an order (used for the list).
function formatOrderSummary(order, paymentStatus) {
  return {
    id: String(order._id),
    userId: String(order.userId),
    status: order.status,
    paymentMethod: order.paymentMethod || "MOCK_GATEWAY",
    paymentStatus: paymentStatus,
    totalAmount: convertDecimalToMoney(order.totalAmount),
    createdAt: order.createdAt,
  };
}

function formatShipment(shipment) {
  if (!shipment) {
    return null;
  }
  const hasInfo = Boolean(
    shipment.carrier || shipment.trackingCode || shipment.note || shipment.shippedAt || shipment.deliveredAt
  );
  if (!hasInfo) {
    return null;
  }
  return {
    carrier: shipment.carrier || null,
    trackingCode: shipment.trackingCode || null,
    note: shipment.note || null,
    shippedAt: shipment.shippedAt || null,
    deliveredAt: shipment.deliveredAt || null,
  };
}

function formatStatusHistory(order) {
  const createdAt = order.createdAt || new Date();
  const updatedAt = order.updatedAt || createdAt;
  const raw = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  const entries = raw.map((entry) => ({
    status: entry.status,
    at: entry.at || createdAt,
    actorRole: entry.actorRole || "SYSTEM",
    note: entry.note || null,
  }));

  if (entries.length === 0) {
    entries.push({
      status: "PENDING",
      at: createdAt,
      actorRole: "CUSTOMER",
      note: order.paymentMethod === "COD" ? "Order placed (Cash on Delivery)" : "Order placed",
    });
    if (order.status && order.status !== "PENDING") {
      entries.push({
        status: order.status,
        at: updatedAt,
        actorRole: order.status === "CANCELLED" ? "CUSTOMER" : "SELLER_ADMIN",
        note: order.status === "CANCELLED" ? order.cancelReason || "Order cancelled" : null,
      });
    }
  } else if (entries[0].status !== "PENDING") {
    entries.unshift({
      status: "PENDING",
      at: createdAt,
      actorRole: "CUSTOMER",
      note: order.paymentMethod === "COD" ? "Order placed (Cash on Delivery)" : "Order placed",
    });
  }

  return entries;
}

// Full JSON of an order (used for the detail page): adds the delivery address, shipment, timeline and items.
function formatOrderDetail(order, paymentStatus) {
  const result = formatOrderSummary(order, paymentStatus);

  if (order.deliveryInfo) {
    result.deliveryInfo = {
      name: order.deliveryInfo.name,
      phone: order.deliveryInfo.phone,
      address: order.deliveryInfo.address,
    };
  }

  result.items = [];
  for (const item of order.items) {
    const unitPrice = convertDecimalToMoney(item.priceAtPurchase);
    const lineTotalAmount = roundToTwoDecimals(unitPrice.amount * item.quantity);

    result.items.push({
      variantId: String(item.variantId),
      productName: item.productName,
      sku: item.sku,
      attributes: item.attributes || {},
      quantity: item.quantity,
      unitPrice: unitPrice,
      lineTotal: { amount: lineTotalAmount, currency: "USD" },
    });
  }

  result.cancelReason = order.cancelReason || null;
  result.shipment = formatShipment(order.shipment);
  result.statusHistory = formatStatusHistory(order);
  result.updatedAt = order.updatedAt;
  return result;
}

// Find an order by id together with its payment status. If it is not found, throw a 404 error.
async function findOrderOrFail(orderId) {
  checkId(orderId, "orderId");
  const order = await Order.findById(orderId);
  if (!order) {
    throw createNotFoundError();
  }
  const paymentStatusByOrderId = await findPaymentStatuses([order._id]);
  const paymentStatus = getPaymentStatus(paymentStatusByOrderId, order);
  return { order: order, paymentStatus: paymentStatus };
}

/* ---------- Order list and detail ---------- */

// Order list. Filters: ?status=PENDING&startDate=2026-10-01&endDate=2026-10-31&page=1&limit=20
router.get("/admin/orders", requireAdmin, async (request, response) => {
  const paging = readPaging(request.query);
  const filter = {};
  const details = [];

  // Filter by status.
  if (request.query.status !== undefined) {
    if (ALL_ORDER_STATUSES.includes(request.query.status)) {
      filter.status = request.query.status;
    } else {
      details.push({ field: "status", issue: "must be one of " + ALL_ORDER_STATUSES.join(", ") });
    }
  }

  // Filter by creation date. Dates must look like YYYY-MM-DD.
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const startDate = request.query.startDate;
  const endDate = request.query.endDate;

  if (startDate !== undefined) {
    if (datePattern.test(startDate) && !Number.isNaN(Date.parse(startDate))) {
      filter.createdAt = { $gte: new Date(startDate + "T00:00:00.000Z") };
    } else {
      details.push({ field: "startDate", issue: "must be a date (YYYY-MM-DD)" });
    }
  }
  if (endDate !== undefined) {
    if (datePattern.test(endDate) && !Number.isNaN(Date.parse(endDate))) {
      // Include the whole endDate day (up to 23:59:59).
      const endOfDay = new Date(endDate + "T23:59:59.999Z");
      if (filter.createdAt) {
        filter.createdAt.$lte = endOfDay;
      } else {
        filter.createdAt = { $lte: endOfDay };
      }
    } else {
      details.push({ field: "endDate", issue: "must be a date (YYYY-MM-DD)" });
    }
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }

  const numberToSkip = (paging.page - 1) * paging.limit;
  const orders = await Order.find(filter)
    .sort({ createdAt: -1, _id: -1 }) // newest orders first
    .skip(numberToSkip)
    .limit(paging.limit);
  const total = await Order.countDocuments(filter);

  const orderIds = [];
  for (const order of orders) {
    orderIds.push(order._id);
  }
  const paymentStatusByOrderId = await findPaymentStatuses(orderIds);

  const items = [];
  for (const order of orders) {
    const paymentStatus = getPaymentStatus(paymentStatusByOrderId, order);
    items.push(formatOrderSummary(order, paymentStatus));
  }
  response.json({ items: items, page: paging.page, limit: paging.limit, total: total });
});

// Order detail.
router.get("/admin/orders/:orderId", requireAdmin, async (request, response) => {
  const found = await findOrderOrFail(request.params.orderId);
  response.json(formatOrderDetail(found.order, found.paymentStatus));
});

/* ---------- Changing order status ---------- */

// Change the order status:
//   PENDING -> SHIPPED   (allowed when payment succeeded OR paymentMethod is COD; accepts optional carrier/trackingCode/note)
//   SHIPPED -> DELIVERED (auto-records COD payment collection as SUCCESS)
router.patch("/admin/orders/:orderId/status", requireAdmin, async (request, response) => {
  const orderId = request.params.orderId;
  checkId(orderId, "orderId");

  const body = request.body || {};
  const newStatus = body.status;
  const details = [];

  if (newStatus !== "SHIPPED" && newStatus !== "DELIVERED") {
    details.push({
      field: "status",
      issue: "must be SHIPPED or DELIVERED (use /cancel to cancel)",
    });
  }

  let carrier = null;
  if (body.carrier !== undefined && body.carrier !== null) {
    if (typeof body.carrier !== "string" || body.carrier.trim().length > 100) {
      details.push({ field: "carrier", issue: "must be a string up to 100 characters" });
    } else {
      carrier = body.carrier.trim() || null;
    }
  }

  let trackingCode = null;
  if (body.trackingCode !== undefined && body.trackingCode !== null) {
    if (typeof body.trackingCode !== "string" || body.trackingCode.trim().length > 100) {
      details.push({ field: "trackingCode", issue: "must be a string up to 100 characters" });
    } else {
      trackingCode = body.trackingCode.trim() || null;
    }
  }

  let note = null;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== "string" || body.note.trim().length > 255) {
      details.push({ field: "note", issue: "must be a string up to 255 characters" });
    } else {
      note = body.note.trim() || null;
    }
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }

  const found = await findOrderOrFail(orderId);
  const order = found.order;

  // The current status must be the "previous status" of the new status.
  let requiredCurrentStatus = "PENDING";
  if (newStatus === "DELIVERED") {
    requiredCurrentStatus = "SHIPPED";
  }
  if (order.status !== requiredCurrentStatus) {
    throw new ApiError(
      409,
      "INVALID_STATUS_TRANSITION",
      "Cannot change order from " + order.status + " to " + newStatus + "."
    );
  }

  // Online orders require confirmed payment before dispatch; COD orders are paid upon delivery.
  if (newStatus === "SHIPPED" && order.paymentMethod !== "COD" && found.paymentStatus !== "SUCCESS") {
    throw new ApiError(
      409,
      "PAYMENT_NOT_CONFIRMED",
      "Order cannot be shipped before payment succeeds."
    );
  }

  const now = new Date();
  const setFields = { status: newStatus, updatedAt: now };
  let historyNote = note;

  if (newStatus === "SHIPPED") {
    setFields.shipment = {
      carrier: carrier,
      trackingCode: trackingCode,
      note: note,
      shippedAt: now,
      deliveredAt: null,
    };
    if (!historyNote) {
      if (carrier && trackingCode) {
        historyNote = "Handed over to " + carrier + " (" + trackingCode + ")";
      } else if (carrier) {
        historyNote = "Handed over to " + carrier;
      } else {
        historyNote = "Order shipped";
      }
    }
  } else if (newStatus === "DELIVERED") {
    if (order.shipment) {
      setFields["shipment.deliveredAt"] = now;
    } else {
      setFields.shipment = {
        carrier: null,
        trackingCode: null,
        note: null,
        shippedAt: null,
        deliveredAt: now,
      };
    }
    if (!historyNote) {
      historyNote =
        order.paymentMethod === "COD"
          ? "Delivered and COD payment collected"
          : "Order delivered";
    }
  }

  // CONDITIONAL update: only change it if the order is still in the old status.
  // This way, if two admins click at the same time, only one succeeds.
  const updatedOrder = await Order.findOneAndUpdate(
    { _id: orderId, status: requiredCurrentStatus },
    {
      $set: setFields,
      $push: {
        statusHistory: {
          status: newStatus,
          at: now,
          actorRole: "SELLER_ADMIN",
          note: historyNote,
        },
      },
    },
    { returnDocument: "after" }
  );
  if (!updatedOrder) {
    const latestOrder = await Order.findById(orderId);
    throw new ApiError(
      409,
      "INVALID_STATUS_TRANSITION",
      "Cannot change order from " + latestOrder.status + " to " + newStatus + "."
    );
  }

  let effectivePaymentStatus = found.paymentStatus;
  if (newStatus === "DELIVERED" && updatedOrder.paymentMethod === "COD" && effectivePaymentStatus !== "SUCCESS") {
    await PaymentTransaction.findOneAndUpdate(
      { idempotencyKey: "cod-delivered:" + String(updatedOrder._id) },
      {
        $setOnInsert: {
          orderId: updatedOrder._id,
          idempotencyKey: "cod-delivered:" + String(updatedOrder._id),
          amount: updatedOrder.totalAmount,
          status: "SUCCESS",
          paymentMethod: "COD",
          createdAt: now,
        },
      },
      { upsert: true }
    );
    effectivePaymentStatus = "SUCCESS";
  }

  response.json(formatOrderDetail(updatedOrder, effectivePaymentStatus));
});

/* ---------- Cancel order ---------- */

// Cancel a PENDING order and put the stock of each item back.
// Optionally send a reason: { "reason": "Customer changed their mind" }
//
// How we avoid putting stock back twice when several people click at the same time:
//   Step 1: change PENDING -> CANCELLED with a conditional command (only one request wins).
//   Step 2: only the winner adds the stock back.
// A standalone MongoDB (no replica set) cannot use transactions, so if step 2
// fails we put the order back to PENDING so the data does not become inconsistent.
router.post("/admin/orders/:orderId/cancel", requireAdmin, async (request, response) => {
  const orderId = request.params.orderId;
  checkId(orderId, "orderId");

  let reason = undefined;
  if (request.body) {
    reason = request.body.reason;
  }
  if (reason !== undefined) {
    if (typeof reason !== "string" || reason.length > 255) {
      throw createValidationError([
        { field: "reason", issue: "must be a string up to 255 characters" },
      ]);
    }
  }

  const existingOrder = await Order.findById(orderId);
  if (!existingOrder) {
    throw createNotFoundError();
  }

  // Step 1: change the status (only succeeds if the order is still PENDING).
  let reasonToSave = null;
  if (reason) {
    reasonToSave = reason;
  }
  const now = new Date();
  const historyEntry = {
    status: "CANCELLED",
    at: now,
    actorRole: "SELLER_ADMIN",
    note: reasonToSave || "Cancelled by Seller/Admin",
  };
  const cancelledOrder = await Order.findOneAndUpdate(
    { _id: orderId, status: "PENDING" },
    {
      $set: { status: "CANCELLED", cancelReason: reasonToSave, updatedAt: now },
      $push: { statusHistory: historyEntry },
    },
    { returnDocument: "after" }
  );
  if (!cancelledOrder) {
    throw new ApiError(409, "ORDER_NOT_CANCELLABLE", "Only PENDING orders can be cancelled.");
  }

  // Step 2: add the stock back for each item in the order.
  const stockUpdates = [];
  for (const item of cancelledOrder.items) {
    stockUpdates.push({
      updateOne: {
        filter: { _id: item.variantId },
        update: { $inc: { stock: item.quantity } },
      },
    });
  }
  try {
    await Variant.bulkWrite(stockUpdates);
  } catch (error) {
    // Putting the stock back failed: return the order to PENDING, then report the error.
    await Order.updateOne(
      { _id: orderId },
      {
        $set: { status: "PENDING", cancelReason: null, updatedAt: new Date() },
        $pull: { statusHistory: { status: "CANCELLED", at: now } },
      }
    );
    throw error;
  }

  const paymentStatusByOrderId = await findPaymentStatuses([cancelledOrder._id]);
  const paymentStatus = getPaymentStatus(paymentStatusByOrderId, cancelledOrder);
  response.json(formatOrderDetail(cancelledOrder, paymentStatus));
});

module.exports = router;
