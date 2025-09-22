const express = require('express');
const userController = require('../controllers/userController');
const authController = require('../controllers/authController');

const router = express.Router();

// All routes after this middleware are protected
router.use(authController.protect);

// Get all users (for user list)
router.get('/', userController.getAllUsers);

// Current user routes
router.get('/me', authController.getMe);
router.patch('/updateMe', userController.updateMe);
router.delete('/deleteMe', userController.deleteMe);

// External users for client selection (accessible to all authenticated users)
router.get('/external', userController.getExternalUsers);

// Internal users for member selection (accessible to all authenticated users)
router.get('/internal', userController.getInternalUsers);

// Admin routes
// Get users for email recipients (accessible to all authenticated users)
router.get('/for-email', userController.getUsersForEmail);

// Admin only routes
router.use(authController.restrictTo('ADMIN'));

// Pending user management
router.get('/pending', userController.getPendingUsers);
router.get('/debug-status', userController.getAllUsersWithStatus);
router.patch('/:id/approve', userController.approveUser);
router.patch('/:id/reject', userController.rejectUser);

router
  .route('/:id')
  .get(userController.getUser)
  .patch(userController.updateUser)
  .delete(userController.deleteUser);

module.exports = router;
