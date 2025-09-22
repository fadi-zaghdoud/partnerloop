/**
 * Calendar Controller
 * Handles calendar events functionality including CRUD operations, RSVP, and free/busy checking
 */
const mongoose = require('mongoose');
const rrule = require('rrule');
const { DateTime } = require('luxon');
const CalendarEvent = mongoose.model('CalendarEvent');
const Calendar = mongoose.model('Calendar');
const Task = mongoose.model('Task');
const User = mongoose.model('User');
const { scheduleReminder, updateReminder, cancelReminder } = require('../services/reminderService');
const icsParser = require('../utils/icsParser'); // We will create this utility

/**
 * Get all calendar events for a specific calendar
 * @route GET /api/calendar/events
 */
exports.getCalendarEvents = async (req, res) => {
  try {
    const { calendarId, start, end } = req.query;
    
    // Validate date range parameters
    const startDate = start ? new Date(start) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default to 30 days ago
    const endDate = end ? new Date(end) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // Default to 30 days from now
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Invalid date range parameters' 
      });
    }

    // Base query
    const query = { startTime: { $lte: endDate }, endTime: { $gte: startDate } };
    
    // Add calendar filter if provided
    if (calendarId) {
      query.calendar = calendarId;
    }
    
    // Add user filter - events from calendars the user can access
    const userCalendars = await Calendar.find({ 
      $or: [
        { owner: req.user._id },
        { 'subscribers.user': req.user._id },
        { isPublic: true }
      ]
    }).select('_id');
    
    const calendarIds = userCalendars.map(cal => cal._id);
    query.calendar = { $in: calendarIds };

    // Fetch events
    const events = await CalendarEvent.find(query)
      .populate('organizer', 'name email profileImage')
      .populate('calendar', 'name color')
      .populate('relatedTaskId', 'title dueDate status')
      .populate('attendees.user', 'name email profileImage')
      .sort({ startTime: 1 });

    // For recurring events, expand instances that fall within the date range
    const expandedEvents = [];
    for (const event of events) {
      if (event.isRecurring && event.rrule) {
        try {
          // This is where we would use rrule to expand recurring events
          // For now, just include the base event
          expandedEvents.push(event);
        } catch (error) {
          console.error('Error expanding recurring event:', error);
          expandedEvents.push(event); // Still include the base event
        }
      } else {
        expandedEvents.push(event);
      }
    }

    return res.json({ 
      status: 'success', 
      data: expandedEvents,
      count: expandedEvents.length 
    });
  } catch (error) {
    console.error('Error getting calendar events:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to retrieve calendar events', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Get a specific calendar event by ID
 * @route GET /api/calendar/events/:id
 */
exports.getEventById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const event = await CalendarEvent.findById(id)
      .populate('organizer', 'name email profileImage')
      .populate('calendar', 'name color')
      .populate('relatedTaskId', 'title dueDate status')
      .populate('attendees.user', 'name email profileImage')
      .populate('videoConference');
    
    if (!event) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Event not found' 
      });
    }

    // Check if user has access to this event's calendar
    const calendar = await Calendar.findById(event.calendar);
    const hasAccess = 
      calendar.isPublic || 
      calendar.owner.equals(req.user._id) || 
      calendar.subscribers.some(sub => sub.user.equals(req.user._id)) ||
      event.attendees.some(att => att.user.equals(req.user._id));

    if (!hasAccess) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You do not have access to this event' 
      });
    }

    return res.json({ 
      status: 'success', 
      data: event 
    });
  } catch (error) {
    console.error('Error getting calendar event:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to retrieve calendar event', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Create a new calendar event
 * @route POST /api/calendar/events
 */
exports.createEvent = async (req, res) => {
  try {
    const { 
      title, description, startTime, endTime, timezone, location, isAllDay, 
      type, meetingLink, isRecurring, rrule, recurringPattern, calendar: calendarId,
      attendees, reminders, relatedTaskId
    } = req.body;
    
    // Validate calendar access
    const calendar = await Calendar.findById(calendarId);
    if (!calendar) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Calendar not found' 
      });
    }
    
    // Check if user has write access to this calendar
    const hasWriteAccess = 
      calendar.owner.equals(req.user._id) || 
      calendar.subscribers.some(sub => 
        sub.user.equals(req.user._id) && 
        ['WRITE', 'ADMIN'].includes(sub.permissions)
      );
      
    if (!hasWriteAccess) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You do not have write access to this calendar' 
      });
    }

    // Create new event
    const newEvent = new CalendarEvent({
      title,
      description,
      startTime,
      endTime,
      timezone: timezone || 'UTC',
      location,
      isAllDay,
      type,
      meetingLink,
      isRecurring,
      rrule: isRecurring ? rrule : undefined,
      recurringPattern: isRecurring ? recurringPattern : undefined,
      calendar: calendarId,
      organizer: req.user._id,
      attendees: attendees ? attendees.map(userId => ({ user: userId })) : [],
      reminders: reminders || [],
      relatedTaskId
    });

    // Save the event
    await newEvent.save();

    // Add to calendar events list
    await calendar.addEvent(newEvent._id);
    
    // If there's a related task, update task with event ID
    if (relatedTaskId) {
      await Task.findByIdAndUpdate(relatedTaskId, { 
        $set: { calendarEvent: newEvent._id } 
      });
    }

    // Schedule reminders using BullMQ (will implement later)
    if (reminders && reminders.length > 0) {
      for (const reminder of reminders) {
        const jobId = await scheduleReminder(newEvent, reminder.type, reminder.minutes);
        
        // Update reminder with job ID
        await CalendarEvent.findByIdAndUpdate(
          newEvent._id,
          { $set: { 'reminders.$[elem].jobId': jobId } },
          { arrayFilters: [{ 'elem.type': reminder.type, 'elem.minutes': reminder.minutes }] }
        );
      }
    }

    // Populate fields for response
    const populatedEvent = await CalendarEvent.findById(newEvent._id)
      .populate('organizer', 'name email profileImage')
      .populate('calendar', 'name color')
      .populate('relatedTaskId', 'title dueDate status')
      .populate('attendees.user', 'name email profileImage');

    // Emit socket event
    req.io.to(`calendar:${calendarId}`).emit('calendar:event:created', populatedEvent);

    return res.status(201).json({ 
      status: 'success', 
      message: 'Event created successfully', 
      data: populatedEvent 
    });
  } catch (error) {
    console.error('Error creating calendar event:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to create calendar event', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Update an existing calendar event
 * @route PUT /api/calendar/events/:id
 */
exports.updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Find event and check permissions
    const event = await CalendarEvent.findById(id);
    
    if (!event) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Event not found' 
      });
    }
    
    // Check if user can edit this event
    const isOrganizer = event.organizer.equals(req.user._id);
    
    // Also check calendar permissions if not organizer
    let hasCalendarAccess = false;
    if (!isOrganizer) {
      const calendar = await Calendar.findById(event.calendar);
      hasCalendarAccess = 
        calendar.owner.equals(req.user._id) || 
        calendar.subscribers.some(sub => 
          sub.user.equals(req.user._id) && 
          ['WRITE', 'ADMIN'].includes(sub.permissions)
        );
    }
    
    if (!isOrganizer && !hasCalendarAccess) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You do not have permission to edit this event' 
      });
    }

    // Handle recurring event updates
    if (updateData.isRecurring !== undefined) {
      // If changing to recurring, require a recurrence pattern
      if (updateData.isRecurring && !updateData.rrule) {
        return res.status(400).json({
          status: 'error',
          message: 'Recurring events require an RRULE specification'
        });
      }
    }

    // Update related task if changed
    if (updateData.relatedTaskId && updateData.relatedTaskId !== event.relatedTaskId?.toString()) {
      // If there was a previous task, remove the reference
      if (event.relatedTaskId) {
        await Task.findByIdAndUpdate(event.relatedTaskId, { 
          $unset: { calendarEvent: "" } 
        });
      }
      
      // Update the new task with the event reference
      await Task.findByIdAndUpdate(updateData.relatedTaskId, { 
        $set: { calendarEvent: event._id } 
      });
    }

    // Handle reminders updates
    if (updateData.reminders) {
      // TODO: We'll implement reminder job updates when we build the reminder service
    }

    // Update the event
    Object.assign(event, updateData);
    await event.save();

    // Populate the response
    const updatedEvent = await CalendarEvent.findById(id)
      .populate('organizer', 'name email profileImage')
      .populate('calendar', 'name color')
      .populate('relatedTaskId', 'title dueDate status')
      .populate('attendees.user', 'name email profileImage');
    
    // Emit socket event for realtime updates
    req.io.to(`calendar:${event.calendar}`).emit('calendar:event:updated', updatedEvent);

    return res.json({ 
      status: 'success', 
      message: 'Event updated successfully', 
      data: updatedEvent 
    });
  } catch (error) {
    console.error('Error updating calendar event:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to update calendar event', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Delete a calendar event
 * @route DELETE /api/calendar/events/:id
 */
exports.deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find the event
    const event = await CalendarEvent.findById(id);
    
    if (!event) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Event not found' 
      });
    }
    
    // Check if user can delete this event
    const isOrganizer = event.organizer.equals(req.user._id);
    
    // Also check calendar permissions if not organizer
    let hasCalendarAccess = false;
    if (!isOrganizer) {
      const calendar = await Calendar.findById(event.calendar);
      hasCalendarAccess = 
        calendar.owner.equals(req.user._id) || 
        calendar.subscribers.some(sub => 
          sub.user.equals(req.user._id) && 
          sub.permissions === 'ADMIN'
        );
    }
    
    if (!isOrganizer && !hasCalendarAccess) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You do not have permission to delete this event' 
      });
    }

    // If there's a related task, remove the reference
    if (event.relatedTaskId) {
      await Task.findByIdAndUpdate(event.relatedTaskId, { 
        $unset: { calendarEvent: "" } 
      });
    }

    // Remove from calendar events list
    await Calendar.findByIdAndUpdate(event.calendar, {
      $pull: { events: event._id }
    });
    
    // TODO: Cancel reminder jobs when we implement the reminder service

    // Delete the event
    await CalendarEvent.findByIdAndDelete(id);
    
    // Emit socket event
    req.io.to(`calendar:${event.calendar}`).emit('calendar:event:deleted', {
      eventId: id,
      calendarId: event.calendar
    });

    return res.json({ 
      status: 'success', 
      message: 'Event deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting calendar event:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to delete calendar event', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Respond to an event invitation (RSVP)
 * @route PATCH /api/calendar/events/:id/respond
 */
exports.respondToEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, availability } = req.body;
    
    if (!['ACCEPTED', 'DECLINED', 'TENTATIVE'].includes(status)) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Invalid response status' 
      });
    }
    
    // Find the event
    const event = await CalendarEvent.findById(id);
    
    if (!event) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Event not found' 
      });
    }
    
    // Check if user is an attendee
    const attendeeIndex = event.attendees.findIndex(att => 
      att.user.toString() === req.user._id.toString()
    );
    
    if (attendeeIndex === -1) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You are not invited to this event' 
      });
    }
    
    // Update attendee status and availability
    event.attendees[attendeeIndex].status = status;
    event.attendees[attendeeIndex].respondedAt = new Date();
    
    if (availability && ['FREE', 'BUSY', 'TENTATIVE'].includes(availability)) {
      event.attendees[attendeeIndex].availability = availability;
    }
    
    await event.save();
    
    // Populate for response
    const updatedEvent = await CalendarEvent.findById(id)
      .populate('organizer', 'name email profileImage')
      .populate('calendar', 'name color')
      .populate('attendees.user', 'name email profileImage');
    
    // Emit socket event
    req.io.to(`calendar:${event.calendar}`).emit('calendar:event:response', {
      eventId: id,
      attendee: {
        userId: req.user._id,
        status,
        availability: event.attendees[attendeeIndex].availability,
        name: req.user.name,
        respondedAt: event.attendees[attendeeIndex].respondedAt
      }
    });

    return res.json({ 
      status: 'success', 
      message: 'Response recorded successfully', 
      data: updatedEvent 
    });
  } catch (error) {
    console.error('Error responding to event:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to respond to event', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Check free/busy status for users in a time range
 * @route GET /api/calendar/availability
 */
exports.checkAvailability = async (req, res) => {
  try {
    const { userIds, start, end, timezone = 'UTC' } = req.query;
    
    if (!start || !end || !userIds) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Missing required parameters: userIds, start, end' 
      });
    }
    
    // Parse the parameters
    const startDate = new Date(start);
    const endDate = new Date(end);
    const userIdArray = Array.isArray(userIds) ? userIds : [userIds];
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Invalid date format' 
      });
    }
    
    // Get all events for the users in the time range
    const events = await CalendarEvent.find({
      $and: [
        { startTime: { $lt: endDate } },
        { endTime: { $gt: startDate } },
        {
          $or: [
            { organizer: { $in: userIdArray } },
            { 'attendees.user': { $in: userIdArray } }
          ]
        }
      ]
    }).select('startTime endTime organizer attendees');
    
    // Format the results by user
    const availability = {};
    
    for (const userId of userIdArray) {
      const userEvents = events.filter(event => 
        event.organizer.toString() === userId.toString() || 
        event.attendees.some(att => 
          att.user.toString() === userId.toString() && 
          att.status !== 'DECLINED'
        )
      );
      
      // Convert to busy time slots
      const busySlots = userEvents.map(event => ({
        start: event.startTime,
        end: event.endTime
      }));
      
      // Get user info
      const user = await User.findById(userId).select('name email profileImage');
      
      availability[userId] = {
        user: user ? {
          _id: user._id,
          name: user.name,
          email: user.email,
          profileImage: user.profileImage
        } : { _id: userId },
        busy: busySlots
      };
    }

    return res.json({ 
      status: 'success', 
      data: availability
    });
  } catch (error) {
    console.error('Error checking availability:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to check availability', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Import events from an ICS file
 * @route POST /api/calendar/import
 */
exports.importEvents = async (req, res) => {
  try {
    const { calendarId, icsData } = req.body;
    
    if (!calendarId || !icsData) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Missing required parameters: calendarId, icsData' 
      });
    }
    
    // Validate calendar access
    const calendar = await Calendar.findById(calendarId);
    if (!calendar) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Calendar not found' 
      });
    }
    
    // Check if user has write access to this calendar
    const hasWriteAccess = 
      calendar.owner.equals(req.user._id) || 
      calendar.subscribers.some(sub => 
        sub.user.equals(req.user._id) && 
        ['WRITE', 'ADMIN'].includes(sub.permissions)
      );
      
    if (!hasWriteAccess) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You do not have write access to this calendar' 
      });
    }

    // Parse ICS data using our utility
    // This would be implemented in the icsParser utility
    const events = icsParser.parseICS(icsData);
    
    // Import events
    const importedEvents = [];
    const failedEvents = [];
    
    for (const eventData of events) {
      try {
        // Check if event already exists by externalId
        let existingEvent = null;
        if (eventData.uid) {
          existingEvent = await CalendarEvent.findOne({ externalId: eventData.uid });
        }
        
        if (existingEvent) {
          // Update existing event
          Object.assign(existingEvent, {
            title: eventData.summary || 'Imported Event',
            description: eventData.description || '',
            startTime: eventData.start,
            endTime: eventData.end,
            location: eventData.location || '',
            isRecurring: !!eventData.rrule,
            rrule: eventData.rrule,
            isAllDay: eventData.isAllDay || false
          });
          
          await existingEvent.save();
          importedEvents.push(existingEvent);
        } else {
          // Create new event
          const newEvent = new CalendarEvent({
            title: eventData.summary || 'Imported Event',
            description: eventData.description || '',
            startTime: eventData.start,
            endTime: eventData.end,
            timezone: eventData.timezone || 'UTC',
            location: eventData.location || '',
            isRecurring: !!eventData.rrule,
            rrule: eventData.rrule,
            isAllDay: eventData.isAllDay || false,
            calendar: calendarId,
            organizer: req.user._id,
            externalId: eventData.uid
          });
          
          await newEvent.save();
          await calendar.addEvent(newEvent._id);
          importedEvents.push(newEvent);
        }
      } catch (error) {
        console.error('Error importing event:', error);
        failedEvents.push({
          summary: eventData.summary,
          error: error.message
        });
      }
    }
    
    // Emit socket event
    if (importedEvents.length > 0) {
      req.io.to(`calendar:${calendarId}`).emit('calendar:events:imported', {
        count: importedEvents.length,
        calendarId
      });
    }

    return res.json({ 
      status: 'success', 
      message: `Imported ${importedEvents.length} events successfully${failedEvents.length ? `. Failed to import ${failedEvents.length} events.` : '.'}`, 
      data: {
        imported: importedEvents.length,
        failed: failedEvents.length,
        failedEvents: process.env.NODE_ENV === 'development' ? failedEvents : undefined
      }
    });
  } catch (error) {
    console.error('Error importing events:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to import events', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Export calendar events to ICS format
 * @route GET /api/calendar/export
 */
exports.exportEvents = async (req, res) => {
  try {
    const { calendarId, start, end } = req.query;
    
    if (!calendarId) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Calendar ID is required' 
      });
    }
    
    // Check calendar access
    const calendar = await Calendar.findById(calendarId);
    if (!calendar) {
      return res.status(404).json({ 
        status: 'error', 
        message: 'Calendar not found' 
      });
    }
    
    // Check if user can access this calendar
    const hasAccess = 
      calendar.isPublic || 
      calendar.owner.equals(req.user._id) || 
      calendar.subscribers.some(sub => sub.user.equals(req.user._id));
      
    if (!hasAccess) {
      return res.status(403).json({ 
        status: 'error', 
        message: 'You do not have access to this calendar' 
      });
    }

    // Build query
    const query = { calendar: calendarId };
    
    // Add date range if provided
    if (start && end) {
      const startDate = new Date(start);
      const endDate = new Date(end);
      
      if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
        query.startTime = { $gte: startDate };
        query.endTime = { $lte: endDate };
      }
    }

    // Get events
    const events = await CalendarEvent.find(query)
      .populate('organizer', 'name email')
      .populate('attendees.user', 'name email');
    
    // Generate ICS content
    // This would be implemented in the actual code
    const icsContent = icsParser.generateICS(events, calendar);
    
    // Return ICS data
    return res.json({
      status: 'success',
      data: {
        filename: `${calendar.name.replace(/\s+/g, '_')}_calendar.ics`,
        icsContent
      }
    });
  } catch (error) {
    console.error('Error exporting events:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: 'Failed to export events', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Sync with Google Calendar
 * Note: This is a simple placeholder. Full Google Calendar integration
 * would require OAuth2 authentication and more complex logic.
 * @route POST /api/calendar/google/sync
 */
exports.syncWithGoogle = async (req, res) => {
  // This would be implemented in a future version
  return res.status(501).json({ 
    status: 'error', 
    message: 'Google Calendar synchronization not implemented yet' 
  });
};