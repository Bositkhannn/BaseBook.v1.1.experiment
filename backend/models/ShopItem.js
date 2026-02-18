const mongoose = require('mongoose');

const shopItemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: String,
  category: {
    type: String,
    enum: ['theme', 'avatar', 'boost', 'book', 'utility', 'special'],
    required: true
  },
  price: {
    copper: { type: Number, default: 0 },
    silver: { type: Number, default: 0 },
    gold: { type: Number, default: 0 }
  },
  // Item effects
  effects: {
    readingSpeedBoost: { type: Number, default: 0 },
    comprehensionBoost: { type: Number, default: 0 },
    coinMultiplier: { type: Number, default: 1 },
    focusDecayReduction: { type: Number, default: 0 },
    microCheckFrequency: { type: Number, default: 1 }
  },
  // Visual items
  theme: {
    primaryColor: String,
    secondaryColor: String,
    backgroundImage: String,
    fontFamily: String
  },
  avatarUrl: String,
  
  // Duration
  duration: {
    type: Number, // in hours, 0 = permanent
    default: 0
  },
  
  // Usage limits
  maxUses: { type: Number, default: 0 }, // 0 = unlimited
  cooldown: { type: Number, default: 0 }, // in hours
  
  // Requirements
  requiredLevel: { type: Number, default: 1 },
  requiredAchievements: [String],
  
  // Availability
  limited: { type: Boolean, default: false },
  limitedQuantity: Number,
  startDate: Date,
  endDate: Date,
  
  imageUrl: String,
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('ShopItem', shopItemSchema);