const mongoose = require('mongoose');

const messageTypeEnum = ['TEXT', 'FILE', 'IMAGE', 'VOICE', 'SYSTEM', 'SUMMARY'];

const messageSchema = new mongoose.Schema({
  content: {
    type: String,
    required: [true, 'Message content is required'],
    trim: true,
    maxlength: [5000, 'Message cannot exceed 5000 characters']
  },
  summary: {
    type: String,
    trim: true,
    maxlength: [10000, 'Summary cannot exceed 10000 characters']
  },
  voiceUrl: {
    type: String,
    trim: true
  },
  voiceDuration: {
    type: Number,
    min: [0, 'Duration cannot be negative']
  },
  type: {
    type: String,
    enum: messageTypeEnum,
    default: 'TEXT'
  },
  isRead: {
    type: Boolean,
    default: false
  },
  translatedContent: {
    type: String,
    trim: true
  },
  originalLanguage: {
    type: String,
    trim: true,
    maxlength: [10, 'Language code cannot exceed 10 characters']
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Message sender is required']
  },
  conversation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Conversation',
    required: [true, 'Message must belong to a conversation']
  },
  attachments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document'
  }],
  editedAt: {
    type: Date,
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  reactions: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    emoji: {
      type: String,
      required: true,
      maxlength: [10, 'Emoji cannot exceed 10 characters']
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null
  }
}, {
  timestamps: true
});

// Instance method to edit message
messageSchema.methods.edit = function(newContent) {
  this.content = newContent;
  this.editedAt = new Date();
  return this.save();
};

// Instance method to soft delete message
messageSchema.methods.delete = function() {
  this.isDeleted = true;
  this.content = 'This message has been deleted';
  return this.save();
};

// Instance method to add reaction
messageSchema.methods.addReaction = function(userId, emoji) {
  this.reactions = this.reactions.filter(reaction => !reaction.user.equals(userId));
  this.reactions.push({ user: userId, emoji });
  return this.save();
};

// Instance method to remove reaction
messageSchema.methods.removeReaction = function(userId) {
  this.reactions = this.reactions.filter(reaction => !reaction.user.equals(userId));
  return this.save();
};

// Instance method to get reaction count by emoji
messageSchema.methods.getReactionCount = function(emoji) {
  return this.reactions.filter(reaction => reaction.emoji === emoji).length;
};

// Instance method to check if user has reacted with specific emoji
messageSchema.methods.hasUserReacted = function(userId, emoji) {
  return this.reactions.some(reaction => 
    reaction.user.equals(userId) && reaction.emoji === emoji
  );
};

// Instance method to mark as read
messageSchema.methods.markAsRead = function(userId) {
  const alreadyRead = this.readBy.some(read => read.user.equals(userId));
  if (!alreadyRead) {
    this.readBy.push({ user: userId });
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to translate message
messageSchema.methods.translate = function(translatedText, targetLanguage) {
  this.translatedContent = translatedText;
  this.originalLanguage = targetLanguage;
  return this.save();
};

module.exports = mongoose.model('Message', messageSchema);
