const ProjectBudget = require('../models/ProjectBudget');
const BudgetAllocation = require('../models/BudgetAllocation');
const ExpenseCategory = require('../models/ExpenseCategory');
const Project = require('../models/Projects');
const Expense = require('../models/Expense');
const geminiFinancialService = require('../services/geminiFinancialService');

// Create project budget
exports.createProjectBudget = async (req, res) => {
  try {
    console.log('=== CREATE PROJECT BUDGET START ===');
    console.log('Request body:', req.body);
    console.log('User:', req.user);

    const { projectId, totalBudget, currency, budgetNotes, allocations } = req.body;

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Check if budget already exists for this project
    const existingBudget = await ProjectBudget.findOne({ project: projectId });
    if (existingBudget) {
      return res.status(400).json({ error: 'Budget already exists for this project' });
    }

    // Validate total budget
    if (!totalBudget || totalBudget <= 0) {
      return res.status(400).json({ error: 'Total budget must be greater than 0' });
    }

    // Create project budget
    const projectBudget = new ProjectBudget({
      project: projectId,
      totalBudget,
      currency: currency || 'USD',
      budgetNotes,
      createdBy: req.user._id
    });

    const savedBudget = await projectBudget.save();

    // Create budget allocations if provided
    if (allocations && Array.isArray(allocations)) {
      const totalAllocated = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
      
      if (totalAllocated > totalBudget) {
        return res.status(400).json({ 
          error: 'Total allocations cannot exceed total budget',
          details: { totalBudget, totalAllocated }
        });
      }

      const allocationPromises = allocations.map(allocation => {
        return new BudgetAllocation({
          projectBudget: savedBudget._id,
          project: projectId,
          category: allocation.categoryId,
          allocatedAmount: allocation.amount,
          allocationPercentage: Math.round((allocation.amount / totalBudget) * 100),
          createdBy: req.user._id
        }).save();
      });

      await Promise.all(allocationPromises);
    }

    // Populate and return the created budget
    const populatedBudget = await ProjectBudget.findById(savedBudget._id)
      .populate('project', 'title status')
      .populate('createdBy', 'firstName lastName');

    console.log('Project budget created successfully:', populatedBudget._id);
    res.status(201).json(populatedBudget);

  } catch (error) {
    console.error('=== CREATE PROJECT BUDGET ERROR ===');
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get project budget
exports.getProjectBudget = async (req, res) => {
  try {
    const { projectId } = req.params;

    const projectBudget = await ProjectBudget.findOne({ project: projectId })
      .populate('project', 'title status startDate endDate')
      .populate('createdBy', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Get budget allocations
    const allocations = await BudgetAllocation.find({ project: projectId })
      .populate('category', 'name color icon')
      .populate('createdBy', 'firstName lastName');

    // Generate AI insights
    let aiInsights = null;
    try {
      const project = await Project.findById(projectId);
      
      // Fetch project expenses for AI analysis
      const expenses = await Expense.find({ 
        project: projectId,
        status: { $in: ['APPROVED', 'PENDING', 'PAID'] }
      })
      .populate('category', 'name')
      .populate('submittedBy', 'firstName lastName')
      .sort({ expenseDate: -1 });

      const expensesData = expenses.map(expense => ({
        title: expense.title,
        amount: expense.amount,
        category: expense.category?.name || 'Uncategorized',
        status: expense.status,
        date: expense.expenseDate,
        submittedBy: `${expense.submittedBy?.firstName || ''} ${expense.submittedBy?.lastName || ''}`.trim()
      }));

      const budgetData = {
        totalBudget: projectBudget.totalBudget,
        spentAmount: projectBudget.spentAmount,
        remainingAmount: projectBudget.remainingAmount,
        utilizationPercentage: projectBudget.utilizationPercentage
      };

      // Only generate AI insights if we have sufficient data
      if (expensesData.length > 0 && budgetData.totalBudget > 0) {
        console.log('🔮 Generating AI insights with data:');
        console.log('Project:', project.title);
        console.log('Expenses count:', expensesData.length);
        console.log('Budget data:', budgetData);
        console.log('Sample expenses:', expensesData.slice(0, 3));
        
        try {
          aiInsights = await geminiFinancialService.generateFinancialInsights(
            project,
            expensesData,
            budgetData
          );
          console.log('✅ AI insights generated successfully');
          console.log('AI insights result:', JSON.stringify(aiInsights, null, 2));
        } catch (aiError) {
          console.error('❌ AI insights generation failed:', aiError);
          throw aiError;
        }
      } else {
        aiInsights = {
          healthStatus: "Insufficient Data",
          overallInsight: "AI insights will be available once there is sufficient financial data (expenses and budget allocations).",
          keyInsights: ["Project budget has been created", "Add expenses to generate AI insights"],
          budgetAnalysis: "No expense data available for analysis",
          recommendations: ["Add project expenses", "Create budget allocations", "Monitor spending patterns"],
          riskAssessment: "Unable to assess risks without expense data",
          forecast: "Forecast will be available after collecting spending history",
          nextSteps: ["Record first expenses", "Set up budget allocations", "Monitor project progress"]
        };
      }
    } catch (aiError) {
      console.error('AI insights generation failed:', aiError);
      aiInsights = {
        healthStatus: "Error",
        overallInsight: "AI insights temporarily unavailable due to service error.",
        keyInsights: ["AI service is currently unavailable"],
        budgetAnalysis: "Manual budget review recommended",
        recommendations: ["Check budget utilization manually", "Monitor expenses regularly"],
        riskAssessment: "Manual risk assessment required",
        forecast: "Manual forecasting recommended",
        nextSteps: ["Monitor expenses manually", "Review budget allocations"]
      };
    }

    res.status(200).json({
      budget: projectBudget,
      allocations,
      aiInsights
    });

  } catch (error) {
    console.error('Error getting project budget:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update project budget
exports.updateProjectBudget = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { totalBudget, currency, budgetNotes, warningThreshold, criticalThreshold } = req.body;

    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Check if user has permission to update (admin or creator)
    if (req.user.userType !== 'ADMIN' && !projectBudget.createdBy.equals(req.user._id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update budget fields
    if (totalBudget !== undefined) {
      if (totalBudget <= 0) {
        return res.status(400).json({ error: 'Total budget must be greater than 0' });
      }
      projectBudget.totalBudget = totalBudget;
    }

    if (currency) projectBudget.currency = currency;
    if (budgetNotes !== undefined) projectBudget.budgetNotes = budgetNotes;
    if (warningThreshold !== undefined) projectBudget.warningThreshold = warningThreshold;
    if (criticalThreshold !== undefined) projectBudget.criticalThreshold = criticalThreshold;

    projectBudget.lastModifiedBy = req.user._id;

    const updatedBudget = await projectBudget.save();

    const populatedBudget = await ProjectBudget.findById(updatedBudget._id)
      .populate('project', 'title status')
      .populate('createdBy', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.status(200).json(populatedBudget);

  } catch (error) {
    console.error('Error updating project budget:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get all project budgets (admin only)
exports.getAllProjectBudgets = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const { status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let query = { isActive: true };
    if (status) {
      query.budgetStatus = status;
    }

    const budgets = await ProjectBudget.find(query)
      .populate('project', 'title status startDate endDate client')
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ProjectBudget.countDocuments(query);

    res.status(200).json({
      budgets,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });

  } catch (error) {
    console.error('Error getting all project budgets:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get budget statistics
exports.getBudgetStatistics = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Get project budget
    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Get budget allocations with spending data
    const allocations = await BudgetAllocation.find({ project: projectId })
      .populate('category', 'name color icon');

    // Calculate statistics
    const totalAllocated = allocations.reduce((sum, allocation) => sum + allocation.allocatedAmount, 0);
    const totalSpent = allocations.reduce((sum, allocation) => sum + allocation.spentAmount, 0);
    const utilizationByCategory = allocations.map(allocation => ({
      category: allocation.category.name,
      allocated: allocation.allocatedAmount,
      spent: allocation.spentAmount,
      utilization: allocation.utilizationPercentage,
      status: allocation.status,
      color: allocation.category.color
    }));

    // Budget health indicators
    const healthIndicators = {
      overallHealth: projectBudget.budgetStatus,
      utilizationPercentage: projectBudget.utilizationPercentage,
      remainingBudget: projectBudget.remainingAmount,
      daysToDepletion: projectBudget.remainingAmount > 0 && totalSpent > 0 
        ? Math.ceil(projectBudget.remainingAmount / (totalSpent / 30)) // Rough estimation
        : null,
      categoriesOverBudget: allocations.filter(a => a.status === 'OVER_BUDGET').length,
      categoriesNearLimit: allocations.filter(a => a.status === 'NEAR_LIMIT').length
    };

    res.status(200).json({
      budget: projectBudget,
      statistics: {
        totalAllocated,
        totalSpent,
        utilizationByCategory,
        healthIndicators
      }
    });

  } catch (error) {
    console.error('Error getting budget statistics:', error);
    res.status(500).json({ error: error.message });
  }
};

// Generate budget optimization recommendations
exports.generateBudgetOptimization = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Get project data
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Get category breakdown
    const categoryBreakdown = await BudgetAllocation.find({ project: projectId })
      .populate('category', 'name');

    // Get team expenses (we'll implement this when we have the Expense model)
    const teamExpenses = []; // Placeholder for now

    // Generate AI optimization recommendations
    const optimization = await geminiFinancialService.generateBudgetOptimization(
      {
        title: project.title,
        totalBudget: projectBudget.totalBudget,
        spentAmount: projectBudget.spentAmount
      },
      categoryBreakdown.map(cat => ({
        categoryName: cat.category.name,
        allocated: cat.allocatedAmount,
        spent: cat.spentAmount,
        utilizationPercentage: cat.utilizationPercentage
      })),
      teamExpenses
    );

    res.status(200).json({
      projectId,
      optimization,
      generatedAt: new Date()
    });

  } catch (error) {
    console.error('Error generating budget optimization:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete project budget
exports.deleteProjectBudget = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Soft delete by setting isActive to false
    projectBudget.isActive = false;
    await projectBudget.save();

    // Also deactivate related budget allocations
    await BudgetAllocation.updateMany(
      { project: projectId },
      { isActive: false }
    );

    res.status(200).json({ message: 'Project budget deleted successfully' });

  } catch (error) {
    console.error('Error deleting project budget:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get financial dashboard data for a project
exports.getProjectFinancialDashboard = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get project budget
    const budget = await ProjectBudget.findOne({ project: projectId, isActive: true });
    if (!budget) {
      return res.status(404).json({ 
        error: 'No financial data available for this project. Create a budget first.' 
      });
    }

    // Get budget allocations
    const allocations = await BudgetAllocation.find({ 
      projectBudget: budget._id, 
      isActive: true 
    }).populate('category');

    // Get all approved expenses for this project (including auto-approved)
    const Expense = require('../models/Expense');
    const approvedExpenses = await Expense.find({ 
      project: projectId, 
      $or: [
        { status: 'APPROVED' },
        { approvalStatus: 'AUTO_APPROVED' },
        { approvalStatus: 'APPROVED' }
      ],
      isActive: true 
    }).populate('category', 'name color').populate('submittedBy', 'firstName lastName');

    console.log('🔍 Dashboard Debug - ProjectId:', projectId);
    console.log('🔍 Dashboard Debug - Found approved expenses:', approvedExpenses.length);
    console.log('🔍 Dashboard Debug - Approved expenses details:', approvedExpenses.map(e => ({
      id: e._id,
      title: e.title,
      amount: e.amount,
      status: e.status,
      approvalStatus: e.approvalStatus,
      isActive: e.isActive
    })));

    // Get all expenses for debugging
    const allExpenses = await Expense.find({ project: projectId });
    console.log('🔍 Dashboard Debug - All expenses for project:', allExpenses.map(e => ({
      id: e._id,
      title: e.title,
      amount: e.amount,
      status: e.status,
      approvalStatus: e.approvalStatus,
      isActive: e.isActive
    })));

    // Get recent expenses (last 10)
    const recentExpenses = await Expense.find({ 
      project: projectId,
      isActive: true 
    })
    .populate('category', 'name color')
    .populate('submittedBy', 'firstName lastName')
    .sort({ createdAt: -1 })
    .limit(10);

    // Calculate actual spending by category
    const categorySpending = {};
    let totalSpent = 0;

    approvedExpenses.forEach(expense => {
      const categoryId = expense.category._id.toString();
      const categoryName = expense.category.name;
      
      if (!categorySpending[categoryId]) {
        categorySpending[categoryId] = {
          categoryName,
          totalSpent: 0,
          expenseCount: 0
        };
      }
      
      categorySpending[categoryId].totalSpent += expense.amount;
      categorySpending[categoryId].expenseCount += 1;
      totalSpent += expense.amount;
    });

    // Calculate budget status
    const remaining = budget.totalBudget - totalSpent;
    const utilizationPercentage = (totalSpent / budget.totalBudget) * 100;

    let status = 'WITHIN_BUDGET';
    if (utilizationPercentage >= 100) {
      status = 'OVER_BUDGET';
    } else if (utilizationPercentage >= 80) {
      status = 'NEAR_LIMIT';
    }

    // Update allocations with actual spending
    const updatedAllocations = allocations.map(allocation => {
      const categoryId = allocation.category._id.toString();
      const actualSpent = categorySpending[categoryId]?.totalSpent || 0;
      
      return {
        id: allocation._id,
        category: allocation.category.name,
        categoryId: allocation.category._id,
        allocated: allocation.allocatedAmount,
        spent: actualSpent,
        remaining: allocation.allocatedAmount - actualSpent,
        utilizationPercentage: allocation.allocatedAmount > 0 ? (actualSpent / allocation.allocatedAmount) * 100 : 0,
        expenseCount: categorySpending[categoryId]?.expenseCount || 0
      };
    });

    // Prepare spending by category for charts
    const categorySpendingArray = Object.values(categorySpending).map(cat => ({
      name: cat.categoryName,
      amount: cat.totalSpent,
      count: cat.expenseCount
    }));

    // Generate monthly trend (last 6 months)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      
      const monthlySpent = approvedExpenses
        .filter(expense => {
          const expenseDate = new Date(expense.expenseDate);
          return expenseDate >= startOfMonth && expenseDate <= endOfMonth;
        })
        .reduce((sum, expense) => sum + expense.amount, 0);
      
      monthlyTrend.push({
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        amount: monthlySpent
      });
    }

    // Generate AI insights using Gemini
    let aiInsights = null;
    try {
      // Prepare expenses data for AI analysis
      const expensesData = approvedExpenses.map(expense => ({
        title: expense.title,
        amount: expense.amount,
        category: expense.category?.name || 'Uncategorized',
        status: expense.status,
        date: expense.expenseDate,
        submittedBy: `${expense.submittedBy?.firstName || ''} ${expense.submittedBy?.lastName || ''}`.trim()
      }));

      const budgetData = {
        totalBudget: budget.totalBudget,
        spentAmount: totalSpent,
        remainingAmount: remaining,
        utilizationPercentage: utilizationPercentage
      };

      // Only generate AI insights if we have sufficient data
      if (expensesData.length > 0 && budgetData.totalBudget > 0) {
        console.log('🔮 Dashboard - Generating AI insights with data:');
        console.log('Project:', project.title);
        console.log('Expenses count:', expensesData.length);
        console.log('Budget data:', budgetData);
        console.log('Sample expenses:', expensesData.slice(0, 3));
        
        try {
          aiInsights = await geminiFinancialService.generateFinancialInsights(
            project,
            expensesData,
            budgetData
          );
          console.log('✅ Dashboard - AI insights generated successfully');
          console.log('AI insights result:', JSON.stringify(aiInsights, null, 2));
        } catch (aiError) {
          console.error('❌ Dashboard - AI insights generation failed:', aiError);
          // Fallback to basic insights if AI fails
          aiInsights = {
            healthStatus: "Warning",
            overallInsight: `AI service temporarily unavailable. Project is ${status.toLowerCase().replace('_', ' ')}. ${remaining > 0 ? `$${remaining.toFixed(2)} remaining in budget.` : 'Budget exceeded!'}`,
            keyInsights: ["AI insights temporarily unavailable", "Manual monitoring recommended"],
            budgetAnalysis: `Budget utilization: ${utilizationPercentage.toFixed(1)}%`,
            recommendations: ["Monitor expenses manually", "Check budget regularly"],
            riskAssessment: `${status === 'OVER_BUDGET' ? 'High' : status === 'NEAR_LIMIT' ? 'Medium' : 'Low'} risk level`,
            forecast: "AI forecast unavailable - manual review recommended",
            nextSteps: ["Review current expenses", "Monitor remaining budget"]
          };
        }
      } else {
        aiInsights = {
          healthStatus: "Insufficient Data",
          overallInsight: "AI insights will be available once there is sufficient financial data (expenses and budget allocations).",
          keyInsights: ["Project budget has been created", "Add expenses to generate AI insights"],
          budgetAnalysis: "No expense data available for analysis",
          recommendations: ["Add project expenses", "Create budget allocations", "Monitor spending patterns"],
          riskAssessment: "Unable to assess risks without expense data",
          forecast: "Forecast will be available after collecting spending history",
          nextSteps: ["Record first expenses", "Set up budget allocations", "Monitor project progress"]
        };
      }
    } catch (error) {
      console.error('Error generating AI insights:', error);
      aiInsights = {
        healthStatus: "Error",
        overallInsight: `Project is ${status.toLowerCase().replace('_', ' ')}. ${remaining > 0 ? `$${remaining.toFixed(2)} remaining in budget.` : 'Budget exceeded!'}`,
        keyInsights: ["AI service error"],
        budgetAnalysis: `Budget utilization: ${utilizationPercentage.toFixed(1)}%`,
        recommendations: ["Manual budget review recommended"],
        riskAssessment: "Manual risk assessment needed",
        forecast: "Manual forecast required",
        nextSteps: ["Review expenses manually"]
      };
    }

    // Prepare dashboard data
    const dashboardData = {
      budget: {
        total: budget.totalBudget,
        spent: totalSpent,
        remaining: remaining,
        currency: budget.currency,
        utilizationPercentage: utilizationPercentage,
        status: status
      },
      allocations: updatedAllocations,
      categorySpending: categorySpendingArray,
      monthlyTrend: monthlyTrend,
      recentExpenses: recentExpenses.map(expense => ({
        id: expense._id,
        title: expense.title,
        amount: expense.amount,
        category: expense.category.name,
        submittedBy: `${expense.submittedBy.firstName} ${expense.submittedBy.lastName}`,
        date: expense.createdAt,
        status: expense.status
      })),
      aiInsights: aiInsights
    };

    res.status(200).json(dashboardData);

  } catch (error) {
    console.error('Error getting financial dashboard:', error);
    res.status(500).json({ error: error.message });
  }
};
