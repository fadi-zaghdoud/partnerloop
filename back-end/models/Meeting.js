const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project ID is required']
  },
  title: {
    type: String,
    required: [true, 'Meeting title is required'],
    trim: true,
    maxlength: [200, 'Meeting title cannot exceed 200 characters']
  },
  startTime: {
    type: Date,
    required: [true, 'Meeting start time is required']
  },
  endTime: {
    type: Date,
    validate: {
      validator: function(value) {
        return !value || value > this.startTime;
      },
      message: 'End time must be after start time'
    }
  },
  link: {
    type: String,
    required: [true, 'Meeting link is required'],
    trim: true
  },
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Meeting creator is required']
  },
  status: {
    type: String,
    enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    default: 'SCHEDULED'
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  agenda: {
    type: String,
    trim: true,
    maxlength: [2000, 'Agenda cannot exceed 2000 characters']
  },
  duration: {
    type: Number, // Duration in minutes
    default: 60,
    min: [15, 'Meeting duration must be at least 15 minutes'],
    max: [480, 'Meeting duration cannot exceed 8 hours']
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  recordingUrl: {
    type: String,
    trim: true
  },
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurrencePattern: {
    type: String,
    enum: ['DAILY', 'WEEKLY', 'MONTHLY', null],
    default: null
  },
  // Calendar integration
  calendarEventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CalendarEvent'
  },
  // Calendar display options
  calendarDisplay: {
    color: {
      type: String,
      default: '#3788d8'
    },
    showInCalendar: {
      type: Boolean,
      default: true
    }
  },
  notifications: {
    sent: {
      type: Boolean,
      default: false
    },
    sentAt: {
      type: Date
    },
    reminderSent: {
      type: Boolean,
      default: false
    },
    reminderSentAt: {
      type: Date
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for meeting status based on time
meetingSchema.virtual('currentStatus').get(function() {
  const now = new Date();
  const startTime = new Date(this.startTime);
  const endTime = this.endTime ? new Date(this.endTime) : new Date(startTime.getTime() + (this.duration * 60000));
  
  if (this.status === 'CANCELLED') return 'CANCELLED';
  if (now < startTime) return 'UPCOMING';
  if (now >= startTime && now <= endTime) return 'IN_PROGRESS';
  return 'COMPLETED';
});

// Virtual for formatted duration
meetingSchema.virtual('formattedDuration').get(function() {
  const hours = Math.floor(this.duration / 60);
  const minutes = this.duration % 60;
  
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
});

// Index for efficient queries
meetingSchema.index({ projectId: 1, startTime: -1 });
meetingSchema.index({ createdBy: 1 });
meetingSchema.index({ participants: 1 });
meetingSchema.index({ status: 1 });

// Pre-save middleware to set end time if not provided
meetingSchema.pre('save', function(next) {
  if (!this.endTime && this.duration) {
    this.endTime = new Date(this.startTime.getTime() + (this.duration * 60000));
  }
  next();
});

module.exports = mongoose.model('Meeting', meetingSchema);
