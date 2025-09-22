const Expense = require('../models/Expense');
const ExpenseCategory = require('../models/ExpenseCategory');
const BudgetAllocation = require('../models/BudgetAllocation');
const ProjectBudget = require('../models/ProjectBudget');
const Project = require('../models/Projects');
const geminiFinancialService = require('../services/geminiFinancialService');

// Create expense
exports.createExpense = async (req, res) => {
  try {
    console.log('=== CREATE EXPENSE START ===');
    console.log('Request body:', req.body);
    console.log('Request file:', req.file);
    console.log('User:', req.user);

    // Check user permissions for expense creation
    if (req.user.userType === 'EXTERNAL') {
      return res.status(403).json({ 
        error: 'External users cannot create expenses. You can only view the workflow.' 
      });
    }

    const {
      categoryId,
      title,
      description,
      amount,
      currency,
      expenseType,
      expenseDate,
      tags,
      vendor,
      billableToClient,
      clientMarkup,
      notes
    } = req.body;

    // Get projectId from URL params
    const { projectId } = req.params;

    // Validate required fields
    if (!projectId || !categoryId || !title || !amount) {
      return res.status(400).json({ 
        error: 'Missing required fields: projectId, categoryId, title, amount' 
      });
    }

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Validate category exists
    const category = await ExpenseCategory.findById(categoryId);
    if (!category) {
      return res.status(404).json({ error: 'Expense category not found' });
    }

    // Get budget allocation for this category
    const budgetAllocation = await BudgetAllocation.findOne({
      project: projectId,
      category: categoryId,
      isActive: true
    });

    if (!budgetAllocation) {
      return res.status(400).json({ 
        error: 'No budget allocation found for this category. Please create a budget allocation first.',
        details: {
          categoryName: category.name,
          projectId: projectId
        }
      });
    }

    // Check if expense amount exceeds remaining budget for this category
    const expenseAmount = parseFloat(amount);
    
    // Get current total spent amount for this category (only approved expenses)
    const currentSpentAggregation = await Expense.aggregate([
      {
        $match: {
          project: projectId,
          category: categoryId,
          $or: [
            { status: 'APPROVED' },
            { approvalStatus: 'AUTO_APPROVED' },
            { approvalStatus: 'APPROVED' }
          ],
          isActive: true
        }
      },
      {
        $group: {
          _id: null,
          totalSpent: { $sum: '$amount' }
        }
      }
    ]);

    const currentSpent = currentSpentAggregation.length > 0 ? currentSpentAggregation[0].totalSpent : 0;
    const remainingBudget = budgetAllocation.allocatedAmount - currentSpent;
    
    console.log('Budget validation:', {
      categoryId: categoryId,
      categoryName: category.name,
      allocatedAmount: budgetAllocation.allocatedAmount,
      currentSpent: currentSpent,
      remainingBudget: remainingBudget,
      expenseAmount: expenseAmount,
      wouldExceed: expenseAmount > remainingBudget
    });

    if (expenseAmount > remainingBudget) {
      return res.status(400).json({ 
        error: 'Expense amount exceeds remaining budget for this category',
        details: {
          categoryName: category.name,
          allocatedBudget: budgetAllocation.allocatedAmount,
          currentSpent: currentSpent,
          remainingBudget: remainingBudget,
          requestedAmount: expenseAmount,
          overBudgetBy: expenseAmount - remainingBudget
        }
      });
    }

    // Additional check: ensure expense doesn't exceed overall project budget
    const ProjectBudget = require('../models/ProjectBudget');
    const projectBudget = await ProjectBudget.findOne({ project: projectId, isActive: true });
    
    if (projectBudget) {
      // Get total spent across all categories for this project
      const totalProjectSpentAggregation = await Expense.aggregate([
        {
          $match: {
            project: projectId,
            $or: [
              { status: 'APPROVED' },
              { approvalStatus: 'AUTO_APPROVED' },
              { approvalStatus: 'APPROVED' }
            ],
            isActive: true
          }
        },
        {
          $group: {
            _id: null,
            totalSpent: { $sum: '$amount' }
          }
        }
      ]);

      const totalProjectSpent = totalProjectSpentAggregation.length > 0 ? totalProjectSpentAggregation[0].totalSpent : 0;
      const projectRemainingBudget = projectBudget.totalBudget - totalProjectSpent;
      
      console.log('Project budget validation:', {
        projectTotalBudget: projectBudget.totalBudget,
        totalProjectSpent: totalProjectSpent,
        projectRemainingBudget: projectRemainingBudget,
        expenseAmount: expenseAmount,
        wouldExceedProject: expenseAmount > projectRemainingBudget
      });

      if (expenseAmount > projectRemainingBudget) {
        return res.status(400).json({ 
          error: 'Expense amount exceeds remaining project budget',
          details: {
            projectTotalBudget: projectBudget.totalBudget,
            totalProjectSpent: totalProjectSpent,
            projectRemainingBudget: projectRemainingBudget,
            requestedAmount: expenseAmount,
            overBudgetBy: expenseAmount - projectRemainingBudget,
            categoryName: category.name
          }
        });
      }
    }

    // Handle receipt file upload
    let receiptUrl = null;
    let receiptPublicId = null;
    if (req.file) {
      receiptUrl = req.file.path;
      receiptPublicId = req.file.filename;
    }

    // Generate AI suggestions for the expense
    let aiSuggestions = null;
    try {
      aiSuggestions = await geminiFinancialService.suggestExpenseCategories(
        title,
        description || '',
        amount
      );
    } catch (aiError) {
      console.error('AI suggestions failed:', aiError);
    }

    // Create expense
    const expense = new Expense({
      project: projectId,
      category: categoryId,
      budgetAllocation: budgetAllocation ? budgetAllocation._id : null,
      title,
      description,
      amount: parseFloat(amount),
      currency: currency || 'USD',
      expenseType: expenseType || 'OTHER',
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      submittedBy: req.user._id,
      tags: tags ? (Array.isArray(tags) ? tags : tags.split(',')) : [],
      vendor,
      billableToClient: billableToClient === 'true' || billableToClient === true,
      clientMarkup: clientMarkup ? parseFloat(clientMarkup) : 0,
      notes,
      receiptUrl,
      receiptPublicId
    });

    const savedExpense = await expense.save();

    // Populate the saved expense
    const populatedExpense = await Expense.findById(savedExpense._id)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('submittedBy', 'firstName lastName avatar')
      .populate('budgetAllocation');

    // Generate approval analysis if amount is significant
    let approvalAnalysis = null;
    if (amount >= 100) {
      try {
        const projectBudget = await ProjectBudget.findOne({ project: projectId });
        const spendingHistory = await Expense.aggregate([
          {
            $match: {
              submittedBy: req.user._id,
              status: 'APPROVED'
            }
          },
          {
            $group: {
              _id: null,
              totalBySubmitter: { $sum: '$amount' },
              averageExpense: { $avg: '$amount' },
              count: { $sum: 1 }
            }
          }
        ]);

        const projectContext = {
          remainingBudget: projectBudget ? projectBudget.remainingAmount : 0,
          categoryBudgetRemaining: budgetAllocation ? budgetAllocation.remainingAmount : 0,
          deadline: project.endDate
        };

        const historyData = spendingHistory[0] || {
          totalBySubmitter: 0,
          averageExpense: 0,
          similarExpenses: 0
        };

        approvalAnalysis = await geminiFinancialService.analyzeExpenseForApproval(
          {
            title,
            amount: parseFloat(amount),
            category: category.name,
            description: description || '',
            submittedBy: `${req.user.firstName} ${req.user.lastName}`
          },
          projectContext,
          historyData
        );
      } catch (aiError) {
        console.error('Approval analysis failed:', aiError);
      }
    }

    console.log('Expense created successfully:', savedExpense._id);
    res.status(201).json({
      expense: populatedExpense,
      aiSuggestions,
      approvalAnalysis
    });

  } catch (error) {
    console.error('=== CREATE EXPENSE ERROR ===');
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get project expenses
exports.getProjectExpenses = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { 
      status, 
      category, 
      submittedBy, 
      startDate, 
      endDate, 
      page = 1, 
      limit = 20,
      sortBy = 'expenseDate',
      sortOrder = 'desc'
    } = req.query;

    // Build query
    let query = { project: projectId, isActive: true };

    if (status) query.status = status;
    if (category) query.category = category;
    if (submittedBy) query.submittedBy = submittedBy;

    if (startDate || endDate) {
      query.expenseDate = {};
      if (startDate) query.expenseDate.$gte = new Date(startDate);
      if (endDate) query.expenseDate.$lte = new Date(endDate);
    }

    // Handle user permissions
    if (req.user.userType !== 'ADMIN') {
      // Non-admin users can only see their own expenses and approved expenses from others
      query.$or = [
        { submittedBy: req.user._id },
        { status: 'APPROVED' }
      ];
    }

    const skip = (page - 1) * limit;
    const sortDirection = sortOrder === 'desc' ? -1 : 1;

    const expenses = await Expense.find(query)
      .populate('category', 'name color icon')
      .populate('submittedBy', 'firstName lastName avatar')
      .populate('approvedBy', 'firstName lastName')
      .sort({ [sortBy]: sortDirection })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Expense.countDocuments(query);

    // Calculate summary statistics
    const summaryStats = await Expense.aggregate([
      { $match: { ...query, status: 'APPROVED' } },
      {
        $group: {
          _id: null,
          totalApproved: { $sum: '$amount' },
          avgExpense: { $avg: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    const summary = summaryStats[0] || {
      totalApproved: 0,
      avgExpense: 0,
      count: 0
    };

    res.status(200).json({
      expenses,
      summary,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });

  } catch (error) {
    console.error('Error getting project expenses:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get single expense
exports.getExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;

    const expense = await Expense.findById(expenseId)
      .populate('project', 'title status')
      .populate('category', 'name color icon description')
      .populate('submittedBy', 'firstName lastName avatar email')
      .populate('approvedBy', 'firstName lastName avatar')
      .populate('budgetAllocation');

    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    // Check permissions
    if (req.user.userType !== 'ADMIN' && 
        !expense.submittedBy._id.equals(req.user._id) && 
        expense.status !== 'APPROVED') {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.status(200).json(expense);

  } catch (error) {
    console.error('Error getting expense:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update expense
exports.updateExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;
    const {
      title,
      description,
      amount,
      currency,
      expenseType,
      expenseDate,
      tags,
      vendor,
      billableToClient,
      clientMarkup,
      notes
    } = req.body;

    // Check user permissions for expense editing
    if (req.user.userType === 'EXTERNAL') {
      return res.status(403).json({ 
        error: 'External users cannot edit expenses. You can only view the workflow.' 
      });
    }

    const expense = await Expense.findById(expenseId);
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    // Check permissions - only submitter can edit pending expenses, admin can edit any
    if (req.user.userType !== 'ADMIN' && 
        (!expense.submittedBy.equals(req.user._id) || expense.status !== 'PENDING')) {
      return res.status(403).json({ error: 'Access denied. Can only edit your own pending expenses.' });
    }

    // Update fields
    if (title !== undefined) expense.title = title;
    if (description !== undefined) expense.description = description;
    if (amount !== undefined) expense.amount = amount;
    if (currency !== undefined) expense.currency = currency;
    if (expenseType !== undefined) expense.expenseType = expenseType;
    if (expenseDate !== undefined) expense.expenseDate = new Date(expenseDate);
    if (tags !== undefined) expense.tags = tags;
    if (vendor !== undefined) expense.vendor = vendor;
    if (billableToClient !== undefined) expense.billableToClient = billableToClient;
    if (clientMarkup !== undefined) expense.clientMarkup = clientMarkup;
    if (notes !== undefined) expense.notes = notes;

    const updatedExpense = await expense.save();

    const populatedExpense = await Expense.findById(updatedExpense._id)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('submittedBy', 'firstName lastName avatar')
      .populate('approvedBy', 'firstName lastName');

    res.status(200).json(populatedExpense);

  } catch (error) {
    console.error('Error updating expense:', error);
    res.status(500).json({ error: error.message });
  }
};

// Approve expense
exports.approveExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;
    const { notes } = req.body;

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const expense = await Expense.findById(expenseId);
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    if (expense.status !== 'PENDING' && expense.approvalStatus !== 'PENDING_APPROVAL') {
      return res.status(400).json({ error: 'Expense is not pending approval' });
    }

    await expense.approve(req.user._id, notes);

    const approvedExpense = await Expense.findById(expenseId)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('submittedBy', 'firstName lastName avatar')
      .populate('approvedBy', 'firstName lastName');

    res.status(200).json({
      message: 'Expense approved successfully',
      expense: approvedExpense
    });

  } catch (error) {
    console.error('Error approving expense:', error);
    res.status(500).json({ error: error.message });
  }
};

// Reject expense
exports.rejectExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;
    const { reason } = req.body;

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    if (!reason || reason.trim().length === 0) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    const expense = await Expense.findById(expenseId);
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    if (expense.status !== 'PENDING' && expense.approvalStatus !== 'PENDING_APPROVAL') {
      return res.status(400).json({ error: 'Expense is not pending approval' });
    }

    await expense.reject(req.user._id, reason);

    const rejectedExpense = await Expense.findById(expenseId)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('submittedBy', 'firstName lastName avatar')
      .populate('approvedBy', 'firstName lastName');

    res.status(200).json({
      message: 'Expense rejected successfully',
      expense: rejectedExpense
    });

  } catch (error) {
    console.error('Error rejecting expense:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get pending expenses for approval
exports.getPendingExpenses = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const pendingExpenses = await Expense.find({
      approvalStatus: 'PENDING_APPROVAL',
      isActive: true
    })
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('submittedBy', 'firstName lastName avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Expense.countDocuments({
      approvalStatus: 'PENDING_APPROVAL',
      isActive: true
    });

    res.status(200).json({
      expenses: pendingExpenses,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });

  } catch (error) {
    console.error('Error getting pending expenses:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get user's expenses
exports.getUserExpenses = async (req, res) => {
  try {
    const { 
      status, 
      projectId, 
      startDate, 
      endDate, 
      page = 1, 
      limit = 20 
    } = req.query;

    let query = { 
      submittedBy: req.user._id, 
      isActive: true 
    };

    if (status) query.status = status;
    if (projectId) query.project = projectId;

    if (startDate || endDate) {
      query.expenseDate = {};
      if (startDate) query.expenseDate.$gte = new Date(startDate);
      if (endDate) query.expenseDate.$lte = new Date(endDate);
    }

    const skip = (page - 1) * limit;

    const expenses = await Expense.find(query)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('approvedBy', 'firstName lastName')
      .sort({ expenseDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Expense.countDocuments(query);

    // Get user's expense statistics
    const stats = await Expense.aggregate([
      { $match: { submittedBy: req.user._id, isActive: true } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      }
    ]);

    res.status(200).json({
      expenses,
      statistics: stats,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });

  } catch (error) {
    console.error('Error getting user expenses:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete expense
exports.deleteExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;

    // Check user permissions for expense deletion
    if (req.user.userType === 'EXTERNAL') {
      return res.status(403).json({ 
        error: 'External users cannot delete expenses. You can only view the workflow.' 
      });
    }

    // Only ADMIN can delete expenses (INTERNAL users cannot delete)
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ 
        error: 'Access denied. Only administrators can delete expenses.' 
      });
    }

    const expense = await Expense.findById(expenseId);
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    // Soft delete
    expense.isActive = false;
    await expense.save();

    res.status(200).json({ message: 'Expense deleted successfully' });

  } catch (error) {
    console.error('Error deleting expense:', error);
    res.status(500).json({ error: error.message });
  }
};
