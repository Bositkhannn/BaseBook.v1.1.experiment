const express = require('express');
const router = express.Router();
const Book = require('../models/Book');
const User = require('../models/User');
const { authMiddleware } = require('../middleware/auth');

// Search books (public)
router.get('/search', async (req, res) => {
    try {
        const { q, category, author, page = 1, limit = 20 } = req.query;
        
        let query = { status: 'published' };
        
        if (q) {
            query.$text = { $search: q };
        }
        if (category) {
            query.categories = category;
        }
        if (author) {
            query.author = { $regex: author, $options: 'i' };
        }
        
        const books = await Book.find(query)
            .select('-encryptionKey -contentUrl')
            .sort(q ? { score: { $meta: 'textScore' } } : { title: 1 })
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

// Get book details
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ error: 'Book not found' });
        }
        
        const user = await User.findById(req.userId);
        const hasAccess = book.userHasAccess ? book.userHasAccess(user) : book.licenseType === 'public';
        
        res.json({
            ...book.toObject(),
            hasAccess,
            content: hasAccess ? book.sampleContent : undefined
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Purchase book
router.post('/:id/purchase', authMiddleware, async (req, res) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ error: 'Book not found' });
        }
        
        const user = await User.findById(req.userId);
        
        // Check if already owned
        const alreadyOwned = user.inventory.some(item => 
            item.itemId && item.itemId.toString() === book._id.toString()
        );
        
        if (alreadyOwned) {
            return res.status(400).json({ error: 'Already have access to this book' });
        }
        
        // Check currency
        if (user.currency.copper < (book.licensePrice?.copper || 0) ||
            user.currency.silver < (book.licensePrice?.silver || 0) ||
            user.currency.gold < (book.licensePrice?.gold || 0)) {
            return res.status(400).json({ error: 'Insufficient funds' });
        }
        
        // Deduct currency
        user.currency.copper -= book.licensePrice?.copper || 0;
        user.currency.silver -= book.licensePrice?.silver || 0;
        user.currency.gold -= book.licensePrice?.gold || 0;
        
        // Add to inventory
        user.inventory.push({
            itemId: book._id,
            expiresAt: book.licenseType === 'rental' && book.rentalPeriod
                ? new Date(Date.now() + book.rentalPeriod * 24 * 60 * 60 * 1000)
                : null
        });
        
        await user.save();
        
        res.json({ message: 'Purchase successful', currency: user.currency });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get book content
router.get('/:id/content', authMiddleware, async (req, res) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ error: 'Book not found' });
        }
        
        const user = await User.findById(req.userId);
        
        // Verify access
        const hasAccess = book.userHasAccess ? book.userHasAccess(user) : book.licenseType === 'public';
        if (!hasAccess) {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        // For now, return a sample URL (in production, this would be a signed S3 URL)
        const sampleUrl = `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf?user=${user._id}&book=${book._id}`;
        
        res.json({
            url: sampleUrl,
            sessionId: new mongoose.Types.ObjectId()
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;