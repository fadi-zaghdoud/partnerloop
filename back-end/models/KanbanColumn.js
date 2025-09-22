const mongoose = require('mongoose');

const kanbanColumnSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Column name is required'],
    trim: true,
    maxlength: [50, 'Column name cannot exceed 50 characters']
  },
  color: {
    type: String,
    default: '#6c757d',
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: 'Please provide a valid hex color'
    }
  },
  position: {
    type: Number,
    required: [true, 'Column position is required'],
    min: 0
  },
  board: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'KanbanBoard',
    required: [true, 'Column must belong to a board']
  },
  projects: [{
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project'
    },
    position: Number
  }],
  projectLimit: {
    type: Number,
    min: 0,
    default: null // null means no limit
  }
}, {
  timestamps: true
});

// Instance method to add project
kanbanColumnSchema.methods.addProject = function(projectId, position) {
  const projectExists = this.projects.some(p => p.project.equals(projectId));
  if (!projectExists) {
    this.projects.push({
      project: projectId,
      position: position || this.projects.length
    });
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove project
kanbanColumnSchema.methods.removeProject = function(projectId) {
  this.projects = this.projects.filter(p => !p.project.equals(projectId));
  return this.save();
};

// Instance method to reorder projects
kanbanColumnSchema.methods.reorderProjects = function(newOrder) {
  this.projects = newOrder;
  return this.save();
};

module.exports = mongoose.model('KanbanColumn', kanbanColumnSchema);
