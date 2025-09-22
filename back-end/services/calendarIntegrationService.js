/**
 * Calendar Integration Service
 * 
 * This service handles integration between calendar events and other modules (meetings, tasks)
 */
const mongoose = require('mongoose');
const CalendarEvent = mongoose.model('CalendarEvent');
const Calendar = mongoose.model('Calendar');
const Meeting = mongoose.model('Meeting');
const Task = mongoose.model('Task');
const User = mongoose.model('User');

/**
 * Create or update calendar event from a meeting
 * 
 * @param {Object} meeting - Meeting document
 * @param {String} calendarId - Calendar ID (optional)
 * @returns {Object} - Created/updated calendar event
 */
exports.syncMeetingToCalendar = async (meeting, calendarId) => {
  try {
    let calendar;
    
    // Find appropriate calendar
    if (calendarId) {
      calendar = await Calendar.findById(calendarId);
    } else {
      // Try to find project calendar first
      calendar = await Calendar.findOne({ project: meeting.projectId });
      
      // If no project calendar, use the creator's default calendar
      if (!calendar) {
        calendar = await Calendar.findOne({ 
          owner: meeting.createdBy,
          project: { $exists: false }
        });
      }
      
      // If still no calendar, find any user calendar
      if (!calendar) {
        calendar = await Calendar.findOne({ owner: meeting.createdBy });
      }
    }
    
    if (!calendar) {
      throw new Error('No suitable calendar found for meeting');
    }
    
    // Check if meeting already has a calendar event
    let calendarEvent;
    if (meeting.calendarEventId) {
      calendarEvent = await CalendarEvent.findById(meeting.calendarEventId);
    }
    
    // Format meeting attendees for calendar event
    const attendees = meeting.participants.map(userId => ({
      user: userId,
      status: 'PENDING'
    }));
    
    if (calendarEvent) {
      // Update existing event
      calendarEvent.title = meeting.title;
      calendarEvent.description = meeting.description;
      calendarEvent.startTime = meeting.startTime;
      calendarEvent.endTime = meeting.endTime;
      calendarEvent.location = meeting.location || '';
      calendarEvent.meetingLink = meeting.link;
      calendarEvent.isAllDay = false;
      calendarEvent.timezone = meeting.timezone || 'UTC';
      calendarEvent.isRecurring = meeting.isRecurring;
      calendarEvent.attendees = attendees;
      calendarEvent.sourceType = 'MEETING';
      
      // Set recurrence pattern
      if (meeting.isRecurring && meeting.recurrencePattern) {
        // Convert meeting recurrence pattern to RRULE format
        const rruleMapping = {
          'DAILY': 'FREQ=DAILY',
          'WEEKLY': 'FREQ=WEEKLY',
          'MONTHLY': 'FREQ=MONTHLY'
        };
        calendarEvent.rrule = rruleMapping[meeting.recurrencePattern];
        calendarEvent.recurringPattern = meeting.recurrencePattern;
      }
      
      await calendarEvent.save();
    } else {
      // Create new event
      calendarEvent = new CalendarEvent({
        title: meeting.title,
        description: meeting.description,
        startTime: meeting.startTime,
        endTime: meeting.endTime,
        location: meeting.location || '',
        meetingLink: meeting.link,
        isAllDay: false,
        timezone: meeting.timezone || 'UTC',
        isRecurring: meeting.isRecurring,
        type: 'MEETING',
        organizer: meeting.createdBy,
        attendees: attendees,
        calendar: calendar._id,
        relatedMeetingId: meeting._id,
        sourceType: 'MEETING'
      });
      
      // Set recurrence pattern
      if (meeting.isRecurring && meeting.recurrencePattern) {
        // Convert meeting recurrence pattern to RRULE format
        const rruleMapping = {
          'DAILY': 'FREQ=DAILY',
          'WEEKLY': 'FREQ=WEEKLY',
          'MONTHLY': 'FREQ=MONTHLY'
        };
        calendarEvent.rrule = rruleMapping[meeting.recurrencePattern];
        calendarEvent.recurringPattern = meeting.recurrencePattern;
      }
      
      await calendarEvent.save();
      
      // Add event to calendar
      await calendar.addEvent(calendarEvent._id);
      
      // Update meeting with calendar event ID
      await Meeting.findByIdAndUpdate(meeting._id, {
        calendarEventId: calendarEvent._id
      });
    }
    
    return calendarEvent;
  } catch (error) {
    console.error('Error syncing meeting to calendar:', error);
    throw error;
  }
};

/**
 * Create or update calendar event from a task
 * 
 * @param {Object} task - Task document
 * @param {String} calendarId - Calendar ID (optional)
 * @returns {Object} - Created/updated calendar event
 */
exports.syncTaskToCalendar = async (task, calendarId) => {
  try {
    // Skip if task display in calendar is disabled
    if (task.calendarDisplay && task.calendarDisplay.showInCalendar === false) {
      return null;
    }
    
    let calendar;
    
    // Find appropriate calendar
    if (calendarId) {
      calendar = await Calendar.findById(calendarId);
    } else {
      // Try to find project calendar first
      calendar = await Calendar.findOne({ project: task.project });
      
      // If no project calendar, use the creator's default calendar
      if (!calendar) {
        calendar = await Calendar.findOne({ 
          owner: task.createdBy,
          project: { $exists: false }
        });
      }
      
      // If still no calendar, find any user calendar
      if (!calendar) {
        calendar = await Calendar.findOne({ owner: task.createdBy });
      }
    }
    
    if (!calendar) {
      throw new Error('No suitable calendar found for task');
    }
    
    // Check if task already has a calendar event
    let calendarEvent;
    if (task.calendarEventId) {
      calendarEvent = await CalendarEvent.findById(task.calendarEventId);
    }
    
    // Prepare attendees - add assignee if available
    const attendees = [];
    if (task.assignee) {
      attendees.push({
        user: task.assignee,
        status: 'ACCEPTED'
      });
    }
    
    // Prepare event color
    const color = (task.calendarDisplay && task.calendarDisplay.color) || '#ff9800';
    
    if (calendarEvent) {
      // Update existing event
      calendarEvent.title = task.title;
      calendarEvent.description = task.description;
      calendarEvent.startTime = task.startAt;
      calendarEvent.endTime = task.dueAt;
      calendarEvent.isAllDay = true; // Tasks are typically all-day events
      calendarEvent.attendees = attendees;
      calendarEvent.sourceType = 'TASK';
      
      await calendarEvent.save();
    } else {
      // Create new event
      calendarEvent = new CalendarEvent({
        title: task.title,
        description: task.description,
        startTime: task.startAt,
        endTime: task.dueAt,
        timezone: 'UTC',
        isAllDay: true,
        type: 'TASK',
        organizer: task.createdBy,
        attendees: attendees,
        calendar: calendar._id,
        relatedTaskId: task._id,
        sourceType: 'TASK'
      });
      
      await calendarEvent.save();
      
      // Add event to calendar
      await calendar.addEvent(calendarEvent._id);
      
      // Update task with calendar event ID
      await Task.findByIdAndUpdate(task._id, {
        calendarEventId: calendarEvent._id
      });
    }
    
    return calendarEvent;
  } catch (error) {
    console.error('Error syncing task to calendar:', error);
    throw error;
  }
};

/**
 * Remove calendar event when source is deleted
 * 
 * @param {String} sourceType - Source type (MEETING or TASK)
 * @param {String} sourceId - Source document ID
 */
exports.removeCalendarEvent = async (sourceType, sourceId) => {
  try {
    // Find field name based on source type
    let fieldName;
    if (sourceType === 'MEETING') {
      fieldName = 'relatedMeetingId';
    } else if (sourceType === 'TASK') {
      fieldName = 'relatedTaskId';
    } else {
      throw new Error(`Invalid source type: ${sourceType}`);
    }
    
    // Find events with this source
    const query = {};
    query[fieldName] = sourceId;
    
    const events = await CalendarEvent.find(query);
    
    // Delete each event
    for (const event of events) {
      // Remove from calendar
      await Calendar.findByIdAndUpdate(event.calendar, {
        $pull: { events: event._id }
      });
      
      // Delete the event
      await CalendarEvent.findByIdAndDelete(event._id);
    }
    
    return events.length;
  } catch (error) {
    console.error(`Error removing calendar events for ${sourceType} ${sourceId}:`, error);
    throw error;
  }
};

module.exports = exports;