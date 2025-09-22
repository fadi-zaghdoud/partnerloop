const mongoose = require('mongoose');

const notificationTypeEnum = [
  'PROJECT_ASSIGNED',
  'PROJECT_DUE',
  'MESSAGE_RECEIVED',
  'MEETING_REMINDER',
  'MEETING_INVITE',
  'TASK_ASSIGNED',
  'PROJECT_UPDATE',
  'SYSTEM_ALERT',
  'EMAIL_RECEIVED'
];

const notificationSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Notification title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  message: {
    type: String,
    required: [true, 'Notification message is required'],
    trim: true,
    maxlength: [500, 'Message cannot exceed 500 characters']
  },
  type: {
    type: String,
    enum: notificationTypeEnum,
    required: [true, 'Notification type is required']
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Notification recipient is required']
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  relatedEntityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  relatedEntityType: {
    type: String,
    required: [true, 'Related entity type is required'],
    enum: ['Project', 'Message', 'Meeting', 'CalendarEvent', 'Task', 'User', 'System']
  },
  actionUrl: {
    type: String,
    trim: true
  },
  priority: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
    default: 'MEDIUM'
  },
  expiresAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for querying user notifications
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });

// Virtual for time since creation
notificationSchema.virtual('timeAgo').get(function() {
  const now = new Date();
  const diff = now - this.createdAt;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
});

// Instance method to mark as read
notificationSchema.methods.markAsRead = function() {
  this.isRead = true;
  this.readAt = new Date();
  return this.save();
};

// Static method to create and deliver notification
notificationSchema.statics.createAndDeliver = async function(notificationData) {
  try {
    console.log('🔔 Starting createAndDeliver with data:', notificationData);
    const notification = await this.create(notificationData);
    console.log('✅ Notification created in database:', notification._id);
    
    const populatedNotification = await notification.populate('sender', 'firstName lastName avatar');
    console.log('✅ Notification populated:', populatedNotification._id);
    
    // Import socket service here to avoid circular dependency
    const { sendNotification } = require('../services/socket');
    console.log('📡 Attempting to send socket notification to:', notificationData.recipient);
    sendNotification(notificationData.recipient, populatedNotification);
    
    return notification;
  } catch (error) {
    console.error('❌ Error creating and delivering notification:', error);
    throw error;
  }
};

// Static method to mark multiple notifications as read
notificationSchema.statics.markMultipleAsRead = function(notificationIds, userId) {
  return this.updateMany(
    {
      _id: { $in: notificationIds },
      recipient: userId,
      isRead: false
    },
    {
      isRead: true,
      readAt: new Date()
    }
  );
};

// Static method to create and send notification with proper error handling
notificationSchema.statics.createAndSend = async function(notificationData) {
  try {
    const notification = new this(notificationData);
    await notification.save();

    // Here you could add real-time notification logic (WebSocket, Push notifications, etc.)
    // Example: io.to(notification.recipient.toString()).emit('notification', notification);

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

module.exports = mongoose.model('Notification', notificationSchema);
