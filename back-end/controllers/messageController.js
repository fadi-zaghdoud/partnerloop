const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { moderateText } = require('../services/badWordFilter');

// Get all messages for a conversation
exports.getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // Check if user is participant in conversation
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found'
      });
    }

    const isParticipant = conversation.participants.some(
      p => p.user.equals(req.user._id) && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        status: 'error',
        message: 'You are not a participant in this conversation'
      });
    }

    // Get messages with pagination
    const messages = await Message.find({
      conversation: conversationId,
      isDeleted: false
    })
    .populate('sender', 'firstName lastName avatar')
    .populate('attachments', 'url filename mimeType')

    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .exec();

    // Get total count
    const total = await Message.countDocuments({
      conversation: conversationId,
      isDeleted: false
    });

    res.status(200).json({
      status: 'success',
      data: {
        messages: messages.reverse(), // Show oldest first
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalMessages: total,
          hasNextPage: page * limit < total,
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch messages'
    });
  }
};

// Send a message to a conversation
exports.sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, type = 'TEXT', voiceUrl, voiceDuration } = req.body;

    // For voice messages, content can be empty but voiceUrl is required
    if (type === 'VOICE') {
      if (!voiceUrl) {
        return res.status(400).json({
          status: 'error',
          message: 'Voice URL is required for voice messages'
        });
      }
    } else {
      // For other message types, content is required
      if (!content || content.trim().length === 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Message content is required'
        });
      }
    }

    // Check for inappropriate content (only for text messages)
    let finalContent = content;
    if (type !== 'VOICE' && content) {
      try {
        const moderationResult = await moderateText(content, {
          censor: true,
          throwError: false
        });
        
        // Use censored content if inappropriate
        finalContent = moderationResult.censoredText;
        
        // Log if content was censored
        if (!moderationResult.isAppropriate) {
          console.log(`Message censored for user ${req.user._id}: ${content} -> ${finalContent}`);
        }
      } catch (error) {
        console.error('Error moderating message:', error);
        // Continue with original content if moderation fails
      }
    }

    // Check if user is participant in conversation
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found'
      });
    }

    const isParticipant = conversation.participants.some(
      p => p.user.equals(req.user._id) && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        status: 'error',
        message: 'You are not a participant in this conversation'
      });
    }

    // Create new message
    const messageData = {
      content: type === 'VOICE' ? (content || 'Voice message') : finalContent.trim(),
      type,
      sender: req.user._id,
      conversation: conversationId
    };

    // Add replyTo if present
    if (req.body.replyTo) {
      messageData.replyTo = req.body.replyTo;
    }

    // Add voice-specific fields if it's a voice message
    if (type === 'VOICE') {
      messageData.voiceUrl = voiceUrl;
      messageData.voiceDuration = voiceDuration || 0;
    }

    const message = new Message(messageData);

    await message.save();

    // Update conversation's last activity
    await conversation.updateLastActivity();

    // Populate sender info
    await message.populate('sender', 'firstName lastName avatar');

    // Create notifications for all other active participants
    const otherParticipants = conversation.participants.filter(
      p => p.isActive && !p.user.equals(req.user._id)
    );

    // Get sender's name for notification
    const sender = await User.findById(req.user._id);
    const senderName = `${sender.firstName} ${sender.lastName}`;
    
    // Create a notification for each recipient
    const notificationPromises = otherParticipants.map(participant => {
      return Notification.createAndSend({
        title: 'New Message',
        message: `${senderName}: ${type === 'VOICE' ? 'Voice message' : 
                 (type === 'FILE' ? 'File attachment' : 
                 (content.length > 30 ? content.substring(0, 30) + '...' : content))}`,
        type: 'MESSAGE_RECEIVED',
        recipient: participant.user,
        sender: req.user._id,
        relatedEntityId: message._id,
        relatedEntityType: 'Message',
        actionUrl: `/chat/${conversationId}/${message._id}`, // Include message ID in URL for precise navigation
        priority: 'MEDIUM'
      });
    });
    
    // Execute all notification creation promises
    await Promise.all(notificationPromises);

    res.status(201).json({
      status: 'success',
      data: {
        message
      }
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not send message'
    });
  }
};

// Mark messages as read
exports.markMessagesAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;

    // Check if user is participant in conversation
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found'
      });
    }

    const isParticipant = conversation.participants.some(
      p => p.user.equals(req.user._id) && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        status: 'error',
        message: 'You are not a participant in this conversation'
      });
    }

    // Mark all unread messages in this conversation as read
    const result = await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: req.user._id }, // Not sent by current user
        'readBy.user': { $ne: req.user._id } // Not already read by current user
      },
      {
        $push: {
          readBy: {
            user: req.user._id,
            readAt: new Date()
          }
        }
      }
    );

    res.status(200).json({
      status: 'success',
      data: {
        messagesMarkedAsRead: result.modifiedCount
      }
    });
  } catch (error) {
    console.error('Error marking messages as read:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not mark messages as read'
    });
  }
};

// Edit a message
exports.editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Message content is required'
      });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        status: 'error',
        message: 'Message not found'
      });
    }

    // Check if user is the sender
    if (!message.sender.equals(req.user._id)) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only edit your own messages'
      });
    }

    // Edit the message
    await message.edit(content.trim());

    // Populate sender info
    await message.populate('sender', 'firstName lastName avatar');

    res.status(200).json({
      status: 'success',
      data: {
        message
      }
    });
  } catch (error) {
    console.error('Error editing message:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not edit message'
    });
  }
};

// Add reaction to a message
exports.addReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji || emoji.trim().length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Emoji is required'
      });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        status: 'error',
        message: 'Message not found'
      });
    }

    // Check if user is participant in conversation
    const conversation = await Conversation.findById(message.conversation);
    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found'
      });
    }

    const isParticipant = conversation.participants.some(
      p => p.user.equals(req.user._id) && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        status: 'error',
        message: 'You are not a participant in this conversation'
      });
    }

    // Add reaction
    await message.addReaction(req.user._id, emoji.trim());

    // Populate reactions with user info
    await message.populate('reactions.user', 'firstName lastName avatar');

    res.status(200).json({
      status: 'success',
      data: {
        message
      }
    });
  } catch (error) {
    console.error('Error adding reaction:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not add reaction'
    });
  }
};

// Remove reaction from a message
exports.removeReaction = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        status: 'error',
        message: 'Message not found'
      });
    }

    // Check if user is participant in conversation
    const conversation = await Conversation.findById(message.conversation);
    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found'
      });
    }

    const isParticipant = conversation.participants.some(
      p => p.user.equals(req.user._id) && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        status: 'error',
        message: 'You are not a participant in this conversation'
      });
    }

    // Remove reaction
    await message.removeReaction(req.user._id);

    // Populate reactions with user info
    await message.populate('reactions.user', 'firstName lastName avatar');

    res.status(200).json({
      status: 'success',
      data: {
        message
      }
    });
  } catch (error) {
    console.error('Error removing reaction:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not remove reaction'
    });
  }
};

// Delete a message (soft delete)
exports.deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { hardDelete = false } = req.query; // Optional: hard delete instead of soft delete

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        status: 'error',
        message: 'Message not found'
      });
    }

    // Check if user is participant in conversation
    const conversation = await Conversation.findById(message.conversation);
    if (!conversation) {
      return res.status(404).json({
        status: 'error',
        message: 'Conversation not found'
      });
    }

    const isParticipant = conversation.participants.some(
      p => p.user.equals(req.user._id) && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        status: 'error',
        message: 'You are not a participant in this conversation'
      });
    }

    // Check if user is the sender of the message (only sender can delete)
    if (!message.sender.equals(req.user._id)) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only delete your own messages'
      });
    }

    // Check if message is not too old (optional: prevent deleting old messages)
    const messageAge = Date.now() - message.createdAt.getTime();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    
    if (messageAge > maxAge) {
      return res.status(400).json({
        status: 'error',
        message: 'Messages can only be deleted within 24 hours'
      });
    }

    if (hardDelete === 'true') {
      // Hard delete - completely remove from database
      await Message.findByIdAndDelete(messageId);
      
      res.status(200).json({
        status: 'success',
        message: 'Message permanently deleted'
      });
    } else {
      // Soft delete - mark as deleted but keep in database
      await message.delete();
      
      res.status(200).json({
        status: 'success',
        data: {
          message
        }
      });
    }
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not delete message'
    });
  }
}; 