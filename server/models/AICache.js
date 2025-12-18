// server/models/AICache.js
const mongoose = require('mongoose');

/**
 * MongoDB schema for caching AI-generated flashcards
 * Stores flashcards with document reference and content hash
 * Uses TTL index to automatically expire cache entries
 */
const AICacheSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true
  },
  chunkHash: {
    type: String,
    required: true
  },
  flashcards: {
    type: Array,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true,
    index: true
  }
});

// Compound index for faster lookups
AICacheSchema.index({ documentId: 1, chunkHash: 1 }, { unique: true });

module.exports = mongoose.model('AICache', AICacheSchema);