'use strict';

const mongoose = require('mongoose');

/** @enum {string} */
const ROLES = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  SELLER_ADMIN: 'SELLER_ADMIN',
});

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.CUSTOMER,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false, versionKey: false }
);

// Unique index on email field
userSchema.index({ email: 1 }, { unique: true });

const User = mongoose.model('User', userSchema, 'users');

module.exports = { User, ROLES };
