const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        
        if (!token) {
            throw new Error();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select('-password');
        
        if (!user) {
            throw new Error();
        }

        // Check if account is locked
        if (user.security.lockedUntil && user.security.lockedUntil > new Date()) {
            return res.status(423).json({ error: 'Account is locked' });
        }

        req.user = user;
        req.userId = user._id;
        req.token = token;
        
        next();
    } catch (error) {
        res.status(401).json({ error: 'Please authenticate' });
    }
};

const adminMiddleware = async (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Admin only.' });
    }
    next();
};

const premiumMiddleware = async (req, res, next) => {
    if (req.user.role !== 'premium' && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Premium subscription required' });
    }
    next();
};

module.exports = {
    authMiddleware,
    adminMiddleware,
    premiumMiddleware
};