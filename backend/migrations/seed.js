'use strict';
// 1. Load environment variables from the parent directory (backend/)
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { User, ROLES } = require('../auth/models/User');

async function seedData() {
    try {
        // 2. Connect to the DB using the configuration in the .env file
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB. Starting cleanup & seeding data...');

        await User.deleteMany();

        const passwordHash = await bcrypt.hash('Password123!', 12);

        // 3. Initialize 2 basic users
        await User.create([
            {
                email: 'admin@shop.com',
                passwordHash,
                role: ROLES.SELLER_ADMIN
            },
            {
                email: 'customer@shop.com',
                passwordHash,
                role: ROLES.CUSTOMER
            }
        ]);
        console.log('Successfully created Admin and Customer accounts');

        console.log('Seed data completed!');
        process.exit();
    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
}

seedData();