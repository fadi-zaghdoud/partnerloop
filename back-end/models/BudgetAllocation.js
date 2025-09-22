const mongoose = require('mongoose');

const budgetAllocationSchema = new mongoose.Schema({
  projectBudget: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProjectBudget',
    required: [true, 'Project budget is required']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project is required']
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ExpenseCategory',
    required: [true, 'Expense category is required']
  },
  allocatedAmount: {
    type: Number,
    required: [true, 'Allocated amount is required'],
    min: [0, 'Allocated amount cannot be negative']
  },
  spentAmount: {
    type: Number,
    default: 0,
    min: [0, 'Spent amount cannot be negative']
  },
  remainingAmount: {
    type: Number,
    default: function() {
      return this.allocatedAmount - this.spentAmount;
    }
  },
  allocationPercentage: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  spendingLimit: {
    type: Number,
    min: 0,
    default: function() {
      return this.allocatedAmount;
    }
  },
  warningThreshold: {
    type: Number,
    default: 80, // Percentage threshold for warning
    min: 0,
    max: 100
  },
  status: {
    type: String,
    enum: ['WITHIN_BUDGET', 'NEAR_LIMIT', 'OVER_BUDGET'],
    default: 'WITHIN_BUDGET'
  },
  notes: {
    type: String,
    maxlength: [300, 'Notes cannot exceed 300 characters']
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
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Calculate utilization percentage
budgetAllocationSchema.virtual('utilizationPercentage').get(function() {
  if (this.allocatedAmount === 0) return 0;
  return Math.round((this.spentAmount / this.allocatedAmount) * 100);
});

// Calculate remaining percentage
budgetAllocationSchema.virtual('remainingPercentage').get(function() {
  if (this.allocatedAmount === 0) return 0;
  return Math.round((this.remainingAmount / this.allocatedAmount) * 100);
});

// Update allocation status
budgetAllocationSchema.methods.updateStatus = function() {
  const utilization = this.utilizationPercentage;
  
  if (utilization >= 100) {
    this.status = 'OVER_BUDGET';
  } else if (utilization >= this.warningThreshold) {
    this.status = 'NEAR_LIMIT';
  } else {
    this.status = 'WITHIN_BUDGET';
  }
  
  return this.save();
};

// Pre-save middleware
budgetAllocationSchema.pre('save', function(next) {
  this.remainingAmount = this.allocatedAmount - this.spentAmount;
  
  // Update status based on utilization
  const utilization = (this.spentAmount / this.allocatedAmount) * 100;
  if (utilization >= 100) {
    this.status = 'OVER_BUDGET';
  } else if (utilization >= this.warningThreshold) {
    this.status = 'NEAR_LIMIT';
  } else {
    this.status = 'WITHIN_BUDGET';
  }
  
  next();
});

// Compound index for unique allocation per project and category (only for active allocations)
budgetAllocationSchema.index({ project: 1, category: 1 }, { 
  unique: true, 
  partialFilterExpression: { isActive: true } 
});
budgetAllocationSchema.index({ projectBudget: 1 });
budgetAllocationSchema.index({ status: 1 });

module.exports = mongoose.model('BudgetAllocation', budgetAllocationSchema);
