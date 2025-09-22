const mongoose = require('mongoose');

const calendarSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Calendar name is required'],
    trim: true,
    maxlength: [100, 'Calendar name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  color: {
    type: String,
    default: '#3788d8',
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: 'Please provide a valid hex color'
    }
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Calendar owner is required']
  },
  events: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CalendarEvent'
  }],
  subscribers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    permissions: {
      type: String,
      enum: ['READ', 'WRITE', 'ADMIN'],
      default: 'READ'
    },
    subscribedAt: {
      type: Date,
      default: Date.now
    }
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  timezone: {
    type: String,
    default: 'UTC'
  }
}, {
  timestamps: true
});

// Instance method to add event
calendarSchema.methods.addEvent = function(eventId) {
  if (!this.events.includes(eventId)) {
    this.events.push(eventId);
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove event
calendarSchema.methods.removeEvent = function(eventId) {
  this.events = this.events.filter(id => !id.equals(eventId));
  return this.save();
};

// Instance method to subscribe user
calendarSchema.methods.subscribe = function(userId, permissions = 'READ') {
  const existingSubscriber = this.subscribers.find(sub => sub.user.equals(userId));
  if (!existingSubscriber) {
    this.subscribers.push({ user: userId, permissions });
    return this.save();
  }
  return Promise.resolve(this);
};

module.exports = mongoose.model('Calendar', calendarSchema);
