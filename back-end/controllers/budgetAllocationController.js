const BudgetAllocation = require('../models/BudgetAllocation');
const ProjectBudget = require('../models/ProjectBudget');
const ExpenseCategory = require('../models/ExpenseCategory');
const Project = require('../models/Projects');

// Create budget allocation
exports.createBudgetAllocation = async (req, res) => {
  try {
    console.log('=== CREATE BUDGET ALLOCATION START ===');
    console.log('Request body:', req.body);
    console.log('User:', req.user);

    // Only ADMIN can create budget allocations
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ 
        error: 'Access denied. Only administrators can create budget allocations.' 
      });
    }

    const { projectId, categoryId, allocatedAmount, notes } = req.body;

    // Validate required fields
    if (!projectId || !categoryId || !allocatedAmount) {
      return res.status(400).json({ 
        error: 'Missing required fields: projectId, categoryId, allocatedAmount' 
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

    // Get project budget
    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      console.log('❌ Project budget not found for project:', projectId);
      return res.status(404).json({ error: 'Project budget not found. Create project budget first.' });
    }
    console.log('✅ Project budget found:', projectBudget.totalBudget);

    // Check if allocation already exists for this project and category (including inactive ones)
    const existingAllocation = await BudgetAllocation.findOne({
      project: projectId,
      category: categoryId
    });

    if (existingAllocation) {
      if (existingAllocation.isActive) {
        console.log('❌ Active allocation already exists:', existingAllocation._id);
        return res.status(400).json({ 
          error: 'Budget allocation already exists for this project and category',
          existingAllocationId: existingAllocation._id
        });
      } else {
        // Reactivate and update the existing inactive allocation
        console.log('♻️ Reactivating existing allocation:', existingAllocation._id);
        
        // Check if total allocations would exceed project budget (excluding this one since we're updating it)
        const otherActiveAllocations = await BudgetAllocation.find({
          project: projectId,
          isActive: true,
          _id: { $ne: existingAllocation._id }
        });

        const totalOtherAllocations = otherActiveAllocations.reduce(
          (sum, allocation) => sum + allocation.allocatedAmount, 
          0
        );

        if (totalOtherAllocations + allocatedAmount > projectBudget.totalBudget) {
          console.log('❌ Budget exceeded - Total other allocations:', totalOtherAllocations, 'Requested:', allocatedAmount, 'Project budget:', projectBudget.totalBudget);
          return res.status(400).json({ 
            error: 'Total allocations would exceed project budget',
            details: {
              projectBudget: projectBudget.totalBudget,
              existingAllocations: totalOtherAllocations,
              requestedAllocation: allocatedAmount,
              availableBudget: projectBudget.totalBudget - totalOtherAllocations
            }
          });
        }

        // Update and reactivate the existing allocation
        const allocationPercentage = Math.round((allocatedAmount / projectBudget.totalBudget) * 100);
        
        existingAllocation.allocatedAmount = allocatedAmount;
        existingAllocation.allocationPercentage = allocationPercentage;
        existingAllocation.spendingLimit = allocatedAmount;
        existingAllocation.notes = notes || existingAllocation.notes;
        existingAllocation.isActive = true;
        existingAllocation.lastModifiedBy = req.user._id;
        existingAllocation.spentAmount = 0; // Reset spent amount for reactivated allocation
        existingAllocation.status = 'WITHIN_BUDGET'; // Reset status

        const updatedAllocation = await existingAllocation.save();

        // Populate and return the updated allocation
        const populatedAllocation = await BudgetAllocation.findById(updatedAllocation._id)
          .populate('project', 'title status')
          .populate('category', 'name color icon')
          .populate('createdBy', 'firstName lastName')
          .populate('lastModifiedBy', 'firstName lastName');

        console.log('✅ Allocation reactivated successfully:', updatedAllocation._id);
        return res.status(200).json({
          ...populatedAllocation.toObject(),
          message: 'Existing allocation has been reactivated and updated'
        });
      }
    }

    // Check if total allocations would exceed project budget
    const existingAllocations = await BudgetAllocation.find({
      project: projectId,
      isActive: true
    });

    const totalExistingAllocations = existingAllocations.reduce(
      (sum, allocation) => sum + allocation.allocatedAmount, 
      0
    );

    if (totalExistingAllocations + allocatedAmount > projectBudget.totalBudget) {
      console.log('❌ Budget exceeded - Total existing:', totalExistingAllocations, 'Requested:', allocatedAmount, 'Project budget:', projectBudget.totalBudget);
      return res.status(400).json({ 
        error: 'Total allocations would exceed project budget',
        details: {
          projectBudget: projectBudget.totalBudget,
          existingAllocations: totalExistingAllocations,
          requestedAllocation: allocatedAmount,
          availableBudget: projectBudget.totalBudget - totalExistingAllocations
        }
      });
    }

    // Calculate allocation percentage
    const allocationPercentage = Math.round((allocatedAmount / projectBudget.totalBudget) * 100);

    // Create budget allocation
    const budgetAllocation = new BudgetAllocation({
      projectBudget: projectBudget._id,
      project: projectId,
      category: categoryId,
      allocatedAmount,
      allocationPercentage,
      spendingLimit: allocatedAmount,
      notes,
      createdBy: req.user._id
    });

    const savedAllocation = await budgetAllocation.save();

    // Populate and return the created allocation
    const populatedAllocation = await BudgetAllocation.findById(savedAllocation._id)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('createdBy', 'firstName lastName');

    console.log('Budget allocation created successfully:', savedAllocation._id);
    res.status(201).json(populatedAllocation);

  } catch (error) {
    console.error('=== CREATE BUDGET ALLOCATION ERROR ===');
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get project budget allocations
exports.getProjectBudgetAllocations = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get budget allocations
    const allocations = await BudgetAllocation.find({
      project: projectId,
      isActive: true
    })
      .populate('category', 'name color icon description')
      .populate('createdBy', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName')
      .sort({ createdAt: -1 });

    // Get project budget for context
    const projectBudget = await ProjectBudget.findOne({ project: projectId });

    // Calculate summary statistics
    const totalAllocated = allocations.reduce((sum, allocation) => sum + allocation.allocatedAmount, 0);
    const totalSpent = allocations.reduce((sum, allocation) => sum + allocation.spentAmount, 0);
    const totalRemaining = allocations.reduce((sum, allocation) => sum + allocation.remainingAmount, 0);

    const summary = {
      totalAllocated,
      totalSpent,
      totalRemaining,
      unallocatedBudget: projectBudget ? projectBudget.totalBudget - totalAllocated : 0,
      allocationCount: allocations.length,
      overBudgetCategories: allocations.filter(a => a.status === 'OVER_BUDGET').length,
      nearLimitCategories: allocations.filter(a => a.status === 'NEAR_LIMIT').length
    };

    res.status(200).json({
      allocations,
      summary,
      projectBudget
    });

  } catch (error) {
    console.error('Error getting project budget allocations:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update budget allocation
exports.updateBudgetAllocation = async (req, res) => {
  try {
    const { allocationId } = req.params;
    const { allocatedAmount, spendingLimit, warningThreshold, notes } = req.body;

    // Only ADMIN can update budget allocations
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ 
        error: 'Access denied. Only administrators can update budget allocations.' 
      });
    }

    const allocation = await BudgetAllocation.findById(allocationId);
    if (!allocation) {
      return res.status(404).json({ error: 'Budget allocation not found' });
    }

    // If allocatedAmount is being updated, check total budget constraint
    if (allocatedAmount !== undefined && allocatedAmount !== allocation.allocatedAmount) {
      const projectBudget = await ProjectBudget.findById(allocation.projectBudget);
      if (!projectBudget) {
        return res.status(404).json({ error: 'Project budget not found' });
      }

      // Get other allocations for this project
      const otherAllocations = await BudgetAllocation.find({
        project: allocation.project,
        _id: { $ne: allocationId },
        isActive: true
      });

      const totalOtherAllocations = otherAllocations.reduce(
        (sum, otherAllocation) => sum + otherAllocation.allocatedAmount, 
        0
      );

      if (totalOtherAllocations + allocatedAmount > projectBudget.totalBudget) {
        return res.status(400).json({ 
          error: 'Total allocations would exceed project budget',
          details: {
            projectBudget: projectBudget.totalBudget,
            otherAllocations: totalOtherAllocations,
            requestedAllocation: allocatedAmount,
            availableBudget: projectBudget.totalBudget - totalOtherAllocations
          }
        });
      }

      // Update allocation amount and percentage
      allocation.allocatedAmount = allocatedAmount;
      allocation.allocationPercentage = Math.round((allocatedAmount / projectBudget.totalBudget) * 100);
    }

    // Update other fields
    if (spendingLimit !== undefined) allocation.spendingLimit = spendingLimit;
    if (warningThreshold !== undefined) allocation.warningThreshold = warningThreshold;
    if (notes !== undefined) allocation.notes = notes;

    allocation.lastModifiedBy = req.user._id;

    const updatedAllocation = await allocation.save();

    const populatedAllocation = await BudgetAllocation.findById(updatedAllocation._id)
      .populate('project', 'title status')
      .populate('category', 'name color icon')
      .populate('createdBy', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.status(200).json(populatedAllocation);

  } catch (error) {
    console.error('Error updating budget allocation:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete budget allocation
exports.deleteBudgetAllocation = async (req, res) => {
  try {
    const { allocationId } = req.params;

    const allocation = await BudgetAllocation.findById(allocationId);
    if (!allocation) {
      return res.status(404).json({ error: 'Budget allocation not found' });
    }

    // Check permissions - only admin can delete allocations
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    // Check if there are any expenses against this allocation
    const Expense = require('../models/Expense');
    const expenseCount = await Expense.countDocuments({
      budgetAllocation: allocationId,
      isActive: true
    });

    if (expenseCount > 0) {
      return res.status(400).json({ 
        error: `Cannot delete allocation. It has ${expenseCount} associated expenses.`,
        suggestion: 'Consider deactivating the allocation instead.'
      });
    }

    // Soft delete by setting isActive to false
    allocation.isActive = false;
    allocation.lastModifiedBy = req.user._id;
    await allocation.save();

    res.status(200).json({ message: 'Budget allocation deleted successfully' });

  } catch (error) {
    console.error('Error deleting budget allocation:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get allocation statistics
exports.getAllocationStatistics = async (req, res) => {
  try {
    const { allocationId } = req.params;

    const allocation = await BudgetAllocation.findById(allocationId)
      .populate('project', 'title status')
      .populate('category', 'name color icon');

    if (!allocation) {
      return res.status(404).json({ error: 'Budget allocation not found' });
    }

    // Get expenses for this allocation
    const Expense = require('../models/Expense');
    const expenses = await Expense.find({
      budgetAllocation: allocationId,
      isActive: true
    })
      .populate('submittedBy', 'firstName lastName')
      .sort({ expenseDate: -1 });

    // Calculate expense statistics
    const approvedExpenses = expenses.filter(exp => exp.status === 'APPROVED');
    const pendingExpenses = expenses.filter(exp => exp.status === 'PENDING');
    const rejectedExpenses = expenses.filter(exp => exp.status === 'REJECTED');

    const totalApproved = approvedExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const totalPending = pendingExpenses.reduce((sum, exp) => sum + exp.amount, 0);

    // Get monthly spending trend
    const monthlyTrend = await Expense.aggregate([
      {
        $match: {
          budgetAllocation: allocation._id,
          status: 'APPROVED',
          isActive: true
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$expenseDate' },
            month: { $month: '$expenseDate' }
          },
          totalAmount: { $sum: '$amount' },
          expenseCount: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    const statistics = {
      allocation,
      spending: {
        totalApproved,
        totalPending,
        utilizationPercentage: allocation.utilizationPercentage,
        remainingBudget: allocation.remainingAmount,
        status: allocation.status
      },
      expenses: {
        total: expenses.length,
        approved: approvedExpenses.length,
        pending: pendingExpenses.length,
        rejected: rejectedExpenses.length
      },
      monthlyTrend
    };

    res.status(200).json(statistics);

  } catch (error) {
    console.error('Error getting allocation statistics:', error);
    res.status(500).json({ error: error.message });
  }
};

// Reallocate budget between categories
exports.reallocateBudget = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { reallocations } = req.body;

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    // Validate input
    if (!reallocations || !Array.isArray(reallocations)) {
      return res.status(400).json({ error: 'Reallocations array is required' });
    }

    // Get project budget
    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Validate total reallocation doesn't exceed project budget
    const totalNewAllocations = reallocations.reduce((sum, realloc) => sum + realloc.amount, 0);
    if (totalNewAllocations > projectBudget.totalBudget) {
      return res.status(400).json({ 
        error: 'Total reallocations exceed project budget',
        details: {
          projectBudget: projectBudget.totalBudget,
          requestedTotal: totalNewAllocations
        }
      });
    }

    // Update allocations in a transaction-like manner
    const updatedAllocations = [];
    
    for (const reallocation of reallocations) {
      const allocation = await BudgetAllocation.findOne({
        project: projectId,
        category: reallocation.categoryId,
        isActive: true
      });

      if (allocation) {
        allocation.allocatedAmount = reallocation.amount;
        allocation.allocationPercentage = Math.round((reallocation.amount / projectBudget.totalBudget) * 100);
        allocation.lastModifiedBy = req.user._id;
        
        const saved = await allocation.save();
        updatedAllocations.push(saved);
      }
    }

    // Get all updated allocations with populated data
    const populatedAllocations = await BudgetAllocation.find({
      project: projectId,
      isActive: true
    })
      .populate('category', 'name color icon')
      .populate('lastModifiedBy', 'firstName lastName');

    res.status(200).json({
      message: 'Budget reallocation completed successfully',
      allocations: populatedAllocations,
      updatedCount: updatedAllocations.length
    });

  } catch (error) {
    console.error('Error reallocating budget:', error);
    res.status(500).json({ error: error.message });
  }
};
