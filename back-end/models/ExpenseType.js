// ExpenseType Model (for storing custom expense types)
const mongoose = require('mongoose');

const expenseTypeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Type name is required'],
    trim: true,
    unique: true,
    maxlength: [50, 'Type name cannot exceed 50 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [200, 'Description cannot exceed 200 characters']
  },
  color: {
    type: String,
    default: '#6c757d',
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: 'Color must be a valid hex color code'
    }
  },
  icon: {
    type: String,
    default: 'fas fa-tag'
  },
  isDefault: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Pre-defined expense types
expenseTypeSchema.statics.getDefaultTypes = function() {
  return [
    {
      name: 'LABOR',
      description: 'Work hours, salaries, contractor fees',
      color: '#e74c3c',
      icon: 'fas fa-users',
      isDefault: true
    },
    {
      name: 'MATERIAL',
      description: 'Raw materials, supplies, inventory',
      color: '#f39c12',
      icon: 'fas fa-box',
      isDefault: true
    },
    {
      name: 'SERVICE',
      description: 'External services, consulting, support',
      color: '#3498db',
      icon: 'fas fa-handshake',
      isDefault: true
    },
    {
      name: 'TRAVEL',
      description: 'Transportation, accommodation, meals',
      color: '#9b59b6',
      icon: 'fas fa-plane',
      isDefault: true
    },
    {
      name: 'EQUIPMENT',
      description: 'Hardware, tools, machinery',
      color: '#2ecc71',
      icon: 'fas fa-tools',
      isDefault: true
    },
    {
      name: 'SOFTWARE',
      description: 'Software licenses, subscriptions, apps',
      color: '#1abc9c',
      icon: 'fas fa-code',
      isDefault: true
    },
    {
      name: 'OTHER',
      description: 'Miscellaneous expenses',
      color: '#95a5a6',
      icon: 'fas fa-ellipsis-h',
      isDefault: true
    }
  ];
};

// Index for efficient queries
expenseTypeSchema.index({ name: 1 });
expenseTypeSchema.index({ isDefault: 1 });
expenseTypeSchema.index({ isActive: 1 });

module.exports = mongoose.model('ExpenseType', expenseTypeSchema);
