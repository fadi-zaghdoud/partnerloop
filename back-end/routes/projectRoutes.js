const express = require('express');
const router = express.Router();
const projectController = require('../controllers/projectController');
const meetingController = require('../controllers/meetingController');
const authController = require('../controllers/authController');

// All routes require authentication
router.use(authController.protect);

// Create a new project
router.post('/', projectController.createProject);

// Get all projects
router.get('/', projectController.getProjects);

// Get a single project by ID
router.get('/:id', projectController.getProjectById);

// Get a single project by title
router.get('/title/:title', projectController.getProjectByTitle);

// Update a project by ID (Admin only)
router.put('/:id', authController.restrictTo('ADMIN'), projectController.updateProject);

// Delete a project by ID (Admin only)
router.delete('/:id', authController.restrictTo('ADMIN'), projectController.deleteProject);

// Comment routes
router.get('/:id/comments', projectController.getProjectComments);
router.post('/:id/comments', projectController.addProjectComment);

// Comment interaction routes
router.post('/:id/comments/:commentId/like', projectController.toggleCommentLike);
router.post('/:id/comments/:commentId/reply', projectController.addCommentReply);
router.post('/:id/comments/:commentId/replies/:replyIndex/like', projectController.toggleReplyLike);

// Meeting routes (more specific routes first)
router.post('/:id/meetings/create', authController.restrictTo('ADMIN'), meetingController.createMeeting);
router.get('/:id/meetings', meetingController.getProjectMeetings);
router.get('/meetings/:meetingId', meetingController.getMeetingById);
router.put('/meetings/:meetingId', meetingController.updateMeeting);
router.patch('/meetings/:meetingId', authController.restrictTo('ADMIN'), meetingController.updateMeeting);
router.delete('/meetings/:meetingId', meetingController.deleteMeeting);

module.exports = router;
