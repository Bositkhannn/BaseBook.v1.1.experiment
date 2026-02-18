const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { authMiddleware } = require('../middleware/auth');

// Simple in-memory rate limiting for auth (fallback)
const loginAttempts = new Map();

const checkLoginAttempts = (email) => {
    const attempts = loginAttempts.get(email) || { count: 0, timestamp: Date.now() };
    
    // Reset after 1 hour
    if (Date.now() - attempts.timestamp > 60 * 60 * 1000) {
        attempts.count = 0;
        attempts.timestamp = Date.now();
    }
    
    return attempts.count < 5;
};

const incrementLoginAttempts = (email) => {
    const attempts = loginAttempts.get(email) || { count: 0, timestamp: Date.now() };
    attempts.count++;
    attempts.timestamp = Date.now();
    loginAttempts.set(email, attempts);
};

// Register
router.post('/register', [
    body('username').isLength({ min: 3, max: 30 }).trim(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/)
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    
    try {
        const { username, email, password } = req.body;
        
        // Check if user exists
        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }
        
        // Create user
        const user = new User({ username, email, password });
        await user.save();
        
        // Generate token
        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '7d' }
        );
        
        res.status(201).json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                currency: user.currency,
                stats: user.stats,
                settings: user.settings
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Login
router.post('/login', [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    
    try {
        const { email, password } = req.body;
        
        // Check rate limit
        if (!checkLoginAttempts(email)) {
            return res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
        }
        
        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            incrementLoginAttempts(email);
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Check if account is locked
        if (user.security?.lockedUntil && user.security.lockedUntil > new Date()) {
            return res.status(423).json({ error: 'Account locked. Try again later.' });
        }
        
        // Verify password
        const isValid = await user.comparePassword(password);
        if (!isValid) {
            incrementLoginAttempts(email);
            
            // Update login attempts in DB
            user.security = user.security || {};
            user.security.loginAttempts = (user.security.loginAttempts || 0) + 1;
            
            if (user.security.loginAttempts >= 5) {
                user.security.lockedUntil = new Date(Date.now() + 30 * 60000); // 30 minutes
            }
            
            await user.save();
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Reset login attempts
        user.security = user.security || {};
        user.security.loginAttempts = 0;
        user.security.lockedUntil = null;
        user.security.lastLogin = new Date();
        user.security.lastIp = req.ip;
        await user.save();
        
        // Clear rate limit
        loginAttempts.delete(email);
        
        // Generate token
        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '7d' }
        );
        
        res.json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                currency: user.currency,
                stats: user.stats,
                inventory: user.inventory,
                achievements: user.achievements,
                settings: user.settings
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get current user
router.get('/me', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .select('-password')
            .populate('inventory.itemId');
        res.json(user);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update settings
router.put('/settings', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        user.settings = { ...user.settings, ...req.body };
        await user.save();
        res.json(user.settings);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Refresh token
router.post('/refresh', authMiddleware, async (req, res) => {
    try {
        const token = jwt.sign(
            { userId: req.userId, role: req.user.role },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '7d' }
        );
        
        res.json({ token });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Change password
router.post('/change-password', authMiddleware, [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/)
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.userId);
        
        const isValid = await user.comparePassword(currentPassword);
        if (!isValid) {
            return res.status(401).json({ error: 'Current password is incorrect' });
        }
        
        user.password = newPassword;
        await user.save();
        
        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;