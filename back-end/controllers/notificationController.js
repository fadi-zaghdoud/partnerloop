const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendNotification } = require('../services/socket');

// Get all notifications for the current user
exports.getUserNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, unread = 'false' } = req.query;

    const query = { 
      recipient: req.user._id
    };

    // Only fetch unread notifications if specified
    if (unread === 'true') {
      query.isRead = false;
    }

    // Get notifications with pagination
    const notifications = await Notification.find(query)
      .populate('sender', 'firstName lastName avatar')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get total count
    const count = await Notification.countDocuments(query);

    res.status(200).json({
      status: 'success',
      data: {
        notifications,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalItems: count,
          hasNextPage: page * limit < count,
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch notifications'
    });
  }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    
    const notification = await Notification.findById(notificationId);
    
    if (!notification) {
      return res.status(404).json({
        status: 'error',
        message: 'Notification not found'
      });
    }
    
    // Check if the notification belongs to the current user
    if (!notification.recipient.equals(req.user._id)) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only mark your own notifications as read'
      });
    }
    
    await notification.markAsRead();
    
    res.status(200).json({
      status: 'success',
      data: {
        notification
      }
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not mark notification as read'
    });
  }
};

// Mark all notifications as read
exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    
    res.status(200).json({
      status: 'success',
      data: {
        markedCount: result.modifiedCount
      }
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not mark notifications as read'
    });
  }
};

// Mark multiple notifications as read
exports.markMultipleAsRead = async (req, res) => {
  try {
    const { notificationIds } = req.body;
    
    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Notification IDs must be provided as an array'
      });
    }
    
    const result = await Notification.markMultipleAsRead(notificationIds, req.user._id);
    
    res.status(200).json({
      status: 'success',
      data: {
        markedCount: result.modifiedCount
      }
    });
  } catch (error) {
    console.error('Error marking multiple notifications as read:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not mark notifications as read'
    });
  }
};

// Delete notification
exports.deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    
    const notification = await Notification.findById(notificationId);
    
    if (!notification) {
      return res.status(404).json({
        status: 'error',
        message: 'Notification not found'
      });
    }
    
    // Check if the notification belongs to the current user
    if (!notification.recipient.equals(req.user._id)) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only delete your own notifications'
      });
    }
    
    await Notification.findByIdAndDelete(notificationId);
    
    res.status(200).json({
      status: 'success',
      message: 'Notification deleted'
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not delete notification'
    });
  }
};

// Create new notification
exports.createNotification = async (req, res) => {
  try {
    console.log('🔔 Creating notification with data:', req.body);
    const { recipient, title, message, type, relatedEntityId, relatedEntityType, actionUrl, priority } = req.body;

    // Validate required fields
    if (!recipient || !title || !message || !type || !relatedEntityId || !relatedEntityType) {
      console.log('❌ Missing required fields');
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields: recipient, title, message, type, relatedEntityId, relatedEntityType'
      });
    }

    const notificationData = {
      recipient,
      title,
      message,
      type,
      relatedEntityId,
      relatedEntityType,
      sender: req.user._id,
      actionUrl,
      priority: priority || 'MEDIUM'
    };

    console.log('💾 Saving notification to database...');
    const notification = await Notification.create(notificationData);
    console.log('✅ Notification saved with ID:', notification._id);
    
    // Populate sender information for real-time delivery
    await notification.populate('sender', 'firstName lastName avatar');
    console.log('👤 Sender info populated:', notification.sender);
    
    // Send real-time notification via Socket.IO
    if (req.io) {
      req.io.to(`user:${recipient}`).emit('notification', notification);
      console.log(`📢 Real-time notification sent to user:${recipient}`);
    } else {
      console.log('⚠️ Socket.IO not available on request object');
    }

    res.status(201).json({
      status: 'success',
      data: {
        notification
      }
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not create notification'
    });
  }
};

// Get unread notification count
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false
    });
    
    res.status(200).json({
      status: 'success',
      data: {
        unreadCount: count
      }
    });
  } catch (error) {
    console.error('Error getting unread notification count:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not get unread notification count'
    });
  }
};
