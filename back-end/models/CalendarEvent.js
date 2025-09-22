const mongoose = require('mongoose');

const eventTypeEnum = ['MEETING', 'DEADLINE', 'MILESTONE', 'PERSONAL', 'TASK'];

const calendarEventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Event title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  startTime: {
    type: Date,
    required: [true, 'Start time is required']
  },
  endTime: {
    type: Date,
    required: [true, 'End time is required'],
    validate: {
      validator: function(value) {
        return value > this.startTime;
      },
      message: 'End time must be after start time'
    }
  },
  timezone: {
    type: String,
    default: 'UTC',
    required: [true, 'Timezone is required']
  },
  location: {
    type: String,
    trim: true,
    maxlength: [200, 'Location cannot exceed 200 characters']
  },
  isRecurring: {
    type: Boolean,
    default: false
  },
  // RRULE compliant recurrence rule (RFC 5545)
  rrule: {
    type: String,
    validate: {
      validator: function(v) {
        return !this.isRecurring || (this.isRecurring && v);
      },
      message: 'RRULE is required for recurring events'
    }
  },
  recurringPattern: {
    type: String,
    enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'],
    required: function() {
      return this.isRecurring;
    }
  },
  type: {
    type: String,
    enum: eventTypeEnum,
    default: 'MEETING'
  },
  meetingLink: {
    type: String,
    trim: true
  },
  isAllDay: {
    type: Boolean,
    default: false
  },
  reminders: [{
    type: {
      type: String,
      enum: ['EMAIL', 'NOTIFICATION', 'BOTH'],
      default: 'NOTIFICATION'
    },
    minutes: {
      type: Number,
      enum: [0, 5, 10, 15, 30, 60, 120, 1440], // Minutes before event (0 = at time of event, 1440 = 1 day)
      default: 15
    },
    sent: {
      type: Boolean,
      default: false
    },
    jobId: {
      type: String
    }
  }],
  // Legacy reminder field - maintained for backward compatibility
  reminder: {
    type: String,
    enum: ['NONE', '5_MINUTES', '15_MINUTES', '30_MINUTES', '1_HOUR', '1_DAY'],
    default: '15_MINUTES'
  },
  calendar: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Calendar',
    required: [true, 'Event must belong to a calendar']
  },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Event organizer is required']
  },
  attendees: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'DECLINED', 'TENTATIVE'],
      default: 'PENDING'
    },
    invitedAt: {
      type: Date,
      default: Date.now
    },
    respondedAt: {
      type: Date
    },
    // For attendee availability
    availability: {
      type: String,
      enum: ['FREE', 'BUSY', 'TENTATIVE'],
      default: 'BUSY'
    }
  }],
  videoConference: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'VideoConference'
  },
  relatedProject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  // Task integration
  relatedTaskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task'
  },
  // Meeting integration
  relatedMeetingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Meeting'
  },
  // Source type to identify where this event originated
  sourceType: {
    type: String,
    enum: ['CALENDAR', 'TASK', 'MEETING'],
    default: 'CALENDAR'
  },
  // ICS export/import details
  externalId: {
    type: String, // UID from ICS files
    index: true
  },
  // Google Calendar integration
  googleCalendarEventId: {
    type: String
  },
  googleCalendarSyncToken: {
    type: String
  },
  relatedProject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  status: {
    type: String,
    enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    default: 'SCHEDULED'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for event duration in minutes
calendarEventSchema.virtual('durationMinutes').get(function() {
  return Math.ceil((this.endTime - this.startTime) / (1000 * 60));
});

// Virtual for accepted attendees count
calendarEventSchema.virtual('acceptedAttendeesCount').get(function() {
  return this.attendees.filter(attendee => attendee.status === 'ACCEPTED').length;
});

// Instance method to add attendee
calendarEventSchema.methods.addAttendee = function(userId) {
  const existingAttendee = this.attendees.find(attendee => attendee.user.equals(userId));
  if (!existingAttendee) {
    this.attendees.push({ user: userId });
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to update attendee status
calendarEventSchema.methods.updateAttendeeStatus = function(userId, status) {
  const attendee = this.attendees.find(a => a.user.equals(userId));
  if (attendee) {
    attendee.status = status;
    attendee.respondedAt = new Date();
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to cancel event
calendarEventSchema.methods.cancel = function() {
  this.status = 'CANCELLED';
  return this.save();
};

// Instance method to generate meeting link
calendarEventSchema.methods.generateMeetingLink = function(link) {
  this.meetingLink = link;
  return this.save();
};

// Instance method to add a reminder
calendarEventSchema.methods.addReminder = function(type, minutes) {
  this.reminders.push({ type, minutes });
  return this.save();
};

// Instance method to check for conflicts with another event
calendarEventSchema.methods.conflictsWith = function(startTime, endTime) {
  // If event is cancelled, it doesn't conflict
  if (this.status === 'CANCELLED') return false;
  
  // Simple overlap check for non-recurring events
  if (!this.isRecurring) {
    return (
      (startTime >= this.startTime && startTime < this.endTime) || 
      (endTime > this.startTime && endTime <= this.endTime) ||
      (startTime <= this.startTime && endTime >= this.endTime)
    );
  }
  
  // For recurring events, we need more complex logic that would be implemented
  // with the rrule library on the actual implementation
  return false; 
};

// Generate ICS data for the event
calendarEventSchema.methods.toICS = function() {
  // This method would generate ICS format data
  // Implementation would use a library or manual formatting
  return {
    uid: this._id.toString(),
    summary: this.title,
    description: this.description,
    location: this.location,
    start: this.startTime,
    end: this.endTime,
    status: this.status.toLowerCase(),
    recurrenceRule: this.rrule
  };
};

// Static method to find available time slots
calendarEventSchema.statics.findAvailableSlots = async function(
  userIds, 
  startDate, 
  endDate, 
  duration = 30, // in minutes
  timezone = 'UTC'
) {
  // Implementation would check all events for the users
  // and return available time slots
  // This is a placeholder for the actual implementation
  return [];
};

module.exports = mongoose.model('CalendarEvent', calendarEventSchema);
