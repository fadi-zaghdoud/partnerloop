import React from 'react';
import { render, act, renderHook } from '@testing-library/react';
import '@testing-library/jest-dom';
import { CalendarProvider, useCalendar } from '../../contexts/CalendarContext';

// Mock axios
jest.mock('axios', () => ({
  get: jest.fn(() => Promise.resolve({ 
    data: { 
      status: 'success', 
      data: { 
        events: [
          { 
            _id: 'event1',
            title: 'Test Event 1',
            startTime: '2023-09-16T10:00:00Z',
            endTime: '2023-09-16T11:00:00Z',
            type: 'MEETING'
          },
          { 
            _id: 'event2',
            title: 'Test Event 2',
            startTime: '2023-09-17T10:00:00Z',
            endTime: '2023-09-17T11:00:00Z',
            type: 'TASK'
          }
        ],
        calendars: [
          { _id: 'cal1', name: 'Calendar 1', color: '#ff0000' }
        ]
      } 
    } 
  })),
  post: jest.fn(() => Promise.resolve({ 
    data: { 
      status: 'success', 
      data: { 
        event: { 
          _id: 'new-event',
          title: 'New Event',
          startTime: '2023-09-18T10:00:00Z',
          endTime: '2023-09-18T11:00:00Z',
          type: 'MEETING'
        }
      } 
    } 
  })),
  put: jest.fn(() => Promise.resolve({ 
    data: { 
      status: 'success', 
      data: { 
        event: { 
          _id: 'event1',
          title: 'Updated Event',
          startTime: '2023-09-16T10:00:00Z',
          endTime: '2023-09-16T11:00:00Z',
          type: 'MEETING'
        }
      } 
    } 
  })),
  delete: jest.fn(() => Promise.resolve({ data: { status: 'success' } }))
}));

// Mock socket.io-client
jest.mock('socket.io-client', () => {
  const mockSocket = {
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn()
  };
  
  return {
    io: jest.fn(() => mockSocket),
    mockSocket
  };
});

describe('CalendarContext', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('initializes with default state', async () => {
    const { result } = renderHook(() => useCalendar(), {
      wrapper: ({ children }) => (
        <CalendarProvider>{children}</CalendarProvider>
      ),
    });

    expect(result.current.events).toEqual([]);
    expect(result.current.calendars).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.viewMode).toBe('month');
  });

  it('fetches events on mount', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useCalendar(), {
      wrapper: ({ children }) => (
        <CalendarProvider>{children}</CalendarProvider>
      ),
    });

    await act(async () => {
      // Initial loading state
      expect(result.current.isLoading).toBe(true);
      
      // Wait for the fetch to complete
      await waitForNextUpdate();
      
      // Check the state after the fetch
      expect(result.current.isLoading).toBe(false);
      expect(result.current.events.length).toBe(2);
      expect(result.current.calendars.length).toBe(1);
    });
  });

  it('creates a new event', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useCalendar(), {
      wrapper: ({ children }) => (
        <CalendarProvider>{children}</CalendarProvider>
      ),
    });

    // Wait for initial fetch to complete
    await act(async () => {
      await waitForNextUpdate();
    });

    const newEvent = {
      title: 'New Event',
      startTime: new Date('2023-09-18T10:00:00Z'),
      endTime: new Date('2023-09-18T11:00:00Z'),
      type: 'MEETING'
    };

    await act(async () => {
      // Create the event
      const createdEvent = await result.current.createEvent(newEvent);
      
      // Check that the created event was returned
      expect(createdEvent._id).toBe('new-event');
      expect(createdEvent.title).toBe('New Event');
      
      // Check that the events array was updated
      expect(result.current.events.length).toBe(3);
      expect(result.current.events.some(e => e._id === 'new-event')).toBe(true);
    });
  });

  it('updates an existing event', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useCalendar(), {
      wrapper: ({ children }) => (
        <CalendarProvider>{children}</CalendarProvider>
      ),
    });

    // Wait for initial fetch to complete
    await act(async () => {
      await waitForNextUpdate();
    });

    const updatedEvent = {
      _id: 'event1',
      title: 'Updated Event',
      startTime: new Date('2023-09-16T10:00:00Z'),
      endTime: new Date('2023-09-16T11:00:00Z'),
      type: 'MEETING'
    };

    await act(async () => {
      // Update the event
      const eventAfterUpdate = await result.current.updateEvent('event1', updatedEvent);
      
      // Check that the updated event was returned
      expect(eventAfterUpdate.title).toBe('Updated Event');
      
      // Check that the events array was updated
      const eventInState = result.current.events.find(e => e._id === 'event1');
      expect(eventInState.title).toBe('Updated Event');
    });
  });

  it('deletes an event', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useCalendar(), {
      wrapper: ({ children }) => (
        <CalendarProvider>{children}</CalendarProvider>
      ),
    });

    // Wait for initial fetch to complete
    await act(async () => {
      await waitForNextUpdate();
    });

    const initialEventCount = result.current.events.length;

    await act(async () => {
      // Delete the event
      await result.current.deleteEvent('event1');
      
      // Check that the events array was updated
      expect(result.current.events.length).toBe(initialEventCount - 1);
      expect(result.current.events.some(e => e._id === 'event1')).toBe(false);
    });
  });

  it('filters events correctly', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useCalendar(), {
      wrapper: ({ children }) => (
        <CalendarProvider>{children}</CalendarProvider>
      ),
    });

    // Wait for initial fetch to complete
    await act(async () => {
      await waitForNextUpdate();
    });

    await act(async () => {
      // Update filter to show only MEETING type events
      result.current.updateFilterTypes({ MEETING: true, TASK: false });
      
      // Get filtered events
      const filteredEvents = result.current.getFilteredEvents();
      
      // Should only have events of type MEETING
      expect(filteredEvents.length).toBe(1);
      expect(filteredEvents[0]._id).toBe('event1');
    });
  });
});