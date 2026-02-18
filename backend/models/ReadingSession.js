const mongoose = require('mongoose');

const readingSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  startTime: {
    type: Date,
    required: true
  },
  endTime: Date,
  
  // Reading metrics
  pagesRead: Number,
  wordsRead: Number,
  focusScore: {
    type: Number,
    min: 0,
    max: 100
  },
  comprehensionMultiplier: {
    type: Number,
    min: 0.5,
    max: 2.0,
    default: 1.0
  },
  
  // Anti-cheat data
  interactions: [{
    timestamp: Date,
    type: String, // 'scroll', 'click', 'mousemove', 'keypress'
    value: Number,
    isValid: Boolean
  }],
  scrollPattern: [{
    timestamp: Date,
    position: Number,
    speed: Number
  }],
  idleTime: Number,
  
  // Verification
  microChecksPassed: { type: Number, default: 0 },
  microChecksFailed: { type: Number, default: 0 },
  
  // Rewards
  copperEarned: { type: Number, default: 0 },
  xpEarned: { type: Number, default: 0 },
  
  // Cheat detection flags
  suspiciousActivity: {
    type: Boolean,
    default: false
  },
  cheatFlags: [{
    type: String,
    timestamp: Date,
    details: String
  }],
  
  // Device info
  userAgent: String,
  ipAddress: String,
  sessionId: String
}, {
  timestamps: true
});

// Index for queries
readingSessionSchema.index({ userId: 1, startTime: -1 });
readingSessionSchema.index({ bookId: 1, userId: 1 });

module.exports = mongoose.model('ReadingSession', readingSessionSchema);