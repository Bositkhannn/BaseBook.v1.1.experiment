const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ShopItem',
    required: true
  },
  price: {
    copper: { type: Number, default: 0 },
    silver: { type: Number, default: 0 },
    gold: { type: Number, default: 0 }
  },
  currencyBefore: {
    copper: Number,
    silver: Number,
    gold: Number
  },
  currencyAfter: {
    copper: Number,
    silver: Number,
    gold: Number
  },
  status: {
    type: String,
    enum: ['completed', 'refunded', 'failed'],
    default: 'completed'
  },
  expiresAt: Date,
  usedAt: Date,
  refundReason: String,
  
  // For gift purchases
  isGift: { type: Boolean, default: false },
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Metadata
  ipAddress: String,
  userAgent: String,
  sessionId: String
}, {
  timestamps: true
});

// Index for queries
purchaseSchema.index({ userId: 1, createdAt: -1 });
purchaseSchema.index({ itemId: 1, createdAt: -1 });
purchaseSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Purchase', purchaseSchema);