const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 8
  },
  role: {
    type: String,
    enum: ['user', 'premium', 'admin'],
    default: 'user'
  },
  currency: {
    copper: { type: Number, default: 0 },
    silver: { type: Number, default: 0 },
    gold: { type: Number, default: 0 }
  },
  stats: {
    level: { type: Number, default: 1 },
    xp: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    lastReadingDate: { type: Date },
    totalReadingTime: { type: Number, default: 0 },
    booksRead: { type: Number, default: 0 },
    questionsAnswered: { type: Number, default: 0 },
    correctAnswers: { type: Number, default: 0 },
    readingSpeed: { type: Number, default: 250 },
    comprehension: { type: Number, default: 75 },
    retention: { type: Number, default: 70 },
    criticalThinking: { type: Number, default: 65 }
  },
  achievements: [{
    id: String,
    unlockedAt: Date
  }],
  inventory: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'ShopItem' },
    purchasedAt: { type: Date, default: Date.now },
    expiresAt: Date,
    usageCount: { type: Number, default: 0 }
  }],
  readingHistory: [{
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'Book' },
    startTime: Date,
    endTime: Date,
    pagesRead: Number,
    focusScore: Number,
    coinsEarned: Number
  }],
  security: {
    lastLogin: Date,
    lastIp: String,
    loginAttempts: { type: Number, default: 0 },
    lockedUntil: Date,
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: String
  },
  settings: {
    theme: { type: String, default: 'dark' },
    fontSize: { type: Number, default: 16 },
    fontFamily: { type: String, default: 'Crimson Pro' },
    autoMicroChecks: { type: Boolean, default: true },
    notifications: { type: Boolean, default: true }
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Update streak
userSchema.methods.updateStreak = function() {
  const today = new Date().setHours(0, 0, 0, 0);
  const lastRead = this.stats.lastReadingDate?.setHours(0, 0, 0, 0) || 0;
  const yesterday = new Date(today).setDate(new Date(today).getDate() - 1);
  
  if (lastRead === today) {
    // Already read today, no change
    return;
  } else if (lastRead === yesterday) {
    // Read yesterday, increment streak
    this.stats.streak += 1;
  } else {
    // Streak broken
    this.stats.streak = 1;
  }
  
  this.stats.lastReadingDate = new Date();
};

module.exports = mongoose.model('User', userSchema);