const express = require('express');
const router = express.Router();
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const User = require('../models/User');
const Book = require('../models/Book');
const ShopItem = require('../models/ShopItem');
const Purchase = require('../models/Purchase');
const ReadingSession = require('../models/ReadingSession');

// Get dashboard stats
router.get('/dashboard', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const activeUsers = await User.countDocuments({ 
            'stats.lastReadingDate': { 
                $gte: new Date(Date.now() - 24*60*60*1000) 
            } 
        });
        const totalBooks = await Book.countDocuments({ status: 'published' });
        const totalPurchases = await Purchase.countDocuments({ status: 'completed' });
        
        const recentSessions = await ReadingSession.find()
            .sort({ startTime: -1 })
            .limit(10)
            .populate('userId', 'username')
            .populate('bookId', 'title');
        
        res.json({
            totalUsers,
            activeUsers,
            totalBooks,
            totalPurchases,
            recentSessions
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// User management
router.get('/users', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { page = 1, limit = 20, search } = req.query;
        
        let query = {};
        if (search) {
            query.$or = [
                { username: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }
        
        const users = await User.find(query)
            .select('-password')
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit));
        
        const total = await User.countDocuments(query);
        
        res.json({
            users,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / limit)
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update user role
router.put('/users/:userId/role', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { role } = req.body;
        
        if (!['user', 'premium', 'admin'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role' });
        }
        
        const user = await User.findByIdAndUpdate(
            req.params.userId,
            { role },
            { new: true }
        ).select('-password');
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json(user);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Book management
router.get('/books', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { page = 1, limit = 20, status } = req.query;
        
        let query = {};
        if (status) {
            query.status = status;
        }
        
        const books = await Book.find(query)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit));
        
        const total = await Book.countDocuments(query);
        
        res.json({
            books,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / limit)
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create book
router.post('/books', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const bookData = req.body;
        const book = new Book(bookData);
        await book.save();
        res.status(201).json(book);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update book
router.put('/books/:bookId', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const book = await Book.findByIdAndUpdate(
            req.params.bookId,
            req.body,
            { new: true }
        );
        
        if (!book) {
            return res.status(404).json({ error: 'Book not found' });
        }
        
        res.json(book);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete book
router.delete('/books/:bookId', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const book = await Book.findByIdAndDelete(req.params.bookId);
        
        if (!book) {
            return res.status(404).json({ error: 'Book not found' });
        }
        
        res.json({ message: 'Book deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Shop items management
router.get('/shop/items', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const items = await ShopItem.find().sort({ category: 1, 'price.gold': 1 });
        res.json(items);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/shop/items', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const itemData = req.body;
        const item = new ShopItem(itemData);
        await item.save();
        res.status(201).json(item);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.put('/shop/items/:itemId', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const item = await ShopItem.findByIdAndUpdate(
            req.params.itemId,
            req.body,
            { new: true }
        );
        res.json(item);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/shop/items/:itemId', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        await ShopItem.findByIdAndDelete(req.params.itemId);
        res.json({ message: 'Item deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Grant currency to user
router.post('/users/:userId/currency', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { copper, silver, gold } = req.body;
        const user = await User.findById(req.params.userId);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        user.currency.copper += copper || 0;
        user.currency.silver += silver || 0;
        user.currency.gold += gold || 0;
        
        await user.save();
        
        res.json({ 
            message: 'Currency granted',
            currency: user.currency
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;