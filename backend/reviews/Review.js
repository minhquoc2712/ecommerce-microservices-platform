'use strict';
const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  orderId: { type: ObjectId, required: true },
  productId: { type: ObjectId, required: true },
  stars: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, maxlength: 1500, default: '' },
  photo: { type: Buffer, select: false },
  hasPhoto: { type: Boolean, default: false },
  reply: { type: String, maxlength: 1500, default: '' },
  hidden: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ orderId: 1, productId: 1 }, { unique: true });
schema.index({ productId: 1, _id: -1 });
module.exports = mongoose.model('Review', schema);

