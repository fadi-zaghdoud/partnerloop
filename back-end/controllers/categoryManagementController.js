const ExpenseCategory = require('../models/ExpenseCategory');
const mongoose = require('mongoose');

// Get all expense categories
const getAllCategories = async (req, res) => {
    try {
        const categories = await ExpenseCategory.find({ isActive: true })
            .populate('createdBy', 'firstName lastName')
            .sort({ isDefault: -1, name: 1 });

        res.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
};

// Create new expense category (ADMIN only)
const createCategory = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can create categories' });
        }

        const { name, description, color, icon } = req.body;

        // Check if category name already exists
        const existingCategory = await ExpenseCategory.findOne({ 
            name: { $regex: new RegExp(`^${name}$`, 'i') },
            isActive: true 
        });

        if (existingCategory) {
            return res.status(400).json({ error: 'Category name already exists' });
        }

        const category = new ExpenseCategory({
            name,
            description,
            color: color || '#3498db',
            icon: icon || 'fas fa-dollar-sign',
            isDefault: false,
            createdBy: req.user._id
        });

        await category.save();
        await category.populate('createdBy', 'firstName lastName');

        res.status(201).json({
            message: 'Category created successfully',
            category
        });
    } catch (error) {
        console.error('Error creating category:', error);
        res.status(500).json({ error: 'Failed to create category' });
    }
};

// Update expense category (ADMIN only)
const updateCategory = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can update categories' });
        }

        const { categoryId } = req.params;
        const { name, description, color, icon } = req.body;

        // Check if category exists
        const category = await ExpenseCategory.findById(categoryId);
        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }

        // Check if new name conflicts with existing categories (excluding current)
        if (name && name !== category.name) {
            const existingCategory = await ExpenseCategory.findOne({ 
                name: { $regex: new RegExp(`^${name}$`, 'i') },
                isActive: true,
                _id: { $ne: categoryId }
            });

            if (existingCategory) {
                return res.status(400).json({ error: 'Category name already exists' });
            }
        }

        // Update category
        const updates = {};
        if (name) updates.name = name;
        if (description !== undefined) updates.description = description;
        if (color) updates.color = color;
        if (icon) updates.icon = icon;

        const updatedCategory = await ExpenseCategory.findByIdAndUpdate(
            categoryId,
            updates,
            { new: true, runValidators: true }
        ).populate('createdBy', 'firstName lastName');

        res.json({
            message: 'Category updated successfully',
            category: updatedCategory
        });
    } catch (error) {
        console.error('Error updating category:', error);
        res.status(500).json({ error: 'Failed to update category' });
    }
};

// Delete expense category (ADMIN only)
const deleteCategory = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can delete categories' });
        }

        const { categoryId } = req.params;

        // Check if category exists
        const category = await ExpenseCategory.findById(categoryId);
        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }

        // Check if category is in use by expenses or budget allocations
        const Expense = require('../models/Expense');
        const BudgetAllocation = require('../models/BudgetAllocation');

        const expenseCount = await Expense.countDocuments({ category: categoryId });
        const allocationCount = await BudgetAllocation.countDocuments({ category: categoryId });

        if (expenseCount > 0 || allocationCount > 0) {
            return res.status(400).json({ 
                error: 'Cannot delete category that is in use by expenses or budget allocations',
                details: {
                    expenseCount,
                    allocationCount
                }
            });
        }

        // Soft delete by setting isActive to false
        await ExpenseCategory.findByIdAndUpdate(categoryId, { isActive: false });

        res.json({ message: 'Category deleted successfully' });
    } catch (error) {
        console.error('Error deleting category:', error);
        res.status(500).json({ error: 'Failed to delete category' });
    }
};

// Initialize default categories (ADMIN only)
const initializeDefaultCategories = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can initialize categories' });
        }

        const existingCategories = await ExpenseCategory.find({ isActive: true });
        if (existingCategories.length > 0) {
            return res.status(400).json({ error: 'Categories already exist. Cannot reinitialize.' });
        }

        const defaultCategories = ExpenseCategory.getDefaultCategories();
        const categoriesToCreate = defaultCategories.map(cat => ({
            ...cat,
            createdBy: req.user._id
        }));

        const createdCategories = await ExpenseCategory.insertMany(categoriesToCreate);

        res.status(201).json({
            message: 'Default categories initialized successfully',
            categories: createdCategories
        });
    } catch (error) {
        console.error('Error initializing default categories:', error);
        res.status(500).json({ error: 'Failed to initialize default categories' });
    }
};

// Get category usage statistics (ADMIN only)
const getCategoryUsageStats = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can view category statistics' });
        }

        const Expense = require('../models/Expense');
        const BudgetAllocation = require('../models/BudgetAllocation');

        const categories = await ExpenseCategory.find({ isActive: true });
        
        const categoryStats = await Promise.all(categories.map(async (category) => {
            const expenseCount = await Expense.countDocuments({ category: category._id });
            const allocationCount = await BudgetAllocation.countDocuments({ category: category._id });
            
            const totalExpenseAmount = await Expense.aggregate([
                { $match: { category: category._id, status: 'APPROVED' } },
                { $group: { _id: null, total: { $sum: '$amount' } } }
            ]);

            const totalAllocatedAmount = await BudgetAllocation.aggregate([
                { $match: { category: category._id } },
                { $group: { _id: null, total: { $sum: '$allocatedAmount' } } }
            ]);

            return {
                categoryId: category._id,
                categoryName: category.name,
                expenseCount,
                allocationCount,
                totalExpenseAmount: totalExpenseAmount[0]?.total || 0,
                totalAllocatedAmount: totalAllocatedAmount[0]?.total || 0,
                isDefault: category.isDefault,
                createdAt: category.createdAt
            };
        }));

        res.json(categoryStats);
    } catch (error) {
        console.error('Error fetching category usage stats:', error);
        res.status(500).json({ error: 'Failed to fetch category statistics' });
    }
};

module.exports = {
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    initializeDefaultCategories,
    getCategoryUsageStats
};
