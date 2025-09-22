const express = require('express');
const router = express.Router();
const meetingController = require('../controllers/meetingController');
const authController = require('../controllers/authController');

// All routes require authentication
router.use(authController.protect);

// Meeting routes
router.get('/', meetingController.getUserMeetings); // GET /api/v1/meetings?participantId=userId
router.post('/', meetingController.createMeeting);
router.get('/:id', meetingController.getMeeting);
router.patch('/:id', meetingController.updateMeeting);
router.delete('/:id', meetingController.deleteMeeting);

module.exports = router;