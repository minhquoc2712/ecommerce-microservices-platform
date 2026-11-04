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

const dec = (n) => mongoose.Types.Decimal128.fromString(Number(n).toFixed(2));

async function seedData() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecommerce';
  try {
    await mongoose.connect(uri);
    console.log(`Connected to MongoDB (${uri}). Cleaning and seeding ecomut demo data...`);

    await Promise.all([
      PaymentTransaction.deleteMany({}),
      Order.deleteMany({}),
      Cart.deleteMany({}),
      Variant.deleteMany({}),
      Product.deleteMany({}),
      User.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash('Password123!', 12);

    // 1. Seed Users (Admin + Demo Customers)
    const [adminUser, customerUser, alexUser] = await User.create([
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

    // 2. Seed Products & Variants matching Group 4 Storefront + Admin Mockups
    const catalogBlueprint = [
      {
        name: 'Slim Laptop 14-inch',
        category: 'Electronics',
        description:
          'Ultralight 14-inch aluminum laptop engineered for software engineering students and creators, featuring an anti-glare 2.8K display, all-day battery life, and fast NVMe storage.',
        images: [
          'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'LAP-14-16-512',
            attributes: { ram: '16GB', storage: '512GB SSD', color: 'Space Gray' },
            price: 899.0,
            stock: 8,
          },
          {
            sku: 'LAP-14-32-1TB',
            attributes: { ram: '32GB', storage: '1TB SSD', color: 'Silver' },
            price: 1099.0,
            stock: 5,
          },
        ],
      },
      {
        name: 'Smartphone Pro',
        category: 'Electronics',
        description:
          'Flagship 5G smartphone with a 120Hz OLED display, triple-lens computational camera system, titanium frame, and fast USB-C charging.',
        images: [
          'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'PHN-PRO-128',
            attributes: { storage: '128GB', color: 'Graphite' },
            price: 699.0,
            stock: 12,
          },
          {
            sku: 'PHN-PRO-256',
            attributes: { storage: '256GB', color: 'Sierra Blue' },
            price: 799.0,
            stock: 6,
          },
          {
            sku: 'PHN-PRO-512',
            attributes: { storage: '512GB', color: 'Natural Titanium' },
            price: 899.0,
            stock: 0, // Out-of-stock variant demo (UC3 alternative flow)
          },
        ],
      },
      {
        name: 'Wireless Headphones',
        category: 'Electronics',
        description:
          'Over-ear active noise-cancelling wireless headphones with plush memory-foam ear cushions, multipoint Bluetooth 5.3, and 38-hour battery life.',
        images: [
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'HDP-ANC-RG',
            attributes: { color: 'Rose Gold' },
            price: 129.0,
            stock: 15,
          },
          {
            sku: 'HDP-ANC-BLK',
            attributes: { color: 'Matte Black' },
            price: 129.0,
            stock: 9,
          },
        ],
      },
      {
        name: 'Smart Watch',
        category: 'Electronics',
        description:
          'Water-resistant fitness and productivity smartwatch with continuous heart-rate tracking, GPS workouts, sleep insights, and instant notifications.',
        images: [
          'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'WCH-44-BLK',
            attributes: { size: '44mm', band: 'Midnight Sport' },
            price: 249.0,
            stock: 0, // Out-of-stock product card badge demo (UC2 / Mockup Page 4)
          },
        ],
      },
      {
        name: 'Mirrorless Camera',
        category: 'Electronics',
        description:
          'Compact 24MP APS-C mirrorless camera kit with fast eye-autofocus, 4K60 video recording, and versatile 18-55mm optical zoom lens.',
        images: [
          'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'CAM-24MP-KIT',
            attributes: { kit: '18-55mm Lens', color: 'Black' },
            price: 1199.0,
            stock: 0, // Out-of-stock product demo (Mockup Page 6)
          },
        ],
      },
      {
        name: 'Mechanical Keyboard',
        category: 'Accessories',
        description:
          'Hot-swappable 75% wireless mechanical keyboard with gasket mount acoustics, PBT keycaps, and per-key RGB backlighting.',
        images: [
          'https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'KBD-75-TAC',
            attributes: { switch: 'Tactile Brown', layout: '75% ANSI' },
            price: 89.0,
            stock: 3, // Low-stock warning & quantity cap demo (UC4)
          },
        ],
      },
      {
        name: 'Basic T-shirt',
        category: 'Fashion',
        description:
          'Everyday heavyweight combed-cotton crewneck T-shirt with a relaxed campus fit and durable ribbed collar.',
        images: [
          'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'TSHIRT-S-WHT',
            attributes: { size: 'S', color: 'White' },
            price: 19.99,
            stock: 15,
          },
          {
            sku: 'TSHIRT-M-WHT',
            attributes: { size: 'M', color: 'White' },
            price: 19.99,
            stock: 15,
          },
          {
            sku: 'TSHIRT-L-BLK',
            attributes: { size: 'L', color: 'Black' },
            price: 21.99,
            stock: 12,
          },
        ],
      },
      {
        name: 'Insulated Bottle 500ml',
        category: 'Home',
        description:
          'Double-wall vacuum insulated stainless-steel bottle that keeps drinks ice-cold for 24 hours or piping hot for 12 hours.',
        images: [
          'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: false,
        variants: [
          {
            sku: 'BTL-500-NVY',
            attributes: { capacity: '500ml', color: 'Indigo Navy' },
            price: 23.0,
            stock: 10,
          },
        ],
      },
      {
        name: 'Wireless Mouse',
        category: 'Accessories',
        description:
          'Ergonomic dual-mode Bluetooth and 2.4GHz silent wireless mouse (archived catalog item shown in Admin view).',
        images: [
          'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=900&q=80',
        ],
        isArchived: true, // Matches Admin Mockup Page 13 Archived badge!
        variants: [
          {
            sku: 'MSE-WLS-BLK',
            attributes: { color: 'Matte Black' },
            price: 18.0,
            stock: 12,
            isArchived: true,
          },
        ],
      },
    ];

    const variantLookup = new Map();

    for (const entry of catalogBlueprint) {
      const product = await Product.create({
        name: entry.name,
        description: entry.description,
        category: entry.category,
        images: entry.images,
        isArchived: entry.isArchived,
      });

      const createdVariants = await Variant.insertMany(
        entry.variants.map((v) => ({
          productId: product._id,
          sku: v.sku,
          attributes: v.attributes,
          price: dec(v.price),
          stock: v.stock,
          isArchived: Boolean(v.isArchived),
        }))
      );

      for (const v of createdVariants) {
        variantLookup.set(v.sku, { variant: v, product });
      }
    }
    console.log(`Seeded ${catalogBlueprint.length} products and ${variantLookup.size} variants`);

    // 3. Pre-populate Cart for customer@shop.com so live demo has ready items immediately
    const headphoneVar = variantLookup.get('HDP-ANC-RG').variant;
    const keyboardVar = variantLookup.get('KBD-75-TAC').variant;

    await Cart.create({
      userId: customerUser._id,
      totalAmount: dec(129.0 + 89.0),
      items: [
        { variantId: headphoneVar._id, quantity: 1 },
        { variantId: keyboardVar._id, quantity: 1 },
      ],
    });

    // 4. Seed Sample Orders & Payment Transactions (for My Orders + Seller/Admin Order Management)
    const phoneVar = variantLookup.get('PHN-PRO-128').variant;
    const shirtVar = variantLookup.get('TSHIRT-M-WHT').variant;
    const bottleVar = variantLookup.get('BTL-500-NVY').variant;

    const order1 = await Order.create({
      userId: customerUser._id,
      status: ORDER_STATUS.PENDING,
      totalAmount: dec(722.0),
      paymentMethod: 'MOCK_GATEWAY',
      deliveryInfo: {
        name: 'Minh Quoc Ma Tran',
        phone: '+84 912 345 678',
        address: '268 Ly Thuong Kiet, Ward 14, District 10, Ho Chi Minh City',
      },
      items: [
        {
          variantId: phoneVar._id,
          sku: phoneVar.sku,
          productName: 'Smartphone Pro',
          attributes: phoneVar.attributes,
          priceAtPurchase: dec(699.0),
          quantity: 1,
        },
        {
          variantId: bottleVar._id,
          sku: bottleVar.sku,
          productName: 'Insulated Bottle 500ml',
          attributes: bottleVar.attributes,
          priceAtPurchase: dec(23.0),
          quantity: 1,
        },
      ],
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    });

    const order2 = await Order.create({
      userId: customerUser._id,
      status: ORDER_STATUS.DELIVERED,
      totalAmount: dec(148.99),
      paymentMethod: 'MOCK_GATEWAY',
      deliveryInfo: {
        name: 'Minh Quoc Ma Tran',
        phone: '+84 912 345 678',
        address: '268 Ly Thuong Kiet, Ward 14, District 10, Ho Chi Minh City',
      },
      items: [
        {
          variantId: headphoneVar._id,
          sku: headphoneVar.sku,
          productName: 'Wireless Headphones',
          attributes: headphoneVar.attributes,
          priceAtPurchase: dec(129.0),
          quantity: 1,
        },
        {
          variantId: shirtVar._id,
          sku: shirtVar.sku,
          productName: 'Basic T-shirt',
          attributes: shirtVar.attributes,
          priceAtPurchase: dec(19.99),
          quantity: 1,
        },
      ],
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    });

    const order3 = await Order.create({
      userId: alexUser._id,
      status: ORDER_STATUS.SHIPPED,
      totalAmount: dec(899.0),
      paymentMethod: 'COD',
      deliveryInfo: {
        name: 'Alex Nguyen',
        phone: '+84 987 654 321',
        address: 'KTX Khu A DHQG, Linh Trung, Thu Duc, Ho Chi Minh City',
      },
      items: [
        {
          variantId: variantLookup.get('LAP-14-16-512').variant._id,
          sku: 'LAP-14-16-512',
          productName: 'Slim Laptop 14-inch',
          attributes: { ram: '16GB', storage: '512GB SSD', color: 'Space Gray' },
          priceAtPurchase: dec(899.0),
          quantity: 1,
        },
      ],
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
    });

    await PaymentTransaction.create([
      {
        orderId: order1._id,
        idempotencyKey: `checkout:${order1._id.toString()}`,
        amount: dec(722.0),
        status: PAYMENT_STATUS.SUCCESS,
        paymentMethod: 'MOCK_GATEWAY',
      },
      {
        orderId: order2._id,
        idempotencyKey: `checkout:${order2._id.toString()}`,
        amount: dec(148.99),
        status: PAYMENT_STATUS.SUCCESS,
        paymentMethod: 'MOCK_GATEWAY',
      },
    ]);

    console.log(`Seeded 3 sample orders (${order1._id}, ${order2._id}, ${order3._id}) and 2 payment records`);
    console.log('Seed data completed successfully!');
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
}

seedData();
