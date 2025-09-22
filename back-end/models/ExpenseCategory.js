const mongoose = require('mongoose');

const expenseCategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Category name is required'],
    trim: true,
    maxlength: [100, 'Category name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [300, 'Description cannot exceed 300 characters']
  },
  color: {
    type: String,
    default: '#3498db', // Default blue color
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: 'Color must be a valid hex color code'
    }
  },
  icon: {
    type: String,
    default: 'fas fa-dollar-sign'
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

// Pre-defined expense categories
expenseCategorySchema.statics.getDefaultCategories = function() {
  return [
    {
      name: 'Labor & Personnel',
      description: 'Salaries, wages, contractor fees, and personnel costs',
      color: '#e74c3c',
      icon: 'fas fa-users',
      isDefault: true
    },
    {
      name: 'Materials & Equipment',
      description: 'Hardware, software, tools, and equipment purchases',
      color: '#f39c12',
      icon: 'fas fa-tools',
      isDefault: true
    },
    {
      name: 'Software & Licenses',
      description: 'Software licenses, subscriptions, and digital tools',
      color: '#9b59b6',
      icon: 'fas fa-code',
      isDefault: true
    },
    {
      name: 'Travel & Transportation',
      description: 'Business travel, transportation, and accommodation',
      color: '#3498db',
      icon: 'fas fa-plane',
      isDefault: true
    },
    {
      name: 'Marketing & Advertising',
      description: 'Marketing campaigns, advertising, and promotional materials',
      color: '#2ecc71',
      icon: 'fas fa-bullhorn',
      isDefault: true
    },
    {
      name: 'Consulting & Professional Services',
      description: 'External consultants, legal fees, and professional services',
      color: '#34495e',
      icon: 'fas fa-handshake',
      isDefault: true
    },
    {
      name: 'Training & Development',
      description: 'Training courses, certifications, and skill development',
      color: '#1abc9c',
      icon: 'fas fa-graduation-cap',
      isDefault: true
    },
    {
      name: 'Communication & Utilities',
      description: 'Phone, internet, electricity, and communication services',
      color: '#e67e22',
      icon: 'fas fa-wifi',
      isDefault: true
    },
    {
      name: 'Office Supplies',
      description: 'Stationery, office equipment, and general supplies',
      color: '#95a5a6',
      icon: 'fas fa-paperclip',
      isDefault: true
    },
    {
      name: 'Miscellaneous',
      description: 'Other expenses not covered by specific categories',
      color: '#7f8c8d',
      icon: 'fas fa-ellipsis-h',
      isDefault: true
    }
  ];
};

// Index for efficient queries
expenseCategorySchema.index({ name: 1 });
expenseCategorySchema.index({ isDefault: 1 });
expenseCategorySchema.index({ isActive: 1 });

module.exports = mongoose.model('ExpenseCategory', expenseCategorySchema);
