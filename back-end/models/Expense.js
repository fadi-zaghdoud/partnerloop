const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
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
  budgetAllocation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BudgetAllocation'
  },
  title: {
    type: String,
    required: [true, 'Expense title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  currency: {
    type: String,
    required: true,
    default: 'USD',
    enum: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY']
  },
  expenseType: {
    type: String,
    required: true,
    default: 'OTHER',
    validate: {
      validator: async function(value) {
        // Allow dynamic validation - check if the type exists in ExpenseType collection
        const ExpenseType = require('./ExpenseType');
        const existingType = await ExpenseType.findOne({ 
          name: value, 
          isActive: true 
        });
        
        // If type doesn't exist in database, check if it's one of the hardcoded defaults
        if (!existingType) {
          const defaultTypes = ['LABOR', 'MATERIAL', 'SERVICE', 'TRAVEL', 'EQUIPMENT', 'SOFTWARE', 'OTHER'];
          return defaultTypes.includes(value);
        }
        
        return true;
      },
      message: 'Invalid expense type'
    }
  },
  expenseDate: {
    type: Date,
    required: [true, 'Expense date is required'],
    default: Date.now
  },
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED', 'PAID'],
    default: 'PENDING'
  },
  approvalStatus: {
    type: String,
    enum: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'AUTO_APPROVED'],
    default: 'PENDING_APPROVAL'
  },
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvalDate: {
    type: Date
  },
  rejectionReason: {
    type: String,
    maxlength: [300, 'Rejection reason cannot exceed 300 characters']
  },
  attachments: [{
    fileName: String,
    fileUrl: String,
    fileType: String,
    uploadDate: {
      type: Date,
      default: Date.now
    }
  }],
  tags: [{
    type: String,
    trim: true
  }],
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurringDetails: {
    frequency: {
      type: String,
      enum: ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']
    },
    nextDueDate: Date,
    endDate: Date
  },
  vendor: {
    name: String,
    contact: String,
    email: String
  },
  billableToClient: {
    type: Boolean,
    default: false
  },
  clientMarkup: {
    type: Number,
    min: 0,
    max: 1000, // Maximum 1000% markup
    default: 0
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  receiptUrl: {
    type: String,
    trim: true
  },
  receiptPublicId: {
    type: String,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Calculate client billable amount
expenseSchema.virtual('clientBillableAmount').get(function() {
  if (!this.billableToClient) return 0;
  return this.amount * (1 + this.clientMarkup / 100);
});

// Pre-save hook to auto-approve small expenses
expenseSchema.pre('save', function(next) {
  // Auto-approve expenses under $100
  if (this.isNew && this.amount < 100) {
    this.approvalStatus = 'AUTO_APPROVED';
    this.status = 'APPROVED';
    this.approvalDate = new Date();
  }
  next();
});

// Instance method to approve expense
expenseSchema.methods.approve = function(approvedBy, notes = '') {
  this.approvalStatus = 'APPROVED';
  this.status = 'APPROVED';
  this.approvedBy = approvedBy;
  this.approvalDate = new Date();
  if (notes) this.notes = notes;
  return this.save();
};

// Instance method to reject expense
expenseSchema.methods.reject = function(rejectedBy, reason) {
  this.approvalStatus = 'REJECTED';
  this.status = 'REJECTED';
  this.approvedBy = rejectedBy;
  this.approvalDate = new Date();
  this.rejectionReason = reason;
  return this.save();
};

// Pre-save middleware for auto-approval logic
expenseSchema.pre('save', function(next) {
  // Auto-approve expenses under $100
  if (this.isNew && this.amount < 100) {
    this.approvalStatus = 'AUTO_APPROVED';
    this.status = 'APPROVED';
    this.approvalDate = new Date();
  }
  next();
});

// Post-save middleware to update budget allocation
expenseSchema.post('save', async function(doc) {
  if (doc.status === 'APPROVED' && doc.budgetAllocation) {
    try {
      const BudgetAllocation = mongoose.model('BudgetAllocation');
      const allocation = await BudgetAllocation.findById(doc.budgetAllocation);
      
      if (allocation) {
        // Recalculate spent amount for this allocation
        const totalSpent = await mongoose.model('Expense').aggregate([
          {
            $match: {
              budgetAllocation: allocation._id,
              status: 'APPROVED'
            }
          },
          {
            $group: {
              _id: null,
              total: { $sum: '$amount' }
            }
          }
        ]);
        
        allocation.spentAmount = totalSpent.length > 0 ? totalSpent[0].total : 0;
        await allocation.updateStatus();
        
        // Update project budget
        const ProjectBudget = mongoose.model('ProjectBudget');
        const projectBudget = await ProjectBudget.findById(allocation.projectBudget);
        if (projectBudget) {
          const totalProjectSpent = await mongoose.model('Expense').aggregate([
            {
              $match: {
                project: doc.project,
                status: 'APPROVED'
              }
            },
            {
              $group: {
                _id: null,
                total: { $sum: '$amount' }
              }
            }
          ]);
          
          projectBudget.spentAmount = totalProjectSpent.length > 0 ? totalProjectSpent[0].total : 0;
          await projectBudget.updateBudgetStatus();
        }
      }
    } catch (error) {
      console.error('Error updating budget allocation:', error);
    }
  }
});

// Indexes
expenseSchema.index({ project: 1 });
expenseSchema.index({ category: 1 });
expenseSchema.index({ submittedBy: 1 });
expenseSchema.index({ status: 1 });
expenseSchema.index({ approvalStatus: 1 });
expenseSchema.index({ expenseDate: 1 });
expenseSchema.index({ amount: 1 });

module.exports = mongoose.model('Expense', expenseSchema);
