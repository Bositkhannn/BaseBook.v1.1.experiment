const express = require('express');
const router = express.Router();
const ShopItem = require('../models/ShopItem');
const User = require('../models/User');
const Purchase = require('../models/Purchase');
const { authMiddleware } = require('../middleware/auth');

// Get shop items
router.get('/items', authMiddleware, async (req, res) => {
    try {
        const { category } = req.query;
        const user = await User.findById(req.userId);
        
        let query = { isActive: true };
        
        if (category) {
            query.category = category;
        }
        
        const items = await ShopItem.find(query).sort({ category: 1, 'price.gold': 1 });
        
        // Check if user can afford each item
        const itemsWithAffordability = items.map(item => {
            const canAfford = 
                user.currency.copper >= (item.price?.copper || 0) &&
                user.currency.silver >= (item.price?.silver || 0) &&
                user.currency.gold >= (item.price?.gold || 0);
            
            return {
                ...item.toObject(),
                canAfford
            };
        });
        
        res.json(itemsWithAffordability);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Purchase item
router.post('/purchase/:itemId', authMiddleware, async (req, res) => {
    try {
        const item = await ShopItem.findById(req.params.itemId);
        if (!item) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        const user = await User.findById(req.userId);
        
        // Check level requirement
        if (item.requiredLevel > (user.stats?.level || 1)) {
            return res.status(400).json({ error: 'Level requirement not met' });
        }
        
        // Check if already owned (for non-consumables)
        if (item.category !== 'boost' && item.category !== 'utility') {
            const alreadyOwned = user.inventory.some(i => 
                i.itemId && i.itemId.toString() === item._id.toString()
            );
            if (alreadyOwned) {
                return res.status(400).json({ error: 'Already owned' });
            }
        }
        
        // Check currency
        if (user.currency.copper < (item.price?.copper || 0) ||
            user.currency.silver < (item.price?.silver || 0) ||
            user.currency.gold < (item.price?.gold || 0)) {
            return res.status(400).json({ error: 'Insufficient funds' });
        }
        
        // Save currency before purchase
        const currencyBefore = { ...user.currency };
        
        // Process purchase
        user.currency.copper -= item.price?.copper || 0;
        user.currency.silver -= item.price?.silver || 0;
        user.currency.gold -= item.price?.gold || 0;
        
        // Add to inventory
        user.inventory.push({
            itemId: item._id,
            expiresAt: item.duration && item.duration > 0 
                ? new Date(Date.now() + item.duration * 60 * 60 * 1000)
                : null
        });
        
        // Create purchase record
        const purchase = new Purchase({
            userId: user._id,
            itemId: item._id,
            price: item.price,
            currencyBefore,
            currencyAfter: { ...user.currency },
            expiresAt: item.duration && item.duration > 0 
                ? new Date(Date.now() + item.duration * 60 * 60 * 1000)
                : null,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent')
        });
        
        await Promise.all([user.save(), purchase.save()]);
        
        res.json({
            message: 'Purchase successful',
            currency: user.currency,
            inventory: user.inventory
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user inventory
router.get('/inventory', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .populate('inventory.itemId');
        
        const inventory = user.inventory.map(item => ({
            ...item.toObject(),
            isActive: !item.expiresAt || new Date(item.expiresAt) > new Date()
        }));
        
        res.json(inventory);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Use item
router.post('/use/:inventoryId', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        const inventoryItem = user.inventory.id(req.params.inventoryId);
        
        if (!inventoryItem) {
            return res.status(404).json({ error: 'Item not found in inventory' });
        }
        
        // Check if expired
        if (inventoryItem.expiresAt && new Date(inventoryItem.expiresAt) < new Date()) {
            user.inventory.pull(inventoryItem._id);
            await user.save();
            return res.status(400).json({ error: 'Item has expired' });
        }
        
        // Check usage limits
        const item = await ShopItem.findById(inventoryItem.itemId);
        if (item.maxUses && item.maxUses > 0 && (inventoryItem.usageCount || 0) >= item.maxUses) {
            return res.status(400).json({ error: 'Item usage limit reached' });
        }
        
        // Apply item effects
        inventoryItem.usageCount = (inventoryItem.usageCount || 0) + 1;
        inventoryItem.usedAt = new Date();
        
        // Remove if max uses reached
        if (item.maxUses && item.maxUses > 0 && inventoryItem.usageCount >= item.maxUses) {
            user.inventory.pull(inventoryItem._id);
        }
        
        await user.save();
        
        res.json({ 
            message: 'Item used successfully', 
            inventory: user.inventory 
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;