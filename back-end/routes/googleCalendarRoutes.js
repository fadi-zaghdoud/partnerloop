const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const GoogleCalendarService = require('../services/googleCalendarService');

/**
 * @route   GET /api/v1/google/calendar/auth
 * @desc    Get Google Calendar authentication URL
 * @access  Private
 */
router.get('/auth', protect, (req, res) => {
  try {
    const { google } = require('googleapis');
    
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );
    
    const scopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events'
    ];
    
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent',
      state: req.user.id // Pass user ID as state for verification on callback
    });
    
    res.status(200).json({
      status: 'success',
      data: { authUrl }
    });
  } catch (error) {
    console.error('Error generating Google auth URL:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to generate Google authentication URL'
    });
  }
});

/**
 * @route   GET /api/v1/google/calendar/callback
 * @desc    Handle Google Calendar authentication callback
 * @access  Public (but verifies state parameter)
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state } = req.query;
    
    if (!code || !state) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing authorization code or state'
      });
    }
    
    // Authenticate with Google
    const result = await GoogleCalendarService.authenticateWithGoogle(state, code);
    
    // Redirect to frontend with success message
    res.redirect(`${process.env.FRONTEND_URL}/calendar?googleAuth=success`);
  } catch (error) {
    console.error('Error handling Google auth callback:', error);
    res.redirect(`${process.env.FRONTEND_URL}/calendar?googleAuth=error`);
  }
});

/**
 * @route   POST /api/v1/google/calendar/sync
 * @desc    Synchronize events with Google Calendar
 * @access  Private
 */
router.post('/sync', protect, async (req, res) => {
  try {
    const { startDate, endDate } = req.body;
    const userId = req.user.id;
    
    // Validate inputs
    if (!startDate || !endDate) {
      return res.status(400).json({
        status: 'error',
        message: 'Start and end dates are required'
      });
    }
    
    // Parse dates
    const parsedStartDate = new Date(startDate);
    const parsedEndDate = new Date(endDate);
    
    // Pull events from Google Calendar
    const importedEvents = await GoogleCalendarService.pullEventsFromGoogle(
      userId,
      parsedStartDate,
      parsedEndDate
    );
    
    res.status(200).json({
      status: 'success',
      data: {
        imported: importedEvents.length,
        events: importedEvents
      }
    });
  } catch (error) {
    console.error('Error synchronizing with Google Calendar:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to synchronize with Google Calendar'
    });
  }
});

/**
 * @route   POST /api/v1/google/calendar/events/:eventId/push
 * @desc    Push an event to Google Calendar
 * @access  Private
 */
router.post('/events/:eventId/push', protect, async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.id;
    
    // Push event to Google Calendar
    const googleEvent = await GoogleCalendarService.pushEventToGoogle(userId, eventId);
    
    res.status(200).json({
      status: 'success',
      data: { googleEvent }
    });
  } catch (error) {
    console.error('Error pushing event to Google Calendar:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to push event to Google Calendar'
    });
  }
});

/**
 * @route   DELETE /api/v1/google/calendar/events/:eventId
 * @desc    Delete an event from Google Calendar
 * @access  Private
 */
router.delete('/events/:eventId', protect, async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.id;
    
    // Delete event from Google Calendar
    await GoogleCalendarService.deleteEventFromGoogle(userId, eventId);
    
    res.status(200).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    console.error('Error deleting event from Google Calendar:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete event from Google Calendar'
    });
  }
});

/**
 * @route   GET /api/v1/google/calendar/status
 * @desc    Check Google Calendar connection status
 * @access  Private
 */
router.get('/status', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get user with Google auth details
    const User = require('../models/User');
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }
    
    // Check if user is connected to Google Calendar
    const isConnected = !!(user.googleAuth && user.googleAuth.connected);
    
    res.status(200).json({
      status: 'success',
      data: {
        connected: isConnected,
        lastSynced: user.googleAuth ? user.googleAuth.lastSynced : null
      }
    });
  } catch (error) {
    console.error('Error checking Google Calendar status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to check Google Calendar status'
    });
  }
});

/**
 * @route   DELETE /api/v1/google/calendar/disconnect
 * @desc    Disconnect from Google Calendar
 * @access  Private
 */
router.delete('/disconnect', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Update user to remove Google auth details
    const User = require('../models/User');
    await User.findByIdAndUpdate(
      userId,
      {
        $unset: { googleAuth: 1 }
      }
    );
    
    res.status(200).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    console.error('Error disconnecting from Google Calendar:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to disconnect from Google Calendar'
    });
  }
});

module.exports = router;