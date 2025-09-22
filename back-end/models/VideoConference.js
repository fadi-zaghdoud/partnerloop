const mongoose = require('mongoose');

const videoConferenceSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: [true, 'Room ID is required'],
    unique: true,
    trim: true
  },
  meetingLink: {
    type: String,
    required: [true, 'Meeting link is required'],
    trim: true
  },
  startTime: {
    type: Date,
    required: [true, 'Start time is required']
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
  isRecording: {
    type: Boolean,
    default: false
  },
  recordingUrl: {
    type: String,
    trim: true
  },
  transcript: {
    type: String,
    trim: true
  },
  aiSummary: {
    type: String,
    trim: true
  },
  host: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Video conference host is required']
  },
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    joinedAt: {
      type: Date
    },
    leftAt: {
      type: Date
    },
    duration: {
      type: Number, // in minutes
      default: 0
    }
  }],
  calendarEvent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CalendarEvent'
  },
  status: {
    type: String,
    enum: ['SCHEDULED', 'ACTIVE', 'ENDED', 'CANCELLED'],
    default: 'SCHEDULED'
  },
  settings: {
    allowRecording: {
      type: Boolean,
      default: true
    },
    allowScreenShare: {
      type: Boolean,
      default: true
    },
    autoTranscribe: {
      type: Boolean,
      default: false
    },
    maxParticipants: {
      type: Number,
      default: 50,
      min: 1,
      max: 1000
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for meeting duration
videoConferenceSchema.virtual('totalDuration').get(function() {
  if (this.endTime && this.startTime) {
    return Math.ceil((this.endTime - this.startTime) / (1000 * 60));
  }
  return 0;
});

// Virtual for active participants count
videoConferenceSchema.virtual('activeParticipantsCount').get(function() {
  return this.participants.filter(p => p.joinedAt && !p.leftAt).length;
});

// Instance method to start meeting
videoConferenceSchema.methods.startMeeting = function() {
  this.status = 'ACTIVE';
  this.startTime = new Date();
  return this.save();
};

// Instance method to end meeting
videoConferenceSchema.methods.endMeeting = function() {
  this.status = 'ENDED';
  this.endTime = new Date();
  // Update duration for participants who haven't left
  this.participants.forEach(participant => {
    if (participant.joinedAt && !participant.leftAt) {
      participant.leftAt = this.endTime;
      participant.duration = Math.ceil((participant.leftAt - participant.joinedAt) / (1000 * 60));
    }
  });
  return this.save();
};

// Instance method to add participant
videoConferenceSchema.methods.addParticipant = function(userId) {
  const existingParticipant = this.participants.find(p => p.user.equals(userId));
  if (!existingParticipant) {
    this.participants.push({ 
      user: userId, 
      joinedAt: new Date() 
    });
    return this.save();
  } else if (!existingParticipant.joinedAt) {
    existingParticipant.joinedAt = new Date();
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove participant
videoConferenceSchema.methods.removeParticipant = function(userId) {
  const participant = this.participants.find(p => p.user.equals(userId));
  if (participant && participant.joinedAt && !participant.leftAt) {
    participant.leftAt = new Date();
    participant.duration = Math.ceil((participant.leftAt - participant.joinedAt) / (1000 * 60));
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to generate transcript
videoConferenceSchema.methods.generateTranscript = function(transcriptText) {
  this.transcript = transcriptText;
  return this.save();
};

// Instance method to generate AI summary
videoConferenceSchema.methods.generateAISummary = function(summaryText) {
  this.aiSummary = summaryText;
  return this.save();
};

module.exports = mongoose.model('VideoConference', videoConferenceSchema);
