const mongoose = require('mongoose');

const automationTypeEnum = [
  'PROJECT_REMINDER',
  'MEETING_REMINDER', 
  'RECURRING_PROJECT',
  'STATUS_UPDATE',
  'NOTIFICATION'
];

const automationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Automation name is required'],
    trim: true,
    maxlength: [100, 'Automation name cannot exceed 100 characters']
  },
  type: {
    type: String,
    enum: automationTypeEnum,
    required: [true, 'Automation type is required']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  trigger: {
    type: String,
    required: [true, 'Trigger is required'],
    trim: true
  },
  action: {
    type: String,
    required: [true, 'Action is required'],
    trim: true
  },
  conditions: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  schedule: {
    frequency: {
      type: String,
      enum: ['ONCE', 'DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM']
    },
    cronExpression: {
      type: String,
      trim: true
    },
    nextRun: {
      type: Date
    },
    lastRun: {
      type: Date
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Automation creator is required']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  executionHistory: [{
    executedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'SKIPPED'],
      required: true
    },
    result: {
      type: mongoose.Schema.Types.Mixed
    },
    error: {
      type: String
    }
  }],
  statistics: {
    totalExecutions: {
      type: Number,
      default: 0
    },
    successfulExecutions: {
      type: Number,
      default: 0
    },
    failedExecutions: {
      type: Number,
      default: 0
    },
    lastSuccessfulRun: {
      type: Date
    },
    lastFailedRun: {
      type: Date
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for success rate
automationSchema.virtual('successRate').get(function() {
  if (this.statistics.totalExecutions === 0) return 0;
  return (this.statistics.successfulExecutions / this.statistics.totalExecutions) * 100;
});

// Index for querying active automations
automationSchema.index({ isActive: 1, 'schedule.nextRun': 1 });

// Pre-save middleware to calculate next run
automationSchema.pre('save', function(next) {
  if (this.isModified('schedule.frequency') && this.schedule.frequency !== 'ONCE') {
    this.schedule.nextRun = this.calculateNextRun();
  }
  next();
});

// Instance method to execute automation
automationSchema.methods.execute = async function() {
  const execution = {
    executedAt: new Date(),
    status: 'SUCCESS',
    result: null,
    error: null
  };
  
  try {
    // Here you would implement the actual automation logic
    const result = await this.performAction();
    execution.result = result;
    
    this.statistics.totalExecutions += 1;
    this.statistics.successfulExecutions += 1;
    this.statistics.lastSuccessfulRun = execution.executedAt;
    
  } catch (error) {
    execution.status = 'FAILED';
    execution.error = error.message;
    
    this.statistics.totalExecutions += 1;
    this.statistics.failedExecutions += 1;
    this.statistics.lastFailedRun = execution.executedAt;
  }
  
  this.executionHistory.push(execution);
  this.schedule.lastRun = execution.executedAt;
  
  // Calculate next run if recurring
  if (this.schedule.frequency !== 'ONCE') {
    this.schedule.nextRun = this.calculateNextRun();
  } else {
    this.isActive = false; // Disable one-time automations after execution
  }
  
  await this.save();
  return execution;
};

// Helper method to perform the actual automation action
automationSchema.methods.performAction = async function() {
  // This is a placeholder implementation
  // In a real implementation, you would have specific logic for each automation type
  
  switch (this.type) {
    case 'PROJECT_REMINDER':
      return await this.sendProjectReminder();
    case 'MEETING_REMINDER':
      return await this.sendMeetingReminder();
    case 'RECURRING_PROJECT':
      return await this.createRecurringProject();
    case 'STATUS_UPDATE':
      return await this.sendStatusUpdate();
    case 'NOTIFICATION':
      return await this.sendNotification();
    default:
      throw new Error(`Unknown automation type: ${this.type}`);
  }
};

// Helper methods for different automation types
automationSchema.methods.sendProjectReminder = async function() {
  // Implementation for project reminder
  return { message: 'Project reminder sent' };
};

automationSchema.methods.sendMeetingReminder = async function() {
  // Implementation for meeting reminder
  return { message: 'Meeting reminder sent' };
};

automationSchema.methods.createRecurringProject = async function() {
  // Implementation for creating recurring projects
  return { message: 'Recurring project created' };
};

automationSchema.methods.sendStatusUpdate = async function() {
  // Implementation for status update
  return { message: 'Status update sent' };
};

automationSchema.methods.sendNotification = async function() {
  // Implementation for sending notification
  return { message: 'Notification sent' };
};

// Instance method to calculate next run
automationSchema.methods.calculateNextRun = function() {
  const now = new Date();
  
  if (this.schedule.cronExpression) {
    // Here you would use a cron parser library
    // For now, we'll use simple frequency-based calculation
  }
  
  switch (this.schedule.frequency) {
    case 'DAILY':
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case 'WEEKLY':
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    case 'MONTHLY':
      return new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
    default:
      return null;
  }
};

// Instance method to schedule automation
automationSchema.methods.scheduleAutomation = function(frequency, cronExpression = null) {
  this.schedule.frequency = frequency;
  if (cronExpression) {
    this.schedule.cronExpression = cronExpression;
  }
  this.schedule.nextRun = this.calculateNextRun();
  return this.save();
};

// Instance method to disable automation
automationSchema.methods.disable = function() {
  this.isActive = false;
  return this.save();
};

// Static method to get automations ready for execution
automationSchema.statics.getReadyForExecution = function() {
  return this.find({
    isActive: true,
    'schedule.nextRun': { $lte: new Date() }
  });
};

module.exports = mongoose.model('Automation', automationSchema);
