const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  filename: {
    type: String,
    required: [true, 'Filename is required'],
    trim: true
  },
  originalName: {
    type: String,
    required: [true, 'Original filename is required'],
    trim: true
  },
  mimeType: {
    type: String,
    required: [true, 'MIME type is required']
  },
  size: {
    type: Number,
    required: [true, 'File size is required'],
    min: [0, 'File size cannot be negative']
  },
  path: {
    type: String,
    required: [true, 'File path is required']
  },
  url: {
    type: String,
    required: [true, 'File URL is required']
  },
  category: {
    type: String,
    enum: ['IMAGE', 'DOCUMENT', 'VIDEO', 'AUDIO', 'ARCHIVE', 'OTHER'],
    default: 'OTHER'
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Document uploader is required']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  message: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  forumPost: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ForumPost'
  },
  downloads: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    downloadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for download count with safe check
documentSchema.virtual('downloadCount').get(function() {
  return Array.isArray(this.downloads) ? this.downloads.length : 0;
});

// Virtual for file size in human readable format
documentSchema.virtual('humanReadableSize').get(function() {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (this.size === 0) return '0 Bytes';
  const i = Math.floor(Math.log(this.size) / Math.log(1024));
  return Math.round(this.size / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
});

// Pre-save middleware to determine category based on MIME type
documentSchema.pre('save', function(next) {
  if (this.isNew || this.isModified('mimeType')) {
    if (this.mimeType.startsWith('image/')) {
      this.category = 'IMAGE';
    } else if (this.mimeType.startsWith('video/')) {
      this.category = 'VIDEO';
    } else if (this.mimeType.startsWith('audio/')) {
      this.category = 'AUDIO';
    } else if (this.mimeType.includes('pdf') || this.mimeType.includes('word') || this.mimeType.includes('text')) {
      this.category = 'DOCUMENT';
    } else if (this.mimeType.includes('zip') || this.mimeType.includes('rar')) {
      this.category = 'ARCHIVE';
    } else {
      this.category = 'OTHER';
    }
  }
  next();
});

// Instance method to record download
documentSchema.methods.recordDownload = function(userId) {
  this.downloads.push({ user: userId });
  return this.save();
};

// Instance method to share document
documentSchema.methods.share = function() {
  this.isPublic = true;
  return this.save();
};

// Instance method to categorize document
documentSchema.methods.categorize = function(category) {
  this.category = category;
  return this.save();
};

module.exports = mongoose.model('Document', documentSchema);
