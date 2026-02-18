const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const User = require('./models/User');
const Book = require('./models/Book');
const ShopItem = require('./models/ShopItem');

dotenv.config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/readingquest', {
    useNewUrlParser: true,
    useUnifiedTopology: true
});

const seedDatabase = async () => {
    try {
        // Clear existing data
        await User.deleteMany({});
        await Book.deleteMany({});
        await ShopItem.deleteMany({});

        console.log('Cleared existing data');

        // Create admin user
        const adminPassword = await bcrypt.hash('Admin123!', 12);
        const admin = await User.create({
            username: 'admin',
            email: 'admin@readingquest.com',
            password: adminPassword,
            role: 'admin',
            currency: {
                copper: 1000,
                silver: 100,
                gold: 10
            },
            stats: {
                level: 50,
                xp: 50000,
                streak: 100,
                totalReadingTime: 360000,
                booksRead: 25,
                readingSpeed: 450,
                comprehension: 95,
                retention: 92,
                criticalThinking: 90
            }
        });

        console.log('Admin user created');

        // Create test user
        const userPassword = await bcrypt.hash('User123!', 12);
        const testUser = await User.create({
            username: 'testuser',
            email: 'test@readingquest.com',
            password: userPassword,
            role: 'user',
            currency: {
                copper: 500,
                silver: 50,
                gold: 5
            },
            stats: {
                level: 5,
                xp: 2500,
                streak: 3,
                totalReadingTime: 7200,
                booksRead: 2,
                readingSpeed: 280,
                comprehension: 78,
                retention: 72,
                criticalThinking: 68
            }
        });

        console.log('Test user created');

        // Create premium user
        const premiumPassword = await bcrypt.hash('Premium123!', 12);
        const premiumUser = await User.create({
            username: 'premium',
            email: 'premium@readingquest.com',
            password: premiumPassword,
            role: 'premium',
            currency: {
                copper: 2000,
                silver: 200,
                gold: 50
            },
            stats: {
                level: 20,
                xp: 15000,
                streak: 30,
                totalReadingTime: 86400,
                booksRead: 15,
                readingSpeed: 380,
                comprehension: 88,
                retention: 85,
                criticalThinking: 82
            }
        });

        console.log('Premium user created');

        // Create sample books
        const books = await Book.create([
            {
                title: 'The Art of Reading',
                author: 'John Scholar',
                description: 'A comprehensive guide to improving reading comprehension and speed.',
                categories: ['education', 'self-help'],
                language: 'English',
                pageCount: 320,
                licenseType: 'public',
                coverUrl: 'https://covers.openlibrary.org/b/id/12345-L.jpg',
                status: 'published'
            },
            {
                title: 'Quantum Physics for Beginners',
                author: 'Dr. Sarah Quantum',
                description: 'An accessible introduction to quantum mechanics.',
                categories: ['science', 'physics'],
                language: 'English',
                pageCount: 450,
                licenseType: 'premium',
                licensePrice: { silver: 30 },
                coverUrl: 'https://covers.openlibrary.org/b/id/12346-L.jpg',
                status: 'published'
            },
            {
                title: 'The Silent Ocean',
                author: 'Marine Roberts',
                description: 'A deep dive into marine biology and ocean conservation.',
                categories: ['science', 'biology'],
                language: 'English',
                pageCount: 380,
                licenseType: 'rental',
                licensePrice: { copper: 200 },
                rentalPeriod: 30,
                coverUrl: 'https://covers.openlibrary.org/b/id/12347-L.jpg',
                status: 'published'
            },
            {
                title: 'Digital Minimalism',
                author: 'Cal Newport',
                description: 'Reclaiming focus in a distracted world.',
                categories: ['technology', 'self-help'],
                language: 'English',
                pageCount: 290,
                licenseType: 'purchased',
                licensePrice: { gold: 5 },
                coverUrl: 'https://covers.openlibrary.org/b/id/12348-L.jpg',
                status: 'published'
            },
            {
                title: 'The Art of War',
                author: 'Sun Tzu',
                description: 'Ancient Chinese military treatise.',
                categories: ['philosophy', 'history'],
                language: 'English',
                pageCount: 200,
                licenseType: 'public',
                coverUrl: 'https://covers.openlibrary.org/b/id/12349-L.jpg',
                status: 'published'
            }
        ]);

        console.log(`${books.length} books created`);

        // Create shop items
        const shopItems = await ShopItem.create([
            {
                name: 'Speed Reader\'s Elixir',
                description: 'Boost your reading speed by 50 WPM for 1 hour',
                category: 'boost',
                price: { gold: 5 },
                effects: { readingSpeedBoost: 50 },
                duration: 1,
                requiredLevel: 3,
                imageUrl: '/assets/items/speed-elixir.png',
                isActive: true
            },
            {
                name: 'Focus Crystal',
                description: 'Reduce focus decay by 50% for 2 hours',
                category: 'boost',
                price: { silver: 30 },
                effects: { focusDecayReduction: 0.5 },
                duration: 2,
                requiredLevel: 5,
                imageUrl: '/assets/items/focus-crystal.png',
                isActive: true
            },
            {
                name: 'Scholar\'s Theme - Midnight Blue',
                description: 'Exclusive dark theme with blue accents',
                category: 'theme',
                price: { gold: 20 },
                theme: {
                    primaryColor: '#1e3a8a',
                    secondaryColor: '#3b82f6',
                    backgroundImage: '/themes/midnight-blue.jpg'
                },
                requiredLevel: 10,
                imageUrl: '/assets/items/midnight-theme.png',
                isActive: true
            },
            {
                name: 'Golden Avatar Frame',
                description: 'Show off your wealth with this exclusive frame',
                category: 'avatar',
                price: { gold: 50 },
                avatarUrl: '/frames/gold-frame.png',
                requiredLevel: 15,
                imageUrl: '/assets/items/gold-frame.png',
                isActive: true
            },
            {
                name: 'Double Coins Boost',
                description: 'Earn 2x coins for 30 minutes',
                category: 'boost',
                price: { silver: 45 },
                effects: { coinMultiplier: 2 },
                duration: 0.5,
                maxUses: 1,
                cooldown: 24,
                imageUrl: '/assets/items/double-coins.png',
                isActive: true
            },
            {
                name: 'Comprehension Enhancer',
                description: 'Permanently increase comprehension by 5%',
                category: 'boost',
                price: { gold: 100 },
                effects: { comprehensionBoost: 5 },
                duration: 0,
                requiredLevel: 20,
                limited: true,
                limitedQuantity: 100,
                imageUrl: '/assets/items/comprehension.png',
                isActive: true
            },
            {
                name: 'Mystery Book Pack',
                description: 'Get a random premium book!',
                category: 'book',
                price: { silver: 60 },
                requiredLevel: 8,
                imageUrl: '/assets/items/mystery-pack.png',
                isActive: true
            },
            {
                name: 'Forest Sage Theme',
                description: 'Connect with nature while you read',
                category: 'theme',
                price: { gold: 15 },
                theme: {
                    primaryColor: '#2d5a27',
                    secondaryColor: '#4caf50',
                    backgroundImage: '/themes/forest.jpg'
                },
                imageUrl: '/assets/items/forest-theme.png',
                isActive: true
            },
            {
                name: 'Reading Streak Shield',
                description: 'Protect your streak for one day',
                category: 'utility',
                price: { silver: 25 },
                effects: { streakProtection: 1 },
                maxUses: 1,
                imageUrl: '/assets/items/streak-shield.png',
                isActive: true
            },
            {
                name: 'Premium Monthly Pass',
                description: '1 month of premium access',
                category: 'special',
                price: { gold: 30 },
                duration: 720, // 30 days in hours
                requiredLevel: 5,
                imageUrl: '/assets/items/premium-pass.png',
                isActive: true
            }
        ]);

        console.log(`${shopItems.length} shop items created`);

        // Add some items to test user's inventory
        testUser.inventory.push({
            itemId: shopItems[0]._id, // Speed Reader's Elixir
            expiresAt: new Date(Date.now() + 24*60*60*1000)
        });
        
        testUser.inventory.push({
            itemId: shopItems[1]._id, // Focus Crystal
            expiresAt: new Date(Date.now() + 2*60*60*1000)
        });
        
        await testUser.save();

        // Add achievements to premium user
        premiumUser.achievements.push({
            id: 'first_book',
            unlockedAt: new Date(Date.now() - 30*24*60*60*1000)
        });
        
        premiumUser.achievements.push({
            id: 'week_warrior',
            unlockedAt: new Date(Date.now() - 7*24*60*60*1000)
        });
        
        premiumUser.achievements.push({
            id: 'gold_hoarder',
            unlockedAt: new Date(Date.now() - 1*24*60*60*1000)
        });
        
        await premiumUser.save();

        console.log('Database seeded successfully!');
        console.log('\nTest Accounts:');
        console.log('Admin - email: admin@readingquest.com, password: Admin123!');
        console.log('User - email: test@readingquest.com, password: User123!');
        console.log('Premium - email: premium@readingquest.com, password: Premium123!');
        
        process.exit(0);
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
};

seedDatabase();