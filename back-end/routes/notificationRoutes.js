const express = require('express');
const notificationController = require('../controllers/notificationController');
const authController = require('../controllers/authController');

const router = express.Router();

// Protect all notification routes (user must be logged in)
router.use(authController.protect);

// Create notification
router.post('/', notificationController.createNotification);

// Get notifications
router.get('/', notificationController.getUserNotifications);
router.get('/unread-count', notificationController.getUnreadCount);

// Mark notifications as read
router.patch('/:notificationId/read', notificationController.markAsRead);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/read-multiple', notificationController.markMultipleAsRead);

// Delete notification
router.delete('/:notificationId', notificationController.deleteNotification);

module.exports = router;
