const ExpenseCategory = require('../models/ExpenseCategory');

// Get all expense categories
exports.getExpenseCategories = async (req, res) => {
  try {
    const { isActive = true } = req.query;
    
    const categories = await ExpenseCategory.find({ 
      isActive: isActive === 'true' ? true : { $in: [true, false] }
    })
      .populate('createdBy', 'firstName lastName')
      .sort({ isDefault: -1, name: 1 });

    res.status(200).json(categories);

  } catch (error) {
    console.error('Error getting expense categories:', error);
    res.status(500).json({ error: error.message });
  }
};

// Create expense category
exports.createExpenseCategory = async (req, res) => {
  try {
    console.log('=== CREATE EXPENSE CATEGORY START ===');
    console.log('Request body:', req.body);
    console.log('User:', req.user);

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const { name, description, color, icon } = req.body;

    // Validate required fields
    if (!name) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    // Check if category already exists
    const existingCategory = await ExpenseCategory.findOne({ 
      name: { $regex: new RegExp(`^${name}$`, 'i') },
      isActive: true 
    });

    if (existingCategory) {
      return res.status(400).json({ error: 'Category with this name already exists' });
    }

    // Create category
    const category = new ExpenseCategory({
      name: name.trim(),
      description: description ? description.trim() : '',
      color: color || '#3498db',
      icon: icon || 'fas fa-dollar-sign',
      isDefault: false,
      createdBy: req.user._id
    });

    const savedCategory = await category.save();

    const populatedCategory = await ExpenseCategory.findById(savedCategory._id)
      .populate('createdBy', 'firstName lastName');

    console.log('Expense category created successfully:', savedCategory._id);
    res.status(201).json(populatedCategory);

  } catch (error) {
    console.error('=== CREATE EXPENSE CATEGORY ERROR ===');
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update expense category
exports.updateExpenseCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, description, color, icon, isActive } = req.body;

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const category = await ExpenseCategory.findById(categoryId);
    if (!category) {
      return res.status(404).json({ error: 'Expense category not found' });
    }

    // Don't allow updating default categories' core properties
    if (category.isDefault && (name || color || icon)) {
      return res.status(400).json({ 
        error: 'Cannot modify core properties of default categories' 
      });
    }

    // Check for duplicate name if name is being updated
    if (name && name !== category.name) {
      const existingCategory = await ExpenseCategory.findOne({ 
        name: { $regex: new RegExp(`^${name}$`, 'i') },
        isActive: true,
        _id: { $ne: categoryId }
      });

      if (existingCategory) {
        return res.status(400).json({ error: 'Category with this name already exists' });
      }
    }

    // Update fields
    if (name !== undefined) category.name = name.trim();
    if (description !== undefined) category.description = description.trim();
    if (color !== undefined) category.color = color;
    if (icon !== undefined) category.icon = icon;
    if (isActive !== undefined) category.isActive = isActive;

    const updatedCategory = await category.save();

    const populatedCategory = await ExpenseCategory.findById(updatedCategory._id)
      .populate('createdBy', 'firstName lastName');

    res.status(200).json(populatedCategory);

  } catch (error) {
    console.error('Error updating expense category:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete expense category
exports.deleteExpenseCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;

    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const category = await ExpenseCategory.findById(categoryId);
    if (!category) {
      return res.status(404).json({ error: 'Expense category not found' });
    }

    // Don't allow deleting default categories
    if (category.isDefault) {
      return res.status(400).json({ 
        error: 'Cannot delete default categories. You can deactivate them instead.' 
      });
    }

    // Check if category is being used in any expenses
    const Expense = require('../models/Expense');
    const expenseCount = await Expense.countDocuments({ 
      category: categoryId, 
      isActive: true 
    });

    if (expenseCount > 0) {
      return res.status(400).json({ 
        error: `Cannot delete category. It is being used by ${expenseCount} expenses.`,
        suggestion: 'Consider deactivating the category instead.'
      });
    }

    // Soft delete by setting isActive to false
    category.isActive = false;
    await category.save();

    res.status(200).json({ message: 'Expense category deleted successfully' });

  } catch (error) {
    console.error('Error deleting expense category:', error);
    res.status(500).json({ error: error.message });
  }
};

// Initialize default categories
exports.initializeDefaultCategories = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    // Get default categories
    const defaultCategories = ExpenseCategory.getDefaultCategories();
    
    // Check which categories already exist
    const existingCategories = await ExpenseCategory.find({ isDefault: true });
    const existingNames = existingCategories.map(cat => cat.name.toLowerCase());

    // Create only non-existing default categories
    const categoriesToCreate = defaultCategories.filter(
      cat => !existingNames.includes(cat.name.toLowerCase())
    );

    if (categoriesToCreate.length === 0) {
      return res.status(200).json({ 
        message: 'All default categories already exist',
        existingCount: existingCategories.length
      });
    }

    // Add createdBy field to each category
    const categoriesWithCreator = categoriesToCreate.map(cat => ({
      ...cat,
      createdBy: req.user._id
    }));

    // Insert default categories
    const createdCategories = await ExpenseCategory.insertMany(categoriesWithCreator);

    res.status(201).json({
      message: `${createdCategories.length} default categories created successfully`,
      created: createdCategories,
      existing: existingCategories.length
    });

  } catch (error) {
    console.error('Error initializing default categories:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get category statistics
exports.getCategoryStatistics = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { startDate, endDate, projectId } = req.query;

    const category = await ExpenseCategory.findById(categoryId);
    if (!category) {
      return res.status(404).json({ error: 'Expense category not found' });
    }

    // Build match query for expenses
    let matchQuery = { 
      category: categoryId, 
      status: 'APPROVED',
      isActive: true 
    };

    if (projectId) matchQuery.project = projectId;

    if (startDate || endDate) {
      matchQuery.expenseDate = {};
      if (startDate) matchQuery.expenseDate.$gte = new Date(startDate);
      if (endDate) matchQuery.expenseDate.$lte = new Date(endDate);
    }

    // Get expense statistics using aggregation
    const Expense = require('../models/Expense');
    const stats = await Expense.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          expenseCount: { $sum: 1 },
          averageAmount: { $avg: '$amount' },
          minAmount: { $min: '$amount' },
          maxAmount: { $max: '$amount' }
        }
      }
    ]);

    // Get monthly breakdown
    const monthlyBreakdown = await Expense.aggregate([
      { $match: matchQuery },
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

    // Get top submitters for this category
    const topSubmitters = await Expense.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$submittedBy',
          totalAmount: { $sum: '$amount' },
          expenseCount: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $unwind: '$user'
      },
      {
        $project: {
          _id: 1,
          totalAmount: 1,
          expenseCount: 1,
          userName: { $concat: ['$user.firstName', ' ', '$user.lastName'] }
        }
      },
      {
        $sort: { totalAmount: -1 }
      },
      {
        $limit: 5
      }
    ]);

    const result = {
      category,
      statistics: stats[0] || {
        totalAmount: 0,
        expenseCount: 0,
        averageAmount: 0,
        minAmount: 0,
        maxAmount: 0
      },
      monthlyBreakdown,
      topSubmitters
    };

    res.status(200).json(result);

  } catch (error) {
    console.error('Error getting category statistics:', error);
    res.status(500).json({ error: error.message });
  }
};
