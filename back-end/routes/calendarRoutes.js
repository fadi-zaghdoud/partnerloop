/**
 * Calendar Routes
 * Defines routes for calendar events functionality
 */
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const calendarController = require('../controllers/calendarController');

// Apply auth protection to all routes
router.use(protect);

// Event routes
router.route('/events')
  .get(calendarController.getCalendarEvents)
  .post(calendarController.createEvent);

router.route('/events/:id')
  .get(calendarController.getEventById)
  .put(calendarController.updateEvent)
  .delete(calendarController.deleteEvent);

// RSVP to events
router.patch('/events/:id/respond', calendarController.respondToEvent);

// Check availability (free/busy)
router.get('/availability', calendarController.checkAvailability);

// ICS import/export
router.post('/import', calendarController.importEvents);
router.get('/export', calendarController.exportEvents);

// Google Calendar sync
router.post('/google/sync', calendarController.syncWithGoogle);

module.exports = router;