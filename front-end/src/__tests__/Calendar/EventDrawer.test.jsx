import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import EventDrawer from '../../components/Calendar/EventDrawer';

// Mock axios
jest.mock('axios', () => ({
  get: jest.fn(() => Promise.resolve({ 
    data: { 
      status: 'success', 
      data: { 
        users: [
          { _id: 'user1', name: 'User 1', email: 'user1@example.com' },
          { _id: 'user2', name: 'User 2', email: 'user2@example.com' }
        ],
        tasks: [
          { _id: 'task1', title: 'Task 1', status: 'TODO', dueAt: '2023-09-17T10:00:00Z' },
          { _id: 'task2', title: 'Task 2', status: 'IN_PROGRESS', dueAt: '2023-09-18T10:00:00Z' }
        ],
        calendars: [
          { _id: 'cal1', name: 'Calendar 1', color: '#ff0000' },
          { _id: 'cal2', name: 'Calendar 2', color: '#00ff00' }
        ]
      } 
    } 
  })),
  post: jest.fn(() => Promise.resolve({ data: { status: 'success', data: {} } })),
  put: jest.fn(() => Promise.resolve({ data: { status: 'success', data: {} } })),
  delete: jest.fn(() => Promise.resolve({ data: { status: 'success', data: {} } }))
}));

// Mock react-datepicker to avoid DOM issues
jest.mock('react-datepicker', () => {
  const MockDatePicker = jest.fn(({ selected, onChange }) => (
    <input 
      data-testid="mock-datepicker" 
      value={selected ? selected.toISOString() : ''} 
      onChange={(e) => onChange(new Date(e.target.value))}
    />
  ));
  MockDatePicker.registerLocale = jest.fn();
  return MockDatePicker;
});

// Mock react-select
jest.mock('react-select', () => {
  return jest.fn(({ options, value, onChange, placeholder }) => (
    <select 
      data-testid="mock-select"
      value={value ? value.value : ''}
      onChange={(e) => {
        const selectedOption = options.find(opt => opt.value === e.target.value);
        onChange(selectedOption);
      }}
    >
      <option value="">{placeholder}</option>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ));
});

// Create mock store
const middlewares = [thunk];
const mockStore = configureMockStore(middlewares);

describe('EventDrawer Component', () => {
  let store;
  const mockEvent = {
    _id: 'event1',
    title: 'Test Event',
    startTime: new Date('2023-09-16T10:00:00Z'),
    endTime: new Date('2023-09-16T11:00:00Z'),
    isAllDay: false,
    description: 'Test description',
    type: 'MEETING',
    calendar: 'cal1',
    attendees: [
      { user: { _id: 'user1', name: 'User 1' }, status: 'ACCEPTED' }
    ],
    reminders: [
      { type: 'NOTIFICATION', minutes: 15 }
    ],
    location: 'Test Location'
  };

  const mockOnSave = jest.fn();
  const mockOnDelete = jest.fn();
  const mockOnHide = jest.fn();

  beforeEach(() => {
    store = mockStore({
      auth: { user: { id: 'user1', name: 'Test User' } },
      projects: { project: { _id: 'project1', name: 'Test Project' } }
    });
  });

  it('renders create mode correctly', async () => {
    render(
      <Provider store={store}>
        <EventDrawer 
          show={true} 
          onHide={mockOnHide} 
          event={{
            startTime: new Date(),
            endTime: new Date(Date.now() + 60 * 60 * 1000)
          }} 
          mode="create"
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      </Provider>
    );
    
    expect(screen.getByText('Create New Event')).toBeInTheDocument();
    expect(screen.getByText('Event Title*')).toBeInTheDocument();
    expect(screen.queryByText('Delete')).not.toBeInTheDocument(); // Delete button not shown in create mode
  });

  it('renders edit mode correctly', async () => {
    render(
      <Provider store={store}>
        <EventDrawer 
          show={true} 
          onHide={mockOnHide} 
          event={mockEvent} 
          mode="edit"
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      </Provider>
    );
    
    expect(screen.getByText('Edit Event')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Event')).toBeInTheDocument();
    expect(screen.getByText('Delete')).toBeInTheDocument(); // Delete button shown in edit mode
  });

  it('validates form and enables submit button when required fields are filled', async () => {
    render(
      <Provider store={store}>
        <EventDrawer 
          show={true} 
          onHide={mockOnHide} 
          event={{
            startTime: new Date(),
            endTime: new Date(Date.now() + 60 * 60 * 1000)
          }} 
          mode="create"
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      </Provider>
    );

    // Initially the button should be disabled because title is empty
    const submitButton = screen.getByText('Create');
    expect(submitButton).toBeDisabled();

    // Fill required fields
    const titleInput = screen.getByPlaceholderText('Enter event title');
    fireEvent.change(titleInput, { target: { value: 'New Test Event' } });
    
    // After filling title, the button should be enabled
    await waitFor(() => {
      expect(submitButton).not.toBeDisabled();
    });
  });

  it('calls onSave when form is submitted in create mode', async () => {
    render(
      <Provider store={store}>
        <EventDrawer 
          show={true} 
          onHide={mockOnHide} 
          event={{
            startTime: new Date(),
            endTime: new Date(Date.now() + 60 * 60 * 1000),
            calendar: 'cal1'
          }} 
          mode="create"
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      </Provider>
    );

    // Fill required fields
    const titleInput = screen.getByPlaceholderText('Enter event title');
    fireEvent.change(titleInput, { target: { value: 'New Test Event' } });
    
    // Submit the form
    const submitButton = screen.getByText('Create');
    fireEvent.click(submitButton);
    
    // Check if onSave was called with correct params
    expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({ 
        title: 'New Test Event',
        startTime: expect.any(Date),
        endTime: expect.any(Date)
      }), 
      'create'
    );
  });

  it('calls onDelete when delete button is clicked in edit mode', async () => {
    render(
      <Provider store={store}>
        <EventDrawer 
          show={true} 
          onHide={mockOnHide} 
          event={mockEvent} 
          mode="edit"
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      </Provider>
    );

    // Mock window.confirm to return true
    window.confirm = jest.fn(() => true);
    
    // Click delete button
    const deleteButton = screen.getByText('Delete');
    fireEvent.click(deleteButton);
    
    // Check if window.confirm was called
    expect(window.confirm).toHaveBeenCalled();
    
    // Check if onDelete was called with correct params
    expect(mockOnDelete).toHaveBeenCalledWith('event1');
  });
});