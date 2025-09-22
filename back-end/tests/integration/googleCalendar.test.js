const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../server');
const User = require('../../models/User');
const CalendarEvent = require('../../models/CalendarEvent');
const GoogleCalendarService = require('../../services/googleCalendarService');

// Mock Google Calendar API
jest.mock('googleapis', () => {
  const mockCalendarApi = {
    events: {
      list: jest.fn(() => Promise.resolve({ 
        data: { items: [
          {
            id: 'google-event-1',
            summary: 'Google Event 1',
            description: 'Test description',
            start: { dateTime: '2023-09-16T10:00:00Z' },
            end: { dateTime: '2023-09-16T11:00:00Z' },
            attendees: [
              { email: 'user1@example.com', displayName: 'User 1', responseStatus: 'accepted' }
            ]
          }
        ]} 
      })),
      insert: jest.fn(() => Promise.resolve({ data: { id: 'new-google-event-id' } })),
      update: jest.fn(() => Promise.resolve({ data: { id: 'google-event-1' } })),
      delete: jest.fn(() => Promise.resolve({}))
    }
  };
  
  return {
    google: {
      auth: {
        OAuth2: jest.fn().mockImplementation(() => ({
          setCredentials: jest.fn(),
          generateAuthUrl: jest.fn().mockReturnValue('https://example.com/auth'),
          getToken: jest.fn().mockResolvedValue({ 
            tokens: { 
              access_token: 'mock-access-token', 
              refresh_token: 'mock-refresh-token',
              expires_in: 3600
            } 
          }),
          refreshAccessToken: jest.fn().mockResolvedValue({ 
            credentials: { 
              access_token: 'mock-refreshed-token', 
              expires_in: 3600 
            } 
          })
        }))
      },
      calendar: jest.fn().mockReturnValue(mockCalendarApi)
    }
  };
});

describe('Google Calendar Integration Tests', () => {
  let mongoServer;
  let testUser;
  let testEvent;
  let token;
  
  beforeAll(async () => {
    // Set up MongoDB Memory Server
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    
    // Create test user with Google auth
    testUser = await User.create({
      username: 'testuser',
      email: 'testuser@example.com',
      password: 'password123',
      firstName: 'Test',
      lastName: 'User',
      googleAuth: {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
        connected: true,
        lastSynced: new Date()
      }
    });
    
    // Create test event
    testEvent = await CalendarEvent.create({
      title: 'Test Event',
      description: 'Test Description',
      startTime: new Date('2023-09-16T10:00:00Z'),
      endTime: new Date('2023-09-16T11:00:00Z'),
      organizer: testUser._id,
      type: 'MEETING'
    });
    
    // Mock authentication for API requests
    token = 'test-token';
    jest.spyOn(require('../../middleware/authMiddleware'), 'protect')
      .mockImplementation((req, res, next) => {
        req.user = { id: testUser._id };
        next();
      });
  });
  
  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });
  
  describe('Google Calendar Authentication', () => {
    it('should generate an auth URL for Google Calendar', async () => {
      const res = await request(app)
        .get('/api/v1/google/calendar/auth')
        .set('Authorization', `Bearer ${token}`);
      
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.authUrl).toBe('https://example.com/auth');
    });
    
    it('should handle Google Calendar callback', async () => {
      const spy = jest.spyOn(GoogleCalendarService, 'authenticateWithGoogle')
        .mockResolvedValue({ success: true, user: testUser });
      
      const res = await request(app)
        .get('/api/v1/google/calendar/callback')
        .query({ code: 'test-auth-code', state: testUser._id.toString() });
      
      expect(spy).toHaveBeenCalledWith(testUser._id.toString(), 'test-auth-code');
      expect(res.statusCode).toBe(302); // Redirect
      expect(res.headers.location).toContain('googleAuth=success');
    });
    
    it('should check Google Calendar connection status', async () => {
      const res = await request(app)
        .get('/api/v1/google/calendar/status')
        .set('Authorization', `Bearer ${token}`);
      
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.connected).toBe(true);
    });
  });
  
  describe('Google Calendar Synchronization', () => {
    it('should sync events from Google Calendar', async () => {
      const spy = jest.spyOn(GoogleCalendarService, 'pullEventsFromGoogle')
        .mockResolvedValue([{
          _id: 'imported-event-1',
          title: 'Google Event 1',
          startTime: new Date('2023-09-16T10:00:00Z'),
          endTime: new Date('2023-09-16T11:00:00Z'),
          googleCalendarId: 'google-event-1'
        }]);
      
      const res = await request(app)
        .post('/api/v1/google/calendar/sync')
        .set('Authorization', `Bearer ${token}`)
        .send({
          startDate: '2023-09-01T00:00:00Z',
          endDate: '2023-09-30T23:59:59Z'
        });
      
      expect(spy).toHaveBeenCalledWith(
        testUser._id.toString(), 
        expect.any(Date), 
        expect.any(Date)
      );
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.imported).toBe(1);
    });
    
    it('should push an event to Google Calendar', async () => {
      const spy = jest.spyOn(GoogleCalendarService, 'pushEventToGoogle')
        .mockResolvedValue({
          id: 'new-google-event-id',
          summary: 'Test Event',
          description: 'Test Description'
        });
      
      const res = await request(app)
        .post(`/api/v1/google/calendar/events/${testEvent._id}/push`)
        .set('Authorization', `Bearer ${token}`);
      
      expect(spy).toHaveBeenCalledWith(testUser._id.toString(), testEvent._id.toString());
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.googleEvent.id).toBe('new-google-event-id');
    });
    
    it('should delete an event from Google Calendar', async () => {
      // Update test event with a Google Calendar ID
      await CalendarEvent.findByIdAndUpdate(testEvent._id, {
        googleCalendarId: 'google-event-1'
      });
      
      const spy = jest.spyOn(GoogleCalendarService, 'deleteEventFromGoogle')
        .mockResolvedValue(true);
      
      const res = await request(app)
        .delete(`/api/v1/google/calendar/events/${testEvent._id}`)
        .set('Authorization', `Bearer ${token}`);
      
      expect(spy).toHaveBeenCalledWith(testUser._id.toString(), testEvent._id.toString());
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
    });
  });
  
  describe('Google Calendar Disconnection', () => {
    it('should disconnect Google Calendar integration', async () => {
      const res = await request(app)
        .delete('/api/v1/google/calendar/disconnect')
        .set('Authorization', `Bearer ${token}`);
      
      expect(res.statusCode).toBe(200);
      
      // Verify user's Google auth was removed
      const updatedUser = await User.findById(testUser._id);
      expect(updatedUser.googleAuth).toBeUndefined();
    });
  });
});