const mongoose = require('mongoose');

const reportTypeEnum = [
  'PROJECT_PROGRESS',
  'TEAM_ACTIVITY', 
  'PROJECT_COMPLETION',
  'COMMUNICATION_STATS',
  'CUSTOM'
];

const reportSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Report name is required'],
    trim: true,
    maxlength: [100, 'Report name cannot exceed 100 characters']
  },
  type: {
    type: String,
    enum: reportTypeEnum,
    required: [true, 'Report type is required']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Report generator is required']
  },
  generatedAt: {
    type: Date,
    default: Date.now
  },
  data: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  aiInsights: {
    type: String,
    trim: true
  },
  filters: {
    dateRange: {
      startDate: Date,
      endDate: Date
    },
    users: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    projects: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project'
    }],
    custom: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  format: {
    type: String,
    enum: ['JSON', 'PDF', 'EXCEL', 'CSV'],
    default: 'JSON'
  },
  isScheduled: {
    type: Boolean,
    default: false
  },
  schedule: {
    frequency: {
      type: String,
      enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY'],
      required: function() {
        return this.isScheduled;
      }
    },
    nextRun: {
      type: Date,
      required: function() {
        return this.isScheduled;
      }
    },
    recipients: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  },
  fileUrl: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['GENERATING', 'COMPLETED', 'FAILED'],
    default: 'GENERATING'
  }
}, {
  timestamps: true
});

// Index for querying project reports
reportSchema.index({ project: 1, type: 1, generatedAt: -1 });

// Instance method to generate report
reportSchema.methods.generate = async function() {
  this.status = 'GENERATING';
  this.generatedAt = new Date();
  
  try {
    // Here you would implement the actual report generation logic
    // This is a placeholder implementation
    let reportData = {};
    
    switch (this.type) {
      case 'PROJECT_PROGRESS':
        // Generate project progress data
        reportData = await this.generateProjectProgressData();
        break;
      case 'TEAM_ACTIVITY':
        // Generate team activity data
        reportData = await this.generateTeamActivityData();
        break;
      case 'PROJECT_COMPLETION':
        // Generate project completion data
        reportData = await this.generateProjectCompletionData();
        break;
      case 'COMMUNICATION_STATS':
        // Generate communication statistics
        reportData = await this.generateCommunicationStatsData();
        break;
      default:
        reportData = { message: 'Custom report data' };
    }
    
    this.data = reportData;
    this.status = 'COMPLETED';
    await this.save();
    
    return this;
  } catch (error) {
    this.status = 'FAILED';
    await this.save();
    throw error;
  }
};

// Helper method to generate project progress data
reportSchema.methods.generateProjectProgressData = async function() {
  const Project = mongoose.model('Project');
  
  if (!this.project) {
    throw new Error('Project is required for project progress report');
  }
  
  const projects = await Project.find({ parent: this.project });
  const totalProjects = projects.length;
  const completedProjects = projects.filter(project => project.status === 'DONE').length;
  const inProgressProjects = projects.filter(project => project.status === 'IN_PROGRESS').length;
  const todoProjects = projects.filter(project => project.status === 'TODO').length;
  
  return {
    totalProjects,
    completedProjects,
    inProgressProjects,
    todoProjects,
    completionRate: totalProjects > 0 ? (completedProjects / totalProjects) * 100 : 0,
    generatedAt: new Date()
  };
};

// Helper method to generate team activity data
reportSchema.methods.generateTeamActivityData = async function() {
  const Task = mongoose.model('Task');
  const Message = mongoose.model('Message');
  
  // This is a simplified implementation
  return {
    tasksCreated: await Task.countDocuments({ 
      project: this.project,
      createdAt: { 
        $gte: this.filters?.dateRange?.startDate || new Date(Date.now() - 30*24*60*60*1000) 
      }
    }),
    messagesExchanged: await Message.countDocuments({
      createdAt: { 
        $gte: this.filters?.dateRange?.startDate || new Date(Date.now() - 30*24*60*60*1000) 
      }
    }),
    generatedAt: new Date()
  };
};

// Helper method to generate task completion data
reportSchema.methods.generateTaskCompletionData = async function() {
  const Task = mongoose.model('Task');
  
  const tasks = await Task.find({ 
    project: this.project,
    completedAt: { 
      $gte: this.filters?.dateRange?.startDate || new Date(Date.now() - 30*24*60*60*1000) 
    }
  });
  
  return {
    completedTasks: tasks.length,
    averageCompletionTime: tasks.length > 0 ? 
      tasks.reduce((sum, task) => {
        return sum + (task.completedAt - task.createdAt);
      }, 0) / tasks.length : 0,
    generatedAt: new Date()
  };
};

// Helper method to generate communication stats data
reportSchema.methods.generateCommunicationStatsData = async function() {
  const Message = mongoose.model('Message');
  const Conversation = mongoose.model('Conversation');
  
  return {
    totalMessages: await Message.countDocuments({
      createdAt: { 
        $gte: this.filters?.dateRange?.startDate || new Date(Date.now() - 30*24*60*60*1000) 
      }
    }),
    activeConversations: await Conversation.countDocuments({
      isActive: true,
      lastActivity: { 
        $gte: this.filters?.dateRange?.startDate || new Date(Date.now() - 30*24*60*60*1000) 
      }
    }),
    generatedAt: new Date()
  };
};

// Instance method to export report
reportSchema.methods.export = function(format = 'JSON') {
  this.format = format;
  // Here you would implement export logic for different formats
  return this.save();
};

// Instance method to schedule report
reportSchema.methods.scheduleReport = function(frequency, recipients = []) {
  this.isScheduled = true;
  this.schedule = {
    frequency,
    recipients,
    nextRun: this.calculateNextRun(frequency)
  };
  return this.save();
};

// Helper method to calculate next run date
reportSchema.methods.calculateNextRun = function(frequency) {
  const now = new Date();
  switch (frequency) {
    case 'DAILY':
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case 'WEEKLY':
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    case 'MONTHLY':
      return new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
    case 'QUARTERLY':
      return new Date(now.getFullYear(), now.getMonth() + 3, now.getDate());
    default:
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }
};

// Instance method to generate insights
reportSchema.methods.generateInsights = function(insights) {
  this.aiInsights = insights;
  return this.save();
};

module.exports = mongoose.model('Report', reportSchema);
