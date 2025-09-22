const Conversation = require('../models/Conversation');
const User = require('../models/User'); // match exact filename capitalization
const Message = require('../models/Message'); // Added Message model import
// Assuming you have a User model

// Create a new conversation
exports.createConversation = async (req, res) => {
  try {
    const { type, participantIds, project } = req.body;
    
    console.log('Creating conversation with data:', { type, participantIds, project });
    console.log('Current user ID:', req.user._id);

    if (!type || !participantIds) {
      return res.status(400).json({ error: 'Invalid conversation data' });
    }

    // For direct conversations, automatically add the current user
    let allParticipantIds = [...participantIds];
    if (type === 'DIRECT' && !allParticipantIds.includes(req.user._id.toString())) {
      allParticipantIds.push(req.user._id.toString());
    }

    // Remove duplicates
    allParticipantIds = [...new Set(allParticipantIds)];

    // Check if user is trying to start a conversation with themselves
    if (type === 'DIRECT' && allParticipantIds.length === 1) {
      return res.status(400).json({ 
        error: 'Cannot start a conversation with yourself',
        code: 'SELF_CONVERSATION'
      });
    }

    // Ensure we have at least 2 participants for any conversation
    if (allParticipantIds.length < 2) {
      return res.status(400).json({ error: 'Conversation must have at least 2 participants' });
    }

    // For direct conversations, check if a conversation already exists between these users
    if (type === 'DIRECT') {
      const existingConversation = await Conversation.findOne({
        type: 'DIRECT',
        'participants.user': { $all: allParticipantIds },
        'participants.isActive': true,
        isActive: true
      }).populate('participants.user', 'firstName lastName');

      if (existingConversation) {
        return res.status(409).json({ 
          error: 'A conversation already exists with this user',
          code: 'CONVERSATION_EXISTS',
          existingConversation
        });
      }
    }

    const conversation = new Conversation({
      type,
      participants: allParticipantIds.map(id => ({ user: id })),
      createdBy: req.user._id,
      project: type === 'PROJECT' ? project : undefined
    });

    await conversation.save();

    res.status(201).json(conversation);
  } catch (error) {
    console.error('Error creating conversation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get all active conversations for current user
exports.getUserConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      'participants.user': req.user._id,
      'participants.isActive': true,
      isActive: true
    })
      .populate('participants.user', 'firstName lastName avatar')
      .populate('createdBy', 'firstName lastName')
      .populate('project', 'name');

    // For each conversation, get the last message and unread status
    const result = await Promise.all(conversations.map(async (conv) => {
      const lastMessage = await Message.findOne({
        conversation: conv._id,
        isDeleted: false
      })
        .sort({ createdAt: -1 })
        .populate('sender', 'firstName lastName avatar')
        .populate('attachments', 'url filename mimeType')
        .lean();
      let unread = false;
      if (lastMessage && lastMessage.sender && lastMessage.sender._id.toString() !== req.user._id.toString()) {
        // Only mark as unread if the last message is not sent by the current user
        const readByIds = (lastMessage.readBy || []).map(r => r.user.toString());
        unread = !readByIds.includes(req.user._id.toString());
      }
      return {
        ...conv.toObject(),
        lastMessage,
        unread,
      };
    }));

    res.json(result);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Add participant to a conversation
exports.addParticipant = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { userId, role } = req.body;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    await conversation.addParticipant(userId, role);
    res.json({ message: 'Participant added', conversation });
  } catch (error) {
    console.error('Error adding participant:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Remove participant from a conversation
exports.removeParticipant = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { userId } = req.body;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    await conversation.removeParticipant(userId);
    res.json({ message: 'Participant removed', conversation });
  } catch (error) {
    console.error('Error removing participant:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Archive a conversation
exports.archiveConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    await conversation.archiveConversation();
    res.json({ message: 'Conversation archived', conversation });
  } catch (error) {
    console.error('Error archiving conversation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
