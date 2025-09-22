const mongoose = require('mongoose');

const emailSchema = new mongoose.Schema({
  from: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender is required']
  },
  to: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Recipient is required']
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true,
    maxlength: [200, 'Subject cannot exceed 200 characters']
  },
  body: {
    type: String,
    required: [true, 'Email body is required'],
    trim: true,
    maxlength: [10000, 'Email body cannot exceed 10000 characters']
  },
  isRead: {
    type: Boolean,
    default: false
  },
  isTrash: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  readAt: {
    type: Date,
    default: null
  },
  // Additional fields for better functionality
  priority: {
    type: String,
    enum: ['LOW', 'NORMAL', 'HIGH', 'URGENT'],
    default: 'NORMAL'
  },
  attachments: [{
    name: String,
    url: String,
    size: Number,
    type: String
  }],
  // For reply threading
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Email',
    default: null
  },
  // Soft delete timestamp
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true // This adds createdAt and updatedAt automatically
});

// Indexes for better query performance
emailSchema.index({ from: 1, createdAt: -1 });
emailSchema.index({ to: 1, createdAt: -1 });
emailSchema.index({ isRead: 1 });
emailSchema.index({ isTrash: 1 });
emailSchema.index({ createdAt: -1 });

// Virtual for checking if email is deleted
emailSchema.virtual('isDeleted').get(function() {
  return this.deletedAt !== null;
});

// Method to mark as read
emailSchema.methods.markAsRead = function() {
  this.isRead = true;
  this.readAt = new Date();
  return this.save();
};

// Method to move to trash
emailSchema.methods.moveToTrash = function() {
  this.isTrash = true;
  return this.save();
};

// Method to restore from trash
emailSchema.methods.restoreFromTrash = function() {
  this.isTrash = false;
  return this.save();
};

// Static method to get inbox emails
emailSchema.statics.getInbox = function(userId, options = {}) {
  const { page = 1, limit = 20, includeTrash = false } = options;
  const skip = (page - 1) * limit;
  
  const query = { 
    to: userId,
    deletedAt: null
  };
  
  if (!includeTrash) {
    query.isTrash = false;
  }
  
  return this.find(query)
    .populate('from', 'firstName lastName email username')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
};

// Static method to get sent emails
emailSchema.statics.getSent = function(userId, options = {}) {
  const { page = 1, limit = 20, includeTrash = false } = options;
  const skip = (page - 1) * limit;
  
  const query = { 
    from: userId,
    deletedAt: null
  };
  
  if (!includeTrash) {
    query.isTrash = false;
  }
  
  return this.find(query)
    .populate('to', 'firstName lastName email username')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
};

// Pre-save middleware to update readAt when isRead changes to true
emailSchema.pre('save', function(next) {
  if (this.isModified('isRead') && this.isRead && !this.readAt) {
    this.readAt = new Date();
  }
  next();
});

const Email = mongoose.model('Email', emailSchema);

module.exports = Email;
