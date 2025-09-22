const mongoose = require('mongoose');

const projectBudgetSchema = new mongoose.Schema({
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project is required'],
    unique: true
  },
  totalBudget: {
    type: Number,
    required: [true, 'Total budget is required'],
    min: [0, 'Budget cannot be negative']
  },
  currency: {
    type: String,
    required: true,
    default: 'USD',
    enum: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY']
  },
  spentAmount: {
    type: Number,
    default: 0,
    min: [0, 'Spent amount cannot be negative']
  },
  remainingAmount: {
    type: Number,
    default: function() {
      return this.totalBudget - this.spentAmount;
    }
  },
  budgetStatus: {
    type: String,
    enum: ['WITHIN_BUDGET', 'NEAR_LIMIT', 'OVER_BUDGET'],
    default: 'WITHIN_BUDGET'
  },
  warningThreshold: {
    type: Number,
    default: 80, // Percentage threshold for warning
    min: 0,
    max: 100
  },
  criticalThreshold: {
    type: Number,
    default: 95, // Percentage threshold for critical
    min: 0,
    max: 100
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  budgetNotes: {
    type: String,
    maxlength: [500, 'Budget notes cannot exceed 500 characters']
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Calculate budget utilization percentage
projectBudgetSchema.virtual('utilizationPercentage').get(function() {
  if (this.totalBudget === 0) return 0;
  return Math.round((this.spentAmount / this.totalBudget) * 100);
});

// Update budget status based on utilization
projectBudgetSchema.methods.updateBudgetStatus = function() {
  const utilization = this.utilizationPercentage;
  
  if (utilization >= this.criticalThreshold) {
    this.budgetStatus = 'OVER_BUDGET';
  } else if (utilization >= this.warningThreshold) {
    this.budgetStatus = 'NEAR_LIMIT';
  } else {
    this.budgetStatus = 'WITHIN_BUDGET';
  }
  
  this.remainingAmount = this.totalBudget - this.spentAmount;
  return this.save();
};

// Pre-save middleware to update remaining amount
projectBudgetSchema.pre('save', function(next) {
  this.remainingAmount = this.totalBudget - this.spentAmount;
  
  // Update budget status
  const utilization = (this.spentAmount / this.totalBudget) * 100;
  if (utilization >= this.criticalThreshold) {
    this.budgetStatus = 'OVER_BUDGET';
  } else if (utilization >= this.warningThreshold) {
    this.budgetStatus = 'NEAR_LIMIT';
  } else {
    this.budgetStatus = 'WITHIN_BUDGET';
  }
  
  next();
});

// Index for efficient queries
projectBudgetSchema.index({ project: 1 });
projectBudgetSchema.index({ budgetStatus: 1 });
projectBudgetSchema.index({ createdBy: 1 });

module.exports = mongoose.model('ProjectBudget', projectBudgetSchema);
