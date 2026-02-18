const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const ReadingSession = require('../models/ReadingSession');
const User = require('../models/User');
const Book = require('../models/Book');
const { authMiddleware } = require('../middleware/auth');

// Start reading session
router.post('/start', authMiddleware, async (req, res) => {
    try {
        const { bookId, userAgent, ipAddress } = req.body;
        
        const book = await Book.findById(bookId);
        if (!book) {
            return res.status(404).json({ error: 'Book not found' });
        }
        
        const user = await User.findById(req.userId);
        
        // Verify access
        const hasAccess = book.userHasAccess ? book.userHasAccess(user) : book.licenseType === 'public';
        if (!hasAccess) {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        // Check for existing active session
        const activeSession = await ReadingSession.findOne({
            userId: req.userId,
            endTime: null
        });
        
        if (activeSession) {
            return res.status(400).json({ error: 'Active session already exists' });
        }
        
        // Create session
        const session = new ReadingSession({
            userId: req.userId,
            bookId,
            startTime: new Date(),
            userAgent,
            ipAddress,
            sessionId: new mongoose.Types.ObjectId().toString()
        });
        
        await session.save();
        
        res.json({
            sessionId: session._id,
            startTime: session.startTime
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update reading progress
router.post('/progress/:sessionId', authMiddleware, async (req, res) => {
    try {
        const session = await ReadingSession.findById(req.params.sessionId);
        if (!session || session.userId.toString() !== req.userId) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        const {
            focusScore,
            comprehensionMultiplier,
            interactions,
            pagesRead,
            wordsRead,
            idleTime
        } = req.body;
        
        // Update session data
        if (focusScore !== undefined) session.focusScore = focusScore;
        if (comprehensionMultiplier !== undefined) session.comprehensionMultiplier = comprehensionMultiplier;
        if (pagesRead !== undefined) session.pagesRead = pagesRead;
        if (wordsRead !== undefined) session.wordsRead = wordsRead;
        if (idleTime !== undefined) session.idleTime = idleTime;
        
        // Add interactions
        if (interactions && interactions.length > 0) {
            session.interactions.push(...interactions.slice(-50));
        }
        
        await session.save();
        
        res.json({ success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// End reading session
router.post('/end/:sessionId', authMiddleware, async (req, res) => {
    try {
        const session = await ReadingSession.findById(req.params.sessionId);
        if (!session || session.userId.toString() !== req.userId) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        session.endTime = new Date();
        
        // Calculate duration
        const duration = (session.endTime - session.startTime) / 1000; // seconds
        
        // Update user stats
        const user = await User.findById(req.userId);
        
        // Update streak
        const today = new Date().setHours(0, 0, 0, 0);
        const lastRead = user.stats.lastReadingDate?.setHours(0, 0, 0, 0) || 0;
        const yesterday = new Date(today).setDate(new Date(today).getDate() - 1);
        
        if (lastRead === today) {
            // Already read today
        } else if (lastRead === yesterday) {
            user.stats.streak = (user.stats.streak || 0) + 1;
        } else {
            user.stats.streak = 1;
        }
        
        user.stats.lastReadingDate = new Date();
        
        // Add XP (1 XP per minute, bonus for focus)
        const xpEarned = Math.floor(duration / 60) * ((session.focusScore || 100) / 100);
        user.stats.xp = (user.stats.xp || 0) + xpEarned;
        user.stats.totalReadingTime = (user.stats.totalReadingTime || 0) + duration;
        session.xpEarned = xpEarned;
        
        // Update books read if significant progress
        if (session.pagesRead && session.pagesRead > 50) {
            user.stats.booksRead = (user.stats.booksRead || 0) + 0.1;
        }
        
        // Check for level up
        let levelUp = false;
        let newLevel = user.stats.level;
        const xpNeeded = (user.stats.level || 1) * 1000;
        
        if (user.stats.xp >= xpNeeded) {
            user.stats.level = (user.stats.level || 1) + 1;
            user.stats.xp -= xpNeeded;
            levelUp = true;
            newLevel = user.stats.level;
        }
        
        await user.save();
        await session.save();
        
        res.json({
            message: 'Session ended',
            session,
            levelUp,
            newLevel
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Submit micro-check answer
router.post('/micro-check/:sessionId', authMiddleware, async (req, res) => {
    try {
        const session = await ReadingSession.findById(req.params.sessionId);
        if (!session || session.userId.toString() !== req.userId) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        const { isValid } = req.body;
        let newMultiplier = session.comprehensionMultiplier || 1.0;
        
        if (isValid) {
            session.microChecksPassed = (session.microChecksPassed || 0) + 1;
            newMultiplier = Math.min((session.comprehensionMultiplier || 1.0) + 0.1, 2.0);
        } else {
            session.microChecksFailed = (session.microChecksFailed || 0) + 1;
            newMultiplier = Math.max((session.comprehensionMultiplier || 1.0) - 0.1, 0.5);
        }
        
        session.comprehensionMultiplier = newMultiplier;
        await session.save();
        
        res.json({
            success: true,
            newMultiplier
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;