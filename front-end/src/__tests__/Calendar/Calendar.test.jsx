import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { CalendarProvider } from '../../contexts/CalendarContext';
import Calendar from '../../components/Calendar/Calendar';

// Mock dependencies
jest.mock('socket.io-client', () => {
  const emit = jest.fn();
  const on = jest.fn();
  const off = jest.fn();
  
  return {
    io: jest.fn(() => ({
      emit,
      on,
      off,
      connect: jest.fn(),
      disconnect: jest.fn()
    }))
  };
});

jest.mock('axios');

// Mock react-big-calendar to avoid DOM issues in testing
jest.mock('react-big-calendar', () => {
  return {
    momentLocalizer: jest.fn(() => ({})),
    Calendar: jest.fn(props => (
      <div data-testid="mock-big-calendar">
        <button 
          data-testid="calendar-day-cell" 
          onClick={() => props.onSelectSlot({ start: new Date(), end: new Date() })}
        >
          Day Cell
        </button>
        <button 
          data-testid="calendar-event" 
          onClick={() => props.onSelectEvent({
            id: 'test-event-1',
            title: 'Test Event',
            start: new Date(),
            end: new Date(),
            type: 'MEETING',
            sourceType: 'CALENDAR',
            extendedProps: {}
          })}
        >
          Event
        </button>
      </div>
    ))
  };
});

// Create mock store
const middlewares = [thunk];
const mockStore = configureMockStore(middlewares);

describe('Calendar Component', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      auth: { user: { id: 'user-1', name: 'Test User' } },
      projects: { project: { _id: 'project-1', name: 'Test Project' } }
    });
  });

  it('renders without crashing', () => {
    render(
      <Provider store={store}>
        <CalendarProvider>
          <Calendar />
        </CalendarProvider>
      </Provider>
    );
    
    expect(screen.getByText('New Event')).toBeInTheDocument();
  });

  it('opens event drawer when new event button is clicked', async () => {
    render(
      <Provider store={store}>
        <CalendarProvider>
          <Calendar />
        </CalendarProvider>
      </Provider>
    );
    
    fireEvent.click(screen.getByText('New Event'));
    
    // Wait for the drawer to appear
    await waitFor(() => {
      expect(screen.getByText('Create New Event')).toBeInTheDocument();
    });
  });

  it('opens event drawer when clicking on a calendar day', async () => {
    render(
      <Provider store={store}>
        <CalendarProvider>
          <Calendar />
        </CalendarProvider>
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('calendar-day-cell'));
    
    // Wait for the drawer to appear
    await waitFor(() => {
      expect(screen.getByText('Create New Event')).toBeInTheDocument();
    });
  });

  it('opens event drawer in edit mode when clicking on an existing event', async () => {
    render(
      <Provider store={store}>
        <CalendarProvider>
          <Calendar />
        </CalendarProvider>
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('calendar-event'));
    
    // Wait for the drawer to appear in edit mode
    await waitFor(() => {
      expect(screen.getByText('Edit Event')).toBeInTheDocument();
    });
  });
});