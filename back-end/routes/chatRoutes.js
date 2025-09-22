const express = require('express');
const chatController = require('../controllers/chatController');
const messageController = require('../controllers/messageController');
const authController = require('../controllers/authController');

const router = express.Router();

// Protect all chat routes (user must be logged in)
router.use(authController.protect);

// Chat routes
router.post('/', chatController.createConversation);
router.get('/', chatController.getUserConversations);
router.post('/:conversationId/participants', chatController.addParticipant);
router.delete('/:conversationId/participants', chatController.removeParticipant);
router.patch('/:conversationId/archive', chatController.archiveConversation);

// Message routes
router.get('/:conversationId/messages', messageController.getConversationMessages);
router.post('/:conversationId/messages', messageController.sendMessage);
router.patch('/:conversationId/messages/read', messageController.markMessagesAsRead);

// Individual message routes
router.patch('/messages/:messageId', messageController.editMessage);
router.delete('/messages/:messageId', messageController.deleteMessage);

// Reaction routes
router.post('/messages/:messageId/reactions', messageController.addReaction);
router.delete('/messages/:messageId/reactions', messageController.removeReaction);

module.exports = router;
