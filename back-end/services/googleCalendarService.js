const axios = require('axios');
const { google } = require('googleapis');
const { DateTime } = require('luxon');
const CalendarEvent = require('../models/CalendarEvent');
const User = require('../models/User');

class GoogleCalendarService {
  /**
   * Initialize Google Calendar API client
   * @param {string} accessToken - OAuth2 access token for the user
   * @returns {Object} - Google Calendar API client
   */
  static getCalendarClient(accessToken) {
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: accessToken });
    
    return google.calendar({
      version: 'v3',
      auth: oauth2Client
    });
  }

  /**
   * Push an event from our calendar to Google Calendar
   * @param {string} userId - The user ID
   * @param {string} eventId - The calendar event ID
   * @returns {Promise<Object>} - The created Google Calendar event
   */
  static async pushEventToGoogle(userId, eventId) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.googleAuth || !user.googleAuth.accessToken) {
        throw new Error('User not authenticated with Google Calendar');
      }
      
      // Get the calendar event
      const calendarEvent = await CalendarEvent.findById(eventId)
        .populate('attendees.user', 'email name')
        .populate('organizer', 'email name');
      
      if (!calendarEvent) {
        throw new Error('Calendar event not found');
      }
      
      // Format attendees for Google Calendar
      const attendees = calendarEvent.attendees.map(attendee => ({
        email: attendee.user.email,
        displayName: attendee.user.name,
        responseStatus: this.mapAttendeeStatus(attendee.status)
      }));
      
      // Add organizer to attendees if not already there
      if (calendarEvent.organizer && calendarEvent.organizer.email) {
        const organizerEmail = calendarEvent.organizer.email;
        if (!attendees.some(a => a.email === organizerEmail)) {
          attendees.push({
            email: organizerEmail,
            displayName: calendarEvent.organizer.name,
            responseStatus: 'accepted'
          });
        }
      }
      
      // Format event for Google Calendar
      const googleEvent = {
        summary: calendarEvent.title,
        description: calendarEvent.description || '',
        location: calendarEvent.location || '',
        start: {
          dateTime: calendarEvent.isAllDay 
            ? null 
            : new Date(calendarEvent.startTime).toISOString(),
          date: calendarEvent.isAllDay 
            ? DateTime.fromJSDate(new Date(calendarEvent.startTime)).toISODate() 
            : null
        },
        end: {
          dateTime: calendarEvent.isAllDay 
            ? null 
            : new Date(calendarEvent.endTime).toISOString(),
          date: calendarEvent.isAllDay 
            ? DateTime.fromJSDate(new Date(calendarEvent.endTime)).toISODate() 
            : null
        },
        attendees: attendees.length > 0 ? attendees : undefined,
        reminders: {
          useDefault: false,
          overrides: this.formatReminders(calendarEvent.reminders)
        }
      };
      
      // Add recurrence rule if applicable
      if (calendarEvent.rrule) {
        googleEvent.recurrence = [calendarEvent.rrule];
      }
      
      // Get the calendar client
      const calendar = this.getCalendarClient(user.googleAuth.accessToken);
      
      // Check if event already has a Google Calendar ID
      let response;
      if (calendarEvent.googleCalendarId) {
        response = await calendar.events.update({
          calendarId: 'primary',
          eventId: calendarEvent.googleCalendarId,
          requestBody: googleEvent
        });
      } else {
        response = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: googleEvent
        });
        
        // Store the Google Calendar event ID
        await CalendarEvent.findByIdAndUpdate(eventId, {
          googleCalendarId: response.data.id
        });
      }
      
      return response.data;
    } catch (error) {
      console.error('Error pushing event to Google Calendar:', error);
      throw error;
    }
  }

  /**
   * Pull events from Google Calendar
   * @param {string} userId - The user ID
   * @param {Date} startDate - Start date for event range
   * @param {Date} endDate - End date for event range
   * @returns {Promise<Array>} - The imported events
   */
  static async pullEventsFromGoogle(userId, startDate, endDate) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.googleAuth || !user.googleAuth.accessToken) {
        throw new Error('User not authenticated with Google Calendar');
      }
      
      // Get the calendar client
      const calendar = this.getCalendarClient(user.googleAuth.accessToken);
      
      // Format date range
      const timeMin = startDate.toISOString();
      const timeMax = endDate.toISOString();
      
      // Get events from Google Calendar
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin,
        timeMax,
        singleEvents: true,
        orderBy: 'startTime'
      });
      
      const googleEvents = response.data.items;
      const importedEvents = [];
      
      // Process each event
      for (const googleEvent of googleEvents) {
        // Skip events that are already in our system
        const existingEvent = await CalendarEvent.findOne({ googleCalendarId: googleEvent.id });
        if (existingEvent) {
          // Update existing event
          const updatedEvent = await this.updateEventFromGoogle(existingEvent._id, googleEvent, user);
          importedEvents.push(updatedEvent);
          continue;
        }
        
        // Create new event
        const newEvent = await this.createEventFromGoogle(googleEvent, user);
        importedEvents.push(newEvent);
      }
      
      return importedEvents;
    } catch (error) {
      console.error('Error pulling events from Google Calendar:', error);
      throw error;
    }
  }

  /**
   * Create a new event from Google Calendar data
   * @param {Object} googleEvent - The Google Calendar event
   * @param {Object} user - The user
   * @returns {Promise<Object>} - The created event
   */
  static async createEventFromGoogle(googleEvent, user) {
    try {
      // Parse start and end times
      const startTime = googleEvent.start.dateTime 
        ? new Date(googleEvent.start.dateTime) 
        : new Date(`${googleEvent.start.date}T00:00:00.000Z`);
      
      const endTime = googleEvent.end.dateTime 
        ? new Date(googleEvent.end.dateTime) 
        : new Date(`${googleEvent.end.date}T23:59:59.999Z`);
      
      // Determine if it's an all-day event
      const isAllDay = !googleEvent.start.dateTime;
      
      // Format attendees
      const attendees = (googleEvent.attendees || []).map(attendee => ({
        user: null,
        email: attendee.email,
        name: attendee.displayName || attendee.email,
        status: this.mapGoogleAttendeeStatus(attendee.responseStatus)
      }));
      
      // Create the event
      const newEvent = new CalendarEvent({
        title: googleEvent.summary || 'No Title',
        description: googleEvent.description || '',
        startTime,
        endTime,
        isAllDay,
        location: googleEvent.location || '',
        organizer: user._id,
        attendees,
        sourceType: 'GOOGLE_CALENDAR',
        googleCalendarId: googleEvent.id,
        rrule: googleEvent.recurrence ? googleEvent.recurrence[0] : null,
        reminders: this.parseGoogleReminders(googleEvent.reminders)
      });
      
      await newEvent.save();
      return newEvent;
    } catch (error) {
      console.error('Error creating event from Google Calendar:', error);
      throw error;
    }
  }

  /**
   * Update an existing event with Google Calendar data
   * @param {string} eventId - The event ID
   * @param {Object} googleEvent - The Google Calendar event
   * @param {Object} user - The user
   * @returns {Promise<Object>} - The updated event
   */
  static async updateEventFromGoogle(eventId, googleEvent, user) {
    try {
      // Parse start and end times
      const startTime = googleEvent.start.dateTime 
        ? new Date(googleEvent.start.dateTime) 
        : new Date(`${googleEvent.start.date}T00:00:00.000Z`);
      
      const endTime = googleEvent.end.dateTime 
        ? new Date(googleEvent.end.dateTime) 
        : new Date(`${googleEvent.end.date}T23:59:59.999Z`);
      
      // Determine if it's an all-day event
      const isAllDay = !googleEvent.start.dateTime;
      
      // Format attendees
      const attendees = (googleEvent.attendees || []).map(attendee => ({
        user: null,
        email: attendee.email,
        name: attendee.displayName || attendee.email,
        status: this.mapGoogleAttendeeStatus(attendee.responseStatus)
      }));
      
      // Update the event
      const updatedEvent = await CalendarEvent.findByIdAndUpdate(
        eventId,
        {
          title: googleEvent.summary || 'No Title',
          description: googleEvent.description || '',
          startTime,
          endTime,
          isAllDay,
          location: googleEvent.location || '',
          attendees,
          rrule: googleEvent.recurrence ? googleEvent.recurrence[0] : null,
          reminders: this.parseGoogleReminders(googleEvent.reminders),
          lastSyncedAt: new Date()
        },
        { new: true }
      );
      
      return updatedEvent;
    } catch (error) {
      console.error('Error updating event from Google Calendar:', error);
      throw error;
    }
  }

  /**
   * Delete an event from Google Calendar
   * @param {string} userId - The user ID
   * @param {string} eventId - The event ID
   * @returns {Promise<boolean>} - Success status
   */
  static async deleteEventFromGoogle(userId, eventId) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.googleAuth || !user.googleAuth.accessToken) {
        throw new Error('User not authenticated with Google Calendar');
      }
      
      const calendarEvent = await CalendarEvent.findById(eventId);
      if (!calendarEvent || !calendarEvent.googleCalendarId) {
        throw new Error('Event not synced with Google Calendar');
      }
      
      // Get the calendar client
      const calendar = this.getCalendarClient(user.googleAuth.accessToken);
      
      // Delete the event
      await calendar.events.delete({
        calendarId: 'primary',
        eventId: calendarEvent.googleCalendarId
      });
      
      return true;
    } catch (error) {
      console.error('Error deleting event from Google Calendar:', error);
      throw error;
    }
  }

  /**
   * Map attendee status to Google Calendar format
   * @param {string} status - Our system attendee status
   * @returns {string} - Google Calendar attendee status
   */
  static mapAttendeeStatus(status) {
    const statusMap = {
      'PENDING': 'needsAction',
      'ACCEPTED': 'accepted',
      'DECLINED': 'declined',
      'TENTATIVE': 'tentative'
    };
    
    return statusMap[status] || 'needsAction';
  }

  /**
   * Map Google Calendar attendee status to our format
   * @param {string} status - Google Calendar attendee status
   * @returns {string} - Our system attendee status
   */
  static mapGoogleAttendeeStatus(status) {
    const statusMap = {
      'needsAction': 'PENDING',
      'accepted': 'ACCEPTED',
      'declined': 'DECLINED',
      'tentative': 'TENTATIVE'
    };
    
    return statusMap[status] || 'PENDING';
  }

  /**
   * Format reminders for Google Calendar
   * @param {Array} reminders - Our system reminders
   * @returns {Array} - Google Calendar reminder overrides
   */
  static formatReminders(reminders) {
    if (!reminders || !reminders.length) {
      return [{ method: 'popup', minutes: 10 }];
    }
    
    return reminders.map(reminder => ({
      method: reminder.type === 'EMAIL' ? 'email' : 'popup',
      minutes: reminder.minutes || 10
    }));
  }

  /**
   * Parse Google Calendar reminders into our format
   * @param {Object} googleReminders - Google Calendar reminders
   * @returns {Array} - Our system reminders
   */
  static parseGoogleReminders(googleReminders) {
    if (!googleReminders || !googleReminders.overrides) {
      return [{ type: 'NOTIFICATION', minutes: 15 }];
    }
    
    return googleReminders.overrides.map(override => ({
      type: override.method === 'email' ? 'EMAIL' : 'NOTIFICATION',
      minutes: override.minutes || 15
    }));
  }

  /**
   * Authenticate user with Google Calendar
   * @param {string} userId - The user ID
   * @param {string} authCode - The authorization code
   * @returns {Promise<Object>} - The authentication result
   */
  static async authenticateWithGoogle(userId, authCode) {
    try {
      // Create OAuth client
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
      );
      
      // Exchange auth code for tokens
      const { tokens } = await oauth2Client.getToken(authCode);
      
      // Update user with tokens
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          'googleAuth.accessToken': tokens.access_token,
          'googleAuth.refreshToken': tokens.refresh_token,
          'googleAuth.expiresAt': new Date(Date.now() + tokens.expires_in * 1000),
          'googleAuth.connected': true
        },
        { new: true }
      );
      
      return {
        success: true,
        user: updatedUser
      };
    } catch (error) {
      console.error('Error authenticating with Google Calendar:', error);
      throw error;
    }
  }

  /**
   * Refresh Google access token if expired
   * @param {string} userId - The user ID
   * @returns {Promise<string>} - The new access token
   */
  static async refreshAccessTokenIfNeeded(userId) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.googleAuth || !user.googleAuth.refreshToken) {
        throw new Error('User not authenticated with Google');
      }
      
      // Check if token is expired or about to expire
      const now = new Date();
      const tokenExpiresAt = new Date(user.googleAuth.expiresAt);
      const fiveMinutes = 5 * 60 * 1000;
      
      if (tokenExpiresAt && tokenExpiresAt.getTime() - now.getTime() > fiveMinutes) {
        // Token is still valid
        return user.googleAuth.accessToken;
      }
      
      // Token is expired or about to expire, refresh it
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
      );
      
      oauth2Client.setCredentials({
        refresh_token: user.googleAuth.refreshToken
      });
      
      const { credentials } = await oauth2Client.refreshAccessToken();
      
      // Update user with new tokens
      await User.findByIdAndUpdate(
        userId,
        {
          'googleAuth.accessToken': credentials.access_token,
          'googleAuth.expiresAt': new Date(Date.now() + credentials.expires_in * 1000)
        }
      );
      
      return credentials.access_token;
    } catch (error) {
      console.error('Error refreshing Google access token:', error);
      throw error;
    }
  }
}

module.exports = GoogleCalendarService;