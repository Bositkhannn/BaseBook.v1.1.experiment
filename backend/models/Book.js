const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    index: true
  },
  author: {
    type: String,
    required: true,
    index: true
  },
  isbn: String,
  publisher: String,
  publishedDate: Date,
  description: String,
  categories: [String],
  language: String,
  pageCount: Number,
  
  // Licensing
  licenseType: {
    type: String,
    enum: ['public', 'premium', 'rental', 'purchased'],
    default: 'public'
  },
  licensePrice: {
    copper: { type: Number, default: 0 },
    silver: { type: Number, default: 0 },
    gold: { type: Number, default: 0 }
  },
  rentalPeriod: Number, // Days
  
  // DRM and Content Protection
  contentUrl: String, // Encrypted S3 URL
  encryptionKey: String,
  watermark: String,
  
  // Analytics
  totalReads: { type: Number, default: 0 },
  averageRating: { type: Number, default: 0 },
  totalRatings: { type: Number, default: 0 },
  
  // Preview
  previewPages: { type: Number, default: 10 },
  sampleContent: String,
  
  // Metadata
  openLibraryKey: String,
  coverUrl: String,
  
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'draft'
  }
}, {
  timestamps: true
});

// Index for search
bookSchema.index({ title: 'text', author: 'text', description: 'text' });

// Check if user has access
bookSchema.methods.userHasAccess = function(user) {
  if (this.licenseType === 'public') return true;
  if (user.role === 'admin') return true;
  
  const hasPurchased = user.inventory.some(item => 
    item.itemId.toString() === this._id.toString() && 
    (!item.expiresAt || item.expiresAt > new Date())
  );
  
  return hasPurchased;
};

module.exports = mongoose.model('Book', bookSchema);