/**
 * Reminder Service (Mock Implementation)
 * 
 * This service provides a mock implementation of reminder scheduling
 * for calendar events when Redis/BullMQ are not available
 */
const { DateTime } = require('luxon');
const mongoose = require('mongoose');
const CalendarEvent = mongoose.model('CalendarEvent');
const User = mongoose.model('User');
const { sendEmail } = require('../controllers/emailController');

console.log('Using mock reminder service (Redis/BullMQ disabled)');

// Store scheduled reminders in memory
const mockReminders = new Map();

/**
 * Schedule a reminder for a calendar event
 * 
 * @param {Object} event - CalendarEvent document
 * @param {String} type - Reminder type (EMAIL, NOTIFICATION, BOTH)
 * @param {Number} minutes - Minutes before event to send reminder
 * @returns {Object} - Mock job object with ID
 */
async function scheduleReminder(event, type, minutes) {
  try {
    const jobId = `reminder:${event._id}:${type}:${minutes}:${Date.now()}`;
    const eventTime = DateTime.fromJSDate(event.startTime);
    const reminderTime = eventTime.minus({ minutes });
    
    // Skip if reminder time is in the past
    if (reminderTime <= DateTime.now()) {
      console.log('Reminder time is in the past, skipping');
      return { id: null };
    }
    
    // Store reminder data
    mockReminders.set(jobId, {
      eventId: event._id.toString(),
      type,
      minutes,
      scheduledFor: reminderTime.toJSDate()
    });
    
    console.log(`Mock reminder scheduled for event ${event.title} at ${reminderTime.toISO()}`);
    return { id: jobId };
  } catch (error) {
    console.error('Error scheduling mock reminder:', error);
    return { id: `error-${Date.now()}` };
  }
}

/**
 * Cancel a scheduled reminder
 * 
 * @param {String} jobId - ID of the job to cancel
 * @returns {Boolean} - Success or failure
 */
async function cancelReminder(jobId) {
  try {
    if (mockReminders.has(jobId)) {
      mockReminders.delete(jobId);
      console.log(`Mock reminder ${jobId} canceled`);
    }
    return true;
  } catch (error) {
    console.error('Error canceling mock reminder:', error);
    return false;
  }
}

/**
 * Update a reminder when an event is updated
 * 
 * @param {Object} event - CalendarEvent document
 * @param {String} type - Reminder type
 * @param {Number} minutes - Minutes before event
 * @param {String} oldJobId - Previous job ID
 * @returns {Object} - New job object
 */
async function updateReminder(event, type, minutes, oldJobId) {
  try {
    // Cancel old reminder if it exists
    if (oldJobId) {
      await cancelReminder(oldJobId);
    }
    
    // Schedule new reminder
    return await scheduleReminder(event, type, minutes);
  } catch (error) {
    console.error('Error updating mock reminder:', error);
    return null;
  }
}

module.exports = {
  scheduleReminder,
  cancelReminder,
  updateReminder
};