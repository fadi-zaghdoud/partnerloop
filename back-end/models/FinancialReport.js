const mongoose = require('mongoose');

const financialReportSchema = new mongoose.Schema({
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project is required']
  },
  reportType: {
    type: String,
    enum: [
      'BUDGET_SUMMARY',
      'EXPENSE_BREAKDOWN',
      'CATEGORY_ANALYSIS',
      'TIME_BASED_ANALYSIS',
      'BUDGET_VARIANCE',
      'COST_FORECAST',
      'TEAM_EXPENSE_REPORT',
      'CLIENT_BILLING_REPORT',
      'MONTHLY_SUMMARY',
      'QUARTERLY_SUMMARY',
      'PROJECT_CLOSURE_REPORT'
    ],
    required: true
  },
  title: {
    type: String,
    required: [true, 'Report title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  reportPeriod: {
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    }
  },
  data: {
    summary: {
      totalBudget: Number,
      totalSpent: Number,
      remainingBudget: Number,
      utilizationPercentage: Number,
      numberOfExpenses: Number,
      averageExpenseAmount: Number
    },
    categoryBreakdown: [{
      categoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ExpenseCategory'
      },
      categoryName: String,
      allocated: Number,
      spent: Number,
      remaining: Number,
      utilizationPercentage: Number,
      expenseCount: Number
    }],
    timeBasedData: [{
      period: String, // 'YYYY-MM' or 'YYYY-WW'
      totalSpent: Number,
      expenseCount: Number,
      averageExpense: Number
    }],
    teamExpenses: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      userName: String,
      totalExpenses: Number,
      expenseCount: Number,
      averageExpense: Number,
      categories: [{
        categoryName: String,
        amount: Number,
        count: Number
      }]
    }],
    topExpenses: [{
      expenseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Expense'
      },
      title: String,
      amount: Number,
      category: String,
      submittedBy: String,
      date: Date
    }],
    budgetVariance: {
      plannedVsActual: [{
        category: String,
        planned: Number,
        actual: Number,
        variance: Number,
        variancePercentage: Number
      }],
      overBudgetCategories: [{
        category: String,
        budgetExcess: Number,
        excessPercentage: Number
      }]
    },
    forecast: {
      projectedTotalCost: Number,
      projectedOverrun: Number,
      estimatedCompletionCost: Number,
      costTrend: String, // 'INCREASING', 'DECREASING', 'STABLE'
      riskLevel: String // 'LOW', 'MEDIUM', 'HIGH'
    }
  },
  insights: [{
    type: {
      type: String,
      enum: ['WARNING', 'RECOMMENDATION', 'OBSERVATION', 'CRITICAL']
    },
    message: String,
    category: String,
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM'
    }
  }],
  aiGeneratedInsights: {
    summary: String,
    recommendations: [String],
    riskAssessment: String,
    costOptimizationSuggestions: [String],
    budgetForecast: String
  },
  status: {
    type: String,
    enum: ['GENERATING', 'COMPLETED', 'FAILED'],
    default: 'GENERATING'
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isScheduled: {
    type: Boolean,
    default: false
  },
  scheduleDetails: {
    frequency: {
      type: String,
      enum: ['WEEKLY', 'MONTHLY', 'QUARTERLY']
    },
    nextGeneration: Date,
    recipients: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  },
  exportFormats: {
    pdf: {
      url: String,
      generated: Date
    },
    excel: {
      url: String,
      generated: Date
    },
    csv: {
      url: String,
      generated: Date
    }
  },
  shareSettings: {
    isPublic: {
      type: Boolean,
      default: false
    },
    sharedWith: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      accessLevel: {
        type: String,
        enum: ['VIEW', 'COMMENT', 'EDIT'],
        default: 'VIEW'
      },
      sharedDate: {
        type: Date,
        default: Date.now
      }
    }]
  },
  tags: [{
    type: String,
    trim: true
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Instance method to generate report data
financialReportSchema.methods.generateReportData = async function() {
  try {
    this.status = 'GENERATING';
    await this.save();

    const Expense = mongoose.model('Expense');
    const BudgetAllocation = mongoose.model('BudgetAllocation');
    const ProjectBudget = mongoose.model('ProjectBudget');

    // Get project budget
    const projectBudget = await ProjectBudget.findOne({ project: this.project });
    
    // Get all expenses for the project within the report period (including auto-approved)
    const expenses = await Expense.find({
      project: this.project,
      expenseDate: {
        $gte: this.reportPeriod.startDate,
        $lte: this.reportPeriod.endDate
      },
      $or: [
        { status: 'APPROVED' },
        { approvalStatus: 'AUTO_APPROVED' },
        { approvalStatus: 'APPROVED' }
      ],
      isActive: true
    }).populate('category submittedBy');

    // Generate summary data
    const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const summary = {
      totalBudget: projectBudget ? projectBudget.totalBudget : 0,
      totalSpent,
      remainingBudget: projectBudget ? projectBudget.totalBudget - totalSpent : 0,
      utilizationPercentage: projectBudget && projectBudget.totalBudget > 0 
        ? Math.round((totalSpent / projectBudget.totalBudget) * 100) 
        : 0,
      numberOfExpenses: expenses.length,
      averageExpenseAmount: expenses.length > 0 ? totalSpent / expenses.length : 0
    };

    // Generate category breakdown
    const categoryMap = new Map();
    expenses.forEach(expense => {
      const categoryId = expense.category._id.toString();
      if (!categoryMap.has(categoryId)) {
        categoryMap.set(categoryId, {
          categoryId: expense.category._id,
          categoryName: expense.category.name,
          spent: 0,
          expenseCount: 0
        });
      }
      const category = categoryMap.get(categoryId);
      category.spent += expense.amount;
      category.expenseCount++;
    });

    const categoryBreakdown = Array.from(categoryMap.values());

    // Generate time-based data (monthly)
    const timeMap = new Map();
    expenses.forEach(expense => {
      const monthKey = expense.expenseDate.toISOString().substring(0, 7); // YYYY-MM
      if (!timeMap.has(monthKey)) {
        timeMap.set(monthKey, {
          period: monthKey,
          totalSpent: 0,
          expenseCount: 0
        });
      }
      const timeData = timeMap.get(monthKey);
      timeData.totalSpent += expense.amount;
      timeData.expenseCount++;
    });

    const timeBasedData = Array.from(timeMap.values()).map(item => ({
      ...item,
      averageExpense: item.expenseCount > 0 ? item.totalSpent / item.expenseCount : 0
    }));

    // Generate team expenses
    const teamMap = new Map();
    expenses.forEach(expense => {
      const userId = expense.submittedBy._id.toString();
      if (!teamMap.has(userId)) {
        teamMap.set(userId, {
          userId: expense.submittedBy._id,
          userName: `${expense.submittedBy.firstName} ${expense.submittedBy.lastName}`,
          totalExpenses: 0,
          expenseCount: 0,
          categories: new Map()
        });
      }
      const teamData = teamMap.get(userId);
      teamData.totalExpenses += expense.amount;
      teamData.expenseCount++;

      const categoryName = expense.category.name;
      if (!teamData.categories.has(categoryName)) {
        teamData.categories.set(categoryName, { categoryName, amount: 0, count: 0 });
      }
      const categoryData = teamData.categories.get(categoryName);
      categoryData.amount += expense.amount;
      categoryData.count++;
    });

    const teamExpenses = Array.from(teamMap.values()).map(team => ({
      ...team,
      averageExpense: team.expenseCount > 0 ? team.totalExpenses / team.expenseCount : 0,
      categories: Array.from(team.categories.values())
    }));

    // Get top 10 expenses
    const topExpenses = expenses
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map(expense => ({
        expenseId: expense._id,
        title: expense.title,
        amount: expense.amount,
        category: expense.category.name,
        submittedBy: `${expense.submittedBy.firstName} ${expense.submittedBy.lastName}`,
        date: expense.expenseDate
      }));

    this.data = {
      summary,
      categoryBreakdown,
      timeBasedData,
      teamExpenses,
      topExpenses
    };

    this.status = 'COMPLETED';
    await this.save();

    return this;
  } catch (error) {
    this.status = 'FAILED';
    await this.save();
    throw error;
  }
};

// Indexes
financialReportSchema.index({ project: 1 });
financialReportSchema.index({ reportType: 1 });
financialReportSchema.index({ generatedBy: 1 });
financialReportSchema.index({ status: 1 });
financialReportSchema.index({ 'reportPeriod.startDate': 1, 'reportPeriod.endDate': 1 });

module.exports = mongoose.model('FinancialReport', financialReportSchema);
