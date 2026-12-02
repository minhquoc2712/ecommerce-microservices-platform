'use strict';

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { Product } = require('./catalog/models/Product');
const { populateDemoData } = require('./migrations/seed');
const { ensureDemoCoupons } = require('./coupons');

let embeddedMongo = null;

async function ensureLocalCatalogSeeded() {
  const count = await Product.countDocuments({});
  const hasRemoteImages = await Product.exists({ 'images.0': /^https?:\/\//i });
  if (count < 70 || hasRemoteImages) {
    console.log('Syncing 70 gaming gear & laptop products (with local studio images) into MongoDB...');
    await populateDemoData({ reset: true });
  }
  await ensureDemoCoupons();
}

function isLocalhostUri(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(uri);
}

async function connectWithRetries(uri, maxAttempts = 5, timeoutMs = 5000) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await mongoose.connect(uri, { serverSelectionTimeoutMS: timeoutMs });
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        console.log(`Waiting for MongoDB (${attempt}/${maxAttempts})...`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }
  throw lastErr;
}

async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecommerce';
  const useEmbeddedFallback = process.env.NODE_ENV !== 'production' && isLocalhostUri(uri);

  try {
    const conn = useEmbeddedFallback
      ? await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 })
      : await connectWithRetries(uri, 6, 5000);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await ensureLocalCatalogSeeded();
    return;
  } catch (primaryErr) {
    if (!useEmbeddedFallback) {
      console.error(`MongoDB connection error (${uri}): ${primaryErr.message}`);
      process.exit(1);
    }

    // Fallback for local dev when Docker Desktop / local mongod is not running
    try {
      console.log(
        '[Dev Fallback] Local MongoDB on 127.0.0.1:27017 is offline. Starting embedded MongoDB (first run on a new machine may download MongoDB binary ~15-30s)...'
      );
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const dbPath = path.join(__dirname, '.mongo-local-data');
      fs.mkdirSync(dbPath, { recursive: true });

      try {
        embeddedMongo = await MongoMemoryServer.create({
          instance: { dbName: 'ecommerce', dbPath, storageEngine: 'wiredTiger' },
        });
      } catch {
        embeddedMongo = await MongoMemoryServer.create({
          instance: { dbName: 'ecommerce' },
        });
      }

      const fallbackUri = embeddedMongo.getUri('ecommerce');
      const conn = await mongoose.connect(fallbackUri);
      console.log(
        `[Dev Fallback] Embedded MongoDB ready (${conn.connection.host})`
      );
      await ensureLocalCatalogSeeded();
      return;
    } catch (fallbackErr) {
      console.error(`MongoDB primary error: ${primaryErr.message}`);
      console.error(`Embedded fallback error: ${fallbackErr.message}`);
      process.exit(1);
    }
  }
}

module.exports = connectDB;
