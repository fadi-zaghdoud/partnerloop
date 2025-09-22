const mongoose = require('mongoose');

const kanbanColumnSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true
  },
  title: {
    type: String,
    required: true
  },
  color: {
    type: String,
    required: true
  },
  order: {
    type: Number,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

const kanbanConfigSchema = new mongoose.Schema({
  project: {
    type: mongoose.Schema.ObjectId,
    ref: 'Projects',
    required: function() {
      return !this.isGlobal;
    }
  },
  isGlobal: {
    type: Boolean,
    default: false
  },
  columns: [kanbanColumnSchema],
  createdBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  updatedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Ensure only one global config exists
kanbanConfigSchema.index({ isGlobal: 1 }, { 
  unique: true, 
  partialFilterExpression: { isGlobal: true } 
});

// Ensure only one config per project
kanbanConfigSchema.index({ project: 1 }, { 
  unique: true, 
  partialFilterExpression: { project: { $exists: true } } 
});

const KanbanConfig = mongoose.model('KanbanConfig', kanbanConfigSchema);

module.exports = KanbanConfig;
