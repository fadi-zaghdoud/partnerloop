const { Email, User } = require('../models');
const Notification = require('../models/Notification');
const mongoose = require('mongoose');

// Send a new email
const sendEmail = async (req, res) => {
  console.log('🚀 === EMAIL SEND REQUEST STARTED ===');
  console.log('📥 Request body:', JSON.stringify(req.body, null, 2));
  console.log('👤 Request user:', req.user ? req.user._id : 'NO USER');
  console.log('🔌 Socket IO available:', !!req.io);
  
  try {
    const { to, subject, body, priority = 'NORMAL', attachments = [] } = req.body;
    const from = req.user.id; // Assuming user is attached to req by auth middleware

    // Validate required fields
    if (!to || !subject || !body) {
      return res.status(400).json({
        success: false,
        message: 'To, subject, and body are required fields'
      });
    }

    // Validate recipient exists
    const recipient = await User.findById(to);
    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: 'Recipient not found'
      });
    }

    // Create new email
    const email = new Email({
      from,
      to,
      subject,
      body,
      priority,
      attachments
    });

    await email.save();

    // Populate sender and recipient info for response
    await email.populate([
      { path: 'from', select: 'firstName lastName email username avatar' },
      { path: 'to', select: 'firstName lastName email username avatar' }
    ]);

    // Create notification for the email recipient
    try {
      console.log('📧 Creating email notification for recipient:', to);
      console.log('📧 Email subject:', subject);
      console.log('📧 Email sender:', from);
      
      // Create notification in database
      const notificationData = {
        type: 'EMAIL_RECEIVED',
        title: 'New Email Received',
        message: `You have received a new email: "${subject}"`,
        recipient: to,
        sender: from,
        relatedEntityId: email._id,
        relatedEntityType: 'Message',
        actionUrl: `/email-inbox`,
        priority: priority === 'HIGH' ? 'HIGH' : 'MEDIUM'
      };

      console.log('🔔 Creating email notification with data:', JSON.stringify(notificationData, null, 2));
      const notification = await Notification.create(notificationData);
      console.log('✅ Notification created in database with ID:', notification._id);
      
      await notification.populate('sender', 'firstName lastName avatar');
      console.log('✅ Notification populated with sender data');
      
      // Send real-time notification via Socket.IO if available
      if (req.io) {
        req.io.to(`user:${to}`).emit('notification', notification);
        console.log(`📢 Real-time email notification sent to user:${to}`);
        console.log(`📢 Notification data sent via socket:`, JSON.stringify(notification, null, 2));
      } else {
        console.error('❌ req.io not available for sending real-time notification');
      }
      
      console.log('✅ Email notification process completed successfully');
    } catch (notifErr) {
      console.error('❌ Email notification failed:', notifErr);
      console.error('❌ Full error details:', notifErr.stack);
      // Don't fail the email creation if notification fails
    }

    res.status(201).json({
      success: true,
      message: 'Email sent successfully',
      data: email
    });

  } catch (error) {
    console.error('Send email error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send email',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get inbox emails for a user
const getInbox = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 20, includeTrash = false, filter = 'all' } = req.query;

    console.log('📥 Inbox Request:', {
      requestedUserId: userId,
      currentUserId: req.user.id,
      userType: req.user.userType,
      page,
      limit,
      filter,
      timestamp: new Date().toISOString()
    });

    // Ensure user can only access their own inbox or admin can access any
    if (req.user.id !== userId && req.user.type !== 'ADMIN') {
      console.log('❌ Access denied for user:', req.user.id, 'trying to access:', userId);
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own inbox'
      });
    }

    // Build query
    const query = { 
      to: userId,
      deletedAt: null
    };

    // Apply filters
    if (includeTrash !== 'true') {
      query.isTrash = false;
    }

    if (filter === 'unread') {
      query.isRead = false;
    } else if (filter === 'read') {
      query.isRead = true;
    }

    console.log('🔍 Inbox query:', query);

    // Get emails with pagination
    const emails = await Email.find(query)
      .populate('from', 'firstName lastName email username avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    console.log('📧 Found emails:', emails.length);

    // Get total count for pagination
    const total = await Email.countDocuments(query);

    // Get unread count
    const unreadCount = await Email.countDocuments({
      to: userId,
      isRead: false,
      isTrash: false,
      deletedAt: null
    });

    console.log('✅ Inbox response:', { total, unreadCount, emailCount: emails.length });

    res.status(200).json({
      success: true,
      data: emails,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      },
      unreadCount
    });

  } catch (error) {
    console.error('Get inbox error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve inbox',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get sent emails for a user
const getSentEmails = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 20, includeTrash = false } = req.query;

    // Ensure user can only access their own sent emails or admin can access any
    if (req.user.id !== userId && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own sent emails'
      });
    }

    // Build query
    const query = { 
      from: userId,
      deletedAt: null
    };

    if (includeTrash !== 'true') {
      query.isTrash = false;
    }

    // Get emails with pagination
    const emails = await Email.find(query)
      .populate('to', 'firstName lastName email username avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Email.countDocuments(query);

    res.status(200).json({
      success: true,
      data: emails,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get sent emails error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve sent emails',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Mark email as read
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the email
    const email = await Email.findById(id);
    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found'
      });
    }

    // Check if user is the recipient or admin
    if (email.to.toString() !== req.user.id && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only mark your own emails as read'
      });
    }

    // Mark as read
    await email.markAsRead();

    res.status(200).json({
      success: true,
      message: 'Email marked as read',
      data: email
    });

  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark email as read',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Move email to trash
const moveToTrash = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the email
    const email = await Email.findById(id);
    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found'
      });
    }

    // Check if user is the recipient, sender, or admin
    const isOwner = email.to.toString() === req.user.id || email.from.toString() === req.user.id;
    if (!isOwner && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only move your own emails to trash'
      });
    }

    // Move to trash
    await email.moveToTrash();

    res.status(200).json({
      success: true,
      message: 'Email moved to trash',
      data: email
    });

  } catch (error) {
    console.error('Move to trash error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to move email to trash',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get trash emails
const getTrashEmails = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    // Ensure user can only access their own trash or admin can access any
    if (req.user.id !== userId && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own trash'
      });
    }

    // Get emails in trash (both sent and received)
    const query = {
      $or: [
        { to: userId },
        { from: userId }
      ],
      isTrash: true,
      deletedAt: null
    };

    const emails = await Email.find(query)
      .populate('from', 'firstName lastName email username avatar')
      .populate('to', 'firstName lastName email username avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Email.countDocuments(query);

    res.status(200).json({
      success: true,
      data: emails,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get trash emails error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve trash emails',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Restore email from trash
const restoreFromTrash = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the email
    const email = await Email.findById(id);
    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found'
      });
    }

    // Check if user is the recipient, sender, or admin
    const isOwner = email.to.toString() === req.user.id || email.from.toString() === req.user.id;
    if (!isOwner && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only restore your own emails'
      });
    }

    // Restore from trash
    await email.restoreFromTrash();

    res.status(200).json({
      success: true,
      message: 'Email restored from trash',
      data: email
    });

  } catch (error) {
    console.error('Restore from trash error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to restore email from trash',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Permanently delete email
const deleteEmailPermanently = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the email
    const email = await Email.findById(id);
    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found'
      });
    }

    // Check if user is the recipient, sender, or admin
    const isOwner = email.to.toString() === req.user.id || email.from.toString() === req.user.id;
    if (!isOwner && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own emails'
      });
    }

    // Soft delete by setting deletedAt
    email.deletedAt = new Date();
    await email.save();

    res.status(200).json({
      success: true,
      message: 'Email deleted permanently'
    });

  } catch (error) {
    console.error('Delete email permanently error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete email permanently',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get single email by ID
const getEmailById = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the email
    const email = await Email.findById(id)
      .populate('from', 'firstName lastName email username avatar')
      .populate('to', 'firstName lastName email username avatar')
      .populate('replyTo');

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found'
      });
    }

    // Check if user is the recipient, sender, or admin
    const isOwner = email.to._id.toString() === req.user.id || email.from._id.toString() === req.user.id;
    if (!isOwner && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own emails'
      });
    }

    res.status(200).json({
      success: true,
      data: email
    });

  } catch (error) {
    console.error('Get email by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve email',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get email statistics for user
const getEmailStats = async (req, res) => {
  try {
    const { userId } = req.params;
    
    console.log('📊 Email Stats Request:', {
      requestedUserId: userId,
      currentUserId: req.user?.id,
      userType: req.user?.userType,  // Changed from type to userType
      timestamp: new Date().toISOString()
    });

    // Ensure user can only access their own stats or admin can access any
    if (req.user.id !== userId && req.user.userType !== 'ADMIN') {
      console.log('❌ Access denied for user:', req.user.id, 'requesting stats for:', userId);
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own email statistics'
      });
    }

    const stats = await Promise.all([
      // Total inbox emails
      Email.countDocuments({ to: userId, deletedAt: null, isTrash: false }),
      // Unread emails
      Email.countDocuments({ to: userId, isRead: false, deletedAt: null, isTrash: false }),
      // Total sent emails
      Email.countDocuments({ from: userId, deletedAt: null, isTrash: false }),
      // Trash emails
      Email.countDocuments({ 
        $or: [{ to: userId }, { from: userId }], 
        isTrash: true, 
        deletedAt: null 
      })
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalInbox: stats[0],
        unreadEmails: stats[1],
        totalSent: stats[2],
        trashEmails: stats[3]
      }
    });

  } catch (error) {
    console.error('Get email stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve email statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

module.exports = {
  sendEmail,
  getInbox,
  getSentEmails,
  markAsRead,
  moveToTrash,
  getTrashEmails,
  restoreFromTrash,
  deleteEmailPermanently,
  getEmailById,
  getEmailStats
};
