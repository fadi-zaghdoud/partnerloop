const mongoose = require('mongoose');

const forumPostSchema = new mongoose.Schema({
  content: {
    type: String,
    required: [true, 'Post content is required'],
    trim: true,
    maxlength: [3000, 'Content cannot exceed 3000 characters']
  },
  topic: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ForumTopic',
    required: [true, 'Post must belong to a topic']
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Post author is required']
  },
  parentPost: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ForumPost',
    default: null
  },
  replies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ForumPost'
  }],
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
  likes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    likedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for likes count
forumPostSchema.virtual('likesCount').get(function() {
  return this.likes.length;
});

// Virtual for replies count
forumPostSchema.virtual('repliesCount').get(function() {
  return this.replies.length;
});

// Instance method to edit post
forumPostSchema.methods.edit = function(newContent) {
  this.content = newContent;
  this.editedAt = new Date();
  return this.save();
};

// Instance method to soft delete post
forumPostSchema.methods.delete = function() {
  this.isDeleted = true;
  this.content = 'This post has been deleted';
  return this.save();
};

// Instance method to reply to post
forumPostSchema.methods.reply = function(replyId) {
  if (!this.replies.includes(replyId)) {
    this.replies.push(replyId);
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to like/unlike post
forumPostSchema.methods.toggleLike = function(userId) {
  const existingLike = this.likes.find(like => like.user.equals(userId));
  if (existingLike) {
    this.likes = this.likes.filter(like => !like.user.equals(userId));
  } else {
    this.likes.push({ user: userId });
  }
  return this.save();
};

module.exports = mongoose.model('ForumPost', forumPostSchema);
