const mongoose = require('mongoose');

const tagSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  category: {
    type: String,
    enum: ['topic', 'entity', 'docType', 'custom'],
    default: 'topic'
  },
  importance: {
    type: Number,
    default: 1 // 1-10 scale, higher is more important
  },
  frequency: {
    type: Number,
    default: 1 // How many times this tag has been used
  },
  projects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  }]
}, {
  timestamps: true
});

// Create a compound index for efficient tag queries
tagSchema.index({ name: 1, category: 1 }, { unique: true });

module.exports = mongoose.model('Tag', tagSchema);
