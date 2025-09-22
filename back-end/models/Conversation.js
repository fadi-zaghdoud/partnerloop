const mongoose = require('mongoose');

const conversationTypeEnum = ['DIRECT', 'GROUP', 'PROJECT'];

const conversationSchema = new mongoose.Schema({
  name: {
    type: String,
    trim: true,
    maxlength: [100, 'Conversation name cannot exceed 100 characters']
  },
  type: {
    type: String,
    enum: conversationTypeEnum,
    required: [true, 'Conversation type is required']
  },
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    role: {
      type: String,
      enum: ['ADMIN', 'MODERATOR', 'MEMBER'],
      default: 'MEMBER'
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  lastActivity: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: function() {
      return this.type === 'PROJECT';
    }
  },
  messages: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Conversation creator is required']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for active participants count
conversationSchema.virtual('activeParticipantsCount').get(function() {
  return this.participants.filter(p => p.isActive).length;
});

// Pre-save middleware to set conversation name for direct messages
conversationSchema.pre('save', async function(next) {
  if (this.type === 'DIRECT' && !this.name && this.participants.length === 2) {
    await this.populate('participants.user', 'firstName lastName');
    const names = this.participants.map(p => `${p.user.firstName} ${p.user.lastName}`);
    this.name = names.join(' & ');
  }
  next();
});

// Instance method to add participant
conversationSchema.methods.addParticipant = function(userId, role = 'MEMBER') {
  const existingParticipant = this.participants.find(p => p.user.equals(userId));
  if (!existingParticipant) {
    this.participants.push({ user: userId, role });
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove participant
conversationSchema.methods.removeParticipant = function(userId) {
  const participant = this.participants.find(p => p.user.equals(userId));
  if (participant) {
    participant.isActive = false;
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to archive conversation
conversationSchema.methods.archiveConversation = function() {
  this.isActive = false;
  return this.save();
};

// Instance method to update last activity
conversationSchema.methods.updateLastActivity = function() {
  this.lastActivity = new Date();
  return this.save({ validateBeforeSave: false });
};

module.exports = mongoose.model('Conversation', conversationSchema);
