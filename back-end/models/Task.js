const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Task title is required'],
    trim: true,
    maxlength: [200, 'Task title cannot exceed 200 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters'],
    default: ''
  },
  // Gantt-specific fields
  startAt: {
    type: Date,
    required: [true, 'Start date is required'],
    default: Date.now
  },
  dueAt: {
    type: Date,
    required: [true, 'Due date is required']
  },
  progress: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  dependencies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task'
  }],
  // Project association
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Task must belong to a project']
  },
  // Kanban integration
  status: {
    type: String,
    enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'],
    default: 'TODO'
  },
  assignee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  // Multiple assignees support
  assignees: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  priority: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    default: 'MEDIUM'
  },
  tags: [{
    type: String,
    trim: true
  }],
  estimatedHours: {
    type: Number,
    min: 0,
    default: 0
  },
  actualHours: {
    type: Number,
    min: 0,
    default: 0
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Task creator is required']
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
      default: '#ff9800' // Orange color for task events
    },
    showInCalendar: {
      type: Boolean,
      default: true
    }
  }
}, {
  timestamps: true
});

// Indexes for better query performance
taskSchema.index({ project: 1 });
taskSchema.index({ assignee: 1 });
taskSchema.index({ assignees: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ startAt: 1, dueAt: 1 });

// Virtual for task duration in days
taskSchema.virtual('duration').get(function() {
  if (this.startAt && this.dueAt) {
    const diffTime = Math.abs(this.dueAt - this.startAt);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
  return 0;
});

// Virtual for progress status
taskSchema.virtual('progressStatus').get(function() {
  if (this.progress === 0) return 'NOT_STARTED';
  if (this.progress === 100) return 'COMPLETED';
  return 'IN_PROGRESS';
});

// Method to check if task is overdue
taskSchema.methods.isOverdue = function() {
  return this.dueAt < new Date() && this.progress < 100;
};

// Method to get dependent tasks (tasks that depend on this one)
taskSchema.methods.getDependentTasks = async function() {
  return await this.constructor.find({ dependencies: this._id });
};

// Pre-save middleware to validate dependencies (no circular dependencies)
taskSchema.pre('save', async function(next) {
  if (this.isModified('dependencies') && this.dependencies.length > 0) {
    // Check for self-dependency
    if (this.dependencies.includes(this._id)) {
      return next(new Error('Task cannot depend on itself'));
    }
    
    // Check for circular dependencies (basic check)
    for (const depId of this.dependencies) {
      const depTask = await this.constructor.findById(depId);
      if (depTask && depTask.dependencies.includes(this._id)) {
        return next(new Error('Circular dependency detected'));
      }
    }
  }
  next();
});

// Pre-save middleware to auto-update status based on progress
taskSchema.pre('save', function(next) {
  if (this.isModified('progress')) {
    if (this.progress === 0) {
      this.status = 'TODO';
    } else if (this.progress === 100) {
      this.status = 'DONE';
    } else if (this.status === 'TODO') {
      this.status = 'IN_PROGRESS';
    }
  }
  next();
});

module.exports = mongoose.model('Task', taskSchema);
