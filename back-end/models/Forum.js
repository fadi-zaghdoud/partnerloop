const mongoose = require('mongoose');

const forumSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Forum name is required'],
    trim: true,
    maxlength: [100, 'Forum name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Forum must belong to a project']
  },
  topics: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ForumTopic'
  }],
  moderators: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Forum creator is required']
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Instance method to add moderator
forumSchema.methods.addModerator = function(userId) {
  if (!this.moderators.includes(userId)) {
    this.moderators.push(userId);
    return this.save();
  }
  return Promise.resolve(this);
};

module.exports = mongoose.model('Forum', forumSchema);
