const express = require('express');
const router = express.Router();
const emailController = require('../controllers/emailController');
const authController = require('../controllers/authController');

// Apply authentication middleware to all routes
router.use(authController.protect);

// Email routes
// POST /api/v1/messages/send - Send a new email
router.post('/send', emailController.sendEmail);

// GET /api/v1/messages/inbox/:userId - Get inbox emails for a user
router.get('/inbox/:userId', emailController.getInbox);

// GET /api/v1/messages/sent/:userId - Get sent emails for a user
router.get('/sent/:userId', emailController.getSentEmails);

// GET /api/v1/messages/trash/:userId - Get trash emails for a user
router.get('/trash/:userId', emailController.getTrashEmails);

// GET /api/v1/messages/stats/:userId - Get email statistics for a user
router.get('/stats/:userId', emailController.getEmailStats);

// GET /api/v1/messages/:id - Get single email by ID
router.get('/:id', emailController.getEmailById);

// PATCH /api/v1/messages/read/:id - Mark email as read
router.patch('/read/:id', emailController.markAsRead);

// PATCH /api/v1/messages/trash/:id - Move email to trash
router.patch('/trash/:id', emailController.moveToTrash);

// PATCH /api/v1/messages/restore/:id - Restore email from trash
router.patch('/restore/:id', emailController.restoreFromTrash);

// DELETE /api/v1/messages/:id - Permanently delete email
router.delete('/:id', emailController.deleteEmailPermanently);

module.exports = router;
