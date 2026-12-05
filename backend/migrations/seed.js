'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { User, ROLES } = require('../auth/models/User');
const { Product } = require('../catalog/models/Product');
const { Variant } = require('../catalog/models/Variant');
const { Cart } = require('../cart/models/Cart');
const { Order, ORDER_STATUS } = require('../orders/models/Order');
const { PaymentTransaction, PAYMENT_STATUS } = require('../payment/models/PaymentTransaction');
const { CATALOG_SEED_DATA } = require('./catalogData');
const { ensureDemoCoupons } = require('../coupons');

const dec = (n) => mongoose.Types.Decimal128.fromString(Number(n).toFixed(2));

async function populateDemoData({ reset = false } = {}) {
  const migrations = mongoose.connection.collection('shop_migrations');
  async function updateDemoCatalog() {
    const key = 'owned-media-coupons-reviews-v2';
    if (!reset && await migrations.findOne({ _id: key })) return;
    await ensureDemoCoupons();
    for (const [name, path] of [['Lamzu Maya X 8K', 'lamzu/maya-x'], ['Razer DeathAdder V4 Pro', 'razer/deathadder-v4-pro']]) {
      await Product.updateOne({ name, externalReviews: { $exists: false } }, { $set: { externalReviews: [
        { title: 'RTINGS · ' + name, url: 'https://www.rtings.com/mouse/reviews/' + path },
      ] } });
    }
    await Product.updateMany({ name: /^ASUS (Zenbook|TUF)/, brand: 'ASUS ROG' }, { $set: { brand: 'ASUS' } });
    await migrations.updateOne({ _id: key }, { $set: { appliedAt: new Date() } }, { upsert: true });
  }
  const collections = [require('../reviews/Review'), PaymentTransaction, Order, Cart, Variant, Product, User];
  if (reset) {
    await Promise.all(collections.map((model) => model.deleteMany({})));
  } else {
    const existing = await Promise.all(collections.map((model) => model.exists({})));
    if (existing.some(Boolean)) { await updateDemoCatalog(); return; }
  }

  const passwordHash = await bcrypt.hash('Password123!', 12);

  // 1. Seed Users (Admin + Demo Customers)
  const [, customerUser, alexUser] = await User.create([
    {
      email: 'admin@shop.com',
      passwordHash,
      role: ROLES.SELLER_ADMIN,
    },
    {
      email: 'customer@shop.com',
      passwordHash,
      role: ROLES.CUSTOMER,
    },
    {
      email: 'alex@ecomut.edu.vn',
      passwordHash,
      role: ROLES.CUSTOMER,
    },
  ]);
  console.log('Seeded accounts: admin@shop.com, customer@shop.com, alex@ecomut.edu.vn (Password123!)');

  // 2. Seed 70 Verified Gaming Gear, Ergonomic Chair & Laptop Products (7 categories × 10 items)
  const variantLookup = new Map();
  const categoryCounts = {};

  for (const entry of CATALOG_SEED_DATA) {
    const product = await Product.create({
      name: entry.name,
      brand: entry.brand,
      subtitle: entry.subtitle,
      description: entry.description,
      category: entry.category,
      specs: entry.specs || {},

      featured: Boolean(entry.featured),
      images: entry.images,
      isArchived: false,
    });

    categoryCounts[entry.category] = (categoryCounts[entry.category] || 0) + 1;

    const variantsPayload = entry.variants.map((v, idx) => {
      const attributes = {};
      if (v.color) attributes.color = String(v.color).trim();
      if (v.size) attributes.size = String(v.size).trim();
      if (v.edition) attributes.edition = String(v.edition).trim();
      if (v.ram) attributes.config = String(v.ram).trim();

      const sku = `${entry.skuPrefix}-${String(idx + 1).padStart(2, '0')}`;
      return {
        productId: product._id,
        sku,
        attributes,
        price: dec(v.price),
        stock: v.stock,
        isArchived: false,
      };
    });

    const createdVariants = await Variant.insertMany(variantsPayload);
    for (const v of createdVariants) {
      variantLookup.set(v.sku, { variant: v, product });
    }
  }

  // Plus 1 archived legacy item so Seller/Admin Portal demonstrates the "Archived" filter & badge
  const archivedProduct = await Product.create({
    name: 'Wooting Two HE Full-Size (Discontinued Batch)',
    brand: 'Wooting',
    subtitle: '100% Full-Size Analog Hall Effect Keyboard · Legacy Edition',
    description: 'Archived legacy full-size batch retained for historical order integrity in Seller/Admin Portal.',
    category: 'Keyboards',
    specs: {
      connection: 'Wired USB-C',
      sensorOrSwitch: 'Lekker L60 V1',
      pollingRate: '1000 Hz',
      weightOrSize: '100% Full-Size',
      warranty: 'Discontinued',
    },

    featured: false,
    images: CATALOG_SEED_DATA[10].images.slice(0, 2),
    isArchived: true,
  });
  await Variant.create({
    productId: archivedProduct._id,
    sku: 'KB-WTG-2HE-ARC',
    attributes: { color: 'Classic Black', size: '100% ANSI' },
    price: dec(194.99),
    stock: 0,
    isArchived: true,
  });

  console.log(
    `Seeded ${CATALOG_SEED_DATA.length} active storefront products (+1 archived admin item) and ${variantLookup.size} active SKU variants:`,
    categoryCounts
  );

  // 3. Pre-populate Cart for customer@shop.com so live demo has ready items immediately
  const mayaEntry = variantLookup.get('GM-LMZ-MAYAX-01');
  const wootingEntry = variantLookup.get('KB-WTG-80HE-01');

  await Cart.create({
    userId: customerUser._id,
    totalAmount: dec(119.99 + 199.99),
    items: [
      { variantId: mayaEntry.variant._id, quantity: 1 },
      { variantId: wootingEntry.variant._id, quantity: 1 },
    ],
  });

  // 4. Seed Sample Orders & Payment Transactions (with product imageUrl snapshots!)
  const f1Entry = variantLookup.get('GM-ATK-F1V3-01');
  const zeroPadEntry = variantLookup.get('MP-ART-ZERO-01');
  const headsetEntry = variantLookup.get('HS-RZR-BSV3PCS-01');
  const skatesEntry = variantLookup.get('MA-ESP-ICEV2-01');
  const laptopEntry = variantLookup.get('LP-ASU-G14-01');
  const chairEntry = variantLookup.get('EC-SIH-C300V2-01');

  const order1 = await Order.create({
    userId: customerUser._id,
    status: ORDER_STATUS.PENDING,
    totalAmount: dec(89.99 + 69.99),
    paymentMethod: 'MOCK_GATEWAY',
    deliveryInfo: {
      name: 'Minh Quoc Ma Tran',
      phone: '+84 912 345 678',
      address: '268 Lý Thường Kiệt, Phường Diên Hồng, TP.HCM',
    },
    items: [
      {
        variantId: f1Entry.variant._id,
        sku: f1Entry.variant.sku,
        productName: f1Entry.product.name,
        imageUrl: f1Entry.product.images[0],
        attributes: f1Entry.variant.attributes,
        priceAtPurchase: dec(89.99),
        quantity: 1,
      },
      {
        variantId: zeroPadEntry.variant._id,
        sku: zeroPadEntry.variant.sku,
        productName: zeroPadEntry.product.name,
        imageUrl: zeroPadEntry.product.images[0],
        attributes: zeroPadEntry.variant.attributes,
        priceAtPurchase: dec(69.99),
        quantity: 1,
      },
    ],
    statusHistory: [
      {
        status: ORDER_STATUS.PENDING,
        at: new Date(Date.now() - 2 * 60 * 60 * 1000),
        actorRole: 'CUSTOMER',
        note: 'Order placed',
      },
    ],
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
  });

  const order2 = await Order.create({
    userId: customerUser._id,
    status: ORDER_STATUS.DELIVERED,
    totalAmount: dec(219.99 + 12.99),
    paymentMethod: 'MOCK_GATEWAY',
    deliveryInfo: {
      name: 'Minh Quoc Ma Tran',
      phone: '+84 912 345 678',
      address: '268 Lý Thường Kiệt, Phường Diên Hồng, TP.HCM',
    },
    items: [
      {
        variantId: headsetEntry.variant._id,
        sku: headsetEntry.variant.sku,
        productName: headsetEntry.product.name,
        imageUrl: headsetEntry.product.images[0],
        attributes: headsetEntry.variant.attributes,
        priceAtPurchase: dec(219.99),
        quantity: 1,
      },
      {
        variantId: skatesEntry.variant._id,
        sku: skatesEntry.variant.sku,
        productName: skatesEntry.product.name,
        imageUrl: skatesEntry.product.images[0],
        attributes: skatesEntry.variant.attributes,
        priceAtPurchase: dec(12.99),
        quantity: 1,
      },
    ],
    shipment: {
      carrier: 'GHN',
      trackingCode: 'GHN-884120',
      note: 'Fragile esports headset — double bubble wrap',
      shippedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      deliveredAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    statusHistory: [
      {
        status: ORDER_STATUS.PENDING,
        at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        actorRole: 'CUSTOMER',
        note: 'Order placed',
      },
      {
        status: ORDER_STATUS.SHIPPED,
        at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        actorRole: 'SELLER_ADMIN',
        note: 'Handed over to GHN (GHN-884120)',
      },
      {
        status: ORDER_STATUS.DELIVERED,
        at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        actorRole: 'SELLER_ADMIN',
        note: 'Order delivered',
      },
    ],
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
  });

  const order3 = await Order.create({
    userId: alexUser._id,
    status: ORDER_STATUS.SHIPPED,
    totalAmount: dec(1999.0 + 329.99),
    paymentMethod: 'COD',
    deliveryInfo: {
      name: 'Alex Nguyen',
      phone: '+84 987 654 321',
      address: 'KTX Khu A DHQG, Linh Trung, Thu Duc, Ho Chi Minh City',
    },
    items: [
      {
        variantId: laptopEntry.variant._id,
        sku: laptopEntry.variant.sku,
        productName: laptopEntry.product.name,
        imageUrl: laptopEntry.product.images[0],
        attributes: laptopEntry.variant.attributes,
        priceAtPurchase: dec(1999.0),
        quantity: 1,
      },
      {
        variantId: chairEntry.variant._id,
        sku: chairEntry.variant.sku,
        productName: chairEntry.product.name,
        imageUrl: chairEntry.product.images[0],
        attributes: chairEntry.variant.attributes,
        priceAtPurchase: dec(329.99),
        quantity: 1,
      },
    ],
    shipment: {
      carrier: 'Ahamove (2h)',
      trackingCode: 'AHA-240915',
      note: 'Bulky chair + laptop — call recipient 15 mins before arrival',
      shippedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
      deliveredAt: null,
    },
    statusHistory: [
      {
        status: ORDER_STATUS.PENDING,
        at: new Date(Date.now() - 24 * 60 * 60 * 1000),
        actorRole: 'CUSTOMER',
        note: 'Order placed (Cash on Delivery)',
      },
      {
        status: ORDER_STATUS.SHIPPED,
        at: new Date(Date.now() - 12 * 60 * 60 * 1000),
        actorRole: 'SELLER_ADMIN',
        note: 'Handed over to Ahamove (2h) (AHA-240915)',
      },
    ],
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
  });

  await PaymentTransaction.create([
    {
      orderId: order1._id,
      idempotencyKey: `checkout:${order1._id.toString()}`,
      amount: dec(159.98),
      status: PAYMENT_STATUS.SUCCESS,
      paymentMethod: 'MOCK_GATEWAY',
    },
    {
      orderId: order2._id,
      idempotencyKey: `checkout:${order2._id.toString()}`,
      amount: dec(232.98),
      status: PAYMENT_STATUS.SUCCESS,
      paymentMethod: 'MOCK_GATEWAY',
    },
  ]);

  await updateDemoCatalog();
  console.log(`Seeded 3 sample orders (${order1._id}, ${order2._id}, ${order3._id}) and 2 payment records`);
}

async function seedData() {
  const fs = require('fs');
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecommerce';
  let embeddedMongo = null;

  try {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
      console.log(`Connected to MongoDB. Cleaning and seeding ecomut Pro Gear catalog...`);
    } catch (connErr) {
      if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(uri) || process.env.NODE_ENV === 'production') throw connErr;
      console.log(
        '[Seed Fallback] Local MongoDB is offline. Seeding the persistent embedded database.'
      );
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const dbPath = path.join(__dirname, '../.mongo-local-data');
      fs.mkdirSync(dbPath, { recursive: true });
      embeddedMongo = await MongoMemoryServer.create({
        instance: { dbName: 'ecommerce', dbPath, storageEngine: 'wiredTiger' },
      });
      await mongoose.connect(embeddedMongo.getUri('ecommerce'));
    }

    await populateDemoData({ reset: true });
    console.log('Seeded demo coupons: WELCOME10, SAVE20');
    console.log('Seed data completed successfully!');
    await mongoose.disconnect();
    if (embeddedMongo) {
      await embeddedMongo.stop();
    }
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    if (embeddedMongo) {
      await embeddedMongo.stop().catch(() => {});
    }
    process.exit(1);
  }
}

if (require.main === module) {
  seedData();
}

module.exports = { populateDemoData };
