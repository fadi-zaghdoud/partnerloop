const ExpenseType = require('../models/ExpenseType');
const mongoose = require('mongoose');

// Get all expense types
const getAllTypes = async (req, res) => {
    try {
        const types = await ExpenseType.find({ isActive: true })
            .populate('createdBy', 'firstName lastName')
            .sort({ isDefault: -1, name: 1 });

        res.json(types);
    } catch (error) {
        console.error('Error fetching expense types:', error);
        res.status(500).json({ error: 'Failed to fetch expense types' });
    }
};

// Create new expense type (ADMIN only)
const createType = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can create expense types' });
        }

        const { name, description, color, icon } = req.body;

        // Check if type name already exists
        const existingType = await ExpenseType.findOne({ 
            name: { $regex: new RegExp(`^${name}$`, 'i') },
            isActive: true 
        });

        if (existingType) {
            return res.status(400).json({ error: 'Expense type name already exists' });
        }

        const expenseType = new ExpenseType({
            name: name.toUpperCase(),
            description,
            color: color || '#6c757d',
            icon: icon || 'fas fa-tag',
            isDefault: false,
            createdBy: req.user._id
        });

        await expenseType.save();
        await expenseType.populate('createdBy', 'firstName lastName');

        res.status(201).json({
            message: 'Expense type created successfully',
            expenseType
        });
    } catch (error) {
        console.error('Error creating expense type:', error);
        res.status(500).json({ error: 'Failed to create expense type' });
    }
};

// Update expense type (ADMIN only)
const updateType = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can update expense types' });
        }

        const { typeId } = req.params;
        const { name, description, color, icon } = req.body;

        // Check if type exists
        const expenseType = await ExpenseType.findById(typeId);
        if (!expenseType) {
            return res.status(404).json({ error: 'Expense type not found' });
        }

        // Check if new name conflicts with existing types (excluding current)
        if (name && name.toUpperCase() !== expenseType.name) {
            const existingType = await ExpenseType.findOne({ 
                name: { $regex: new RegExp(`^${name}$`, 'i') },
                isActive: true,
                _id: { $ne: typeId }
            });

            if (existingType) {
                return res.status(400).json({ error: 'Expense type name already exists' });
            }
        }

        // Update type
        const updates = {};
        if (name) updates.name = name.toUpperCase();
        if (description !== undefined) updates.description = description;
        if (color) updates.color = color;
        if (icon) updates.icon = icon;

        const updatedType = await ExpenseType.findByIdAndUpdate(
            typeId,
            updates,
            { new: true, runValidators: true }
        ).populate('createdBy', 'firstName lastName');

        res.json({
            message: 'Expense type updated successfully',
            expenseType: updatedType
        });
    } catch (error) {
        console.error('Error updating expense type:', error);
        res.status(500).json({ error: 'Failed to update expense type' });
    }
};

// Delete expense type (ADMIN only)
const deleteType = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can delete expense types' });
        }

        const { typeId } = req.params;

        // Check if type exists
        const expenseType = await ExpenseType.findById(typeId);
        if (!expenseType) {
            return res.status(404).json({ error: 'Expense type not found' });
        }

        // Check if type is in use by expenses
        const Expense = require('../models/Expense');
        const expenseCount = await Expense.countDocuments({ expenseType: expenseType.name });

        if (expenseCount > 0) {
            return res.status(400).json({ 
                error: 'Cannot delete expense type that is in use by expenses',
                details: { expenseCount }
            });
        }

        // Soft delete by setting isActive to false
        await ExpenseType.findByIdAndUpdate(typeId, { isActive: false });

        res.json({ message: 'Expense type deleted successfully' });
    } catch (error) {
        console.error('Error deleting expense type:', error);
        res.status(500).json({ error: 'Failed to delete expense type' });
    }
};

// Initialize default expense types (ADMIN only)
const initializeDefaultTypes = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can initialize expense types' });
        }

        const existingTypes = await ExpenseType.find({ isActive: true });
        if (existingTypes.length > 0) {
            return res.status(400).json({ error: 'Expense types already exist. Cannot reinitialize.' });
        }

        const defaultTypes = ExpenseType.getDefaultTypes();
        const typesToCreate = defaultTypes.map(type => ({
            ...type,
            createdBy: req.user._id
        }));

        const createdTypes = await ExpenseType.insertMany(typesToCreate);

        res.status(201).json({
            message: 'Default expense types initialized successfully',
            expenseTypes: createdTypes
        });
    } catch (error) {
        console.error('Error initializing default expense types:', error);
        res.status(500).json({ error: 'Failed to initialize default expense types' });
    }
};

// Get expense type usage statistics (ADMIN only)
const getTypeUsageStats = async (req, res) => {
    try {
        // Check if user is ADMIN
        if (req.user.userType !== 'ADMIN') {
            return res.status(403).json({ error: 'Only ADMIN users can view expense type statistics' });
        }

        const Expense = require('../models/Expense');
        const types = await ExpenseType.find({ isActive: true });
        
        const typeStats = await Promise.all(types.map(async (type) => {
            const expenseCount = await Expense.countDocuments({ expenseType: type.name });
            
            const totalExpenseAmount = await Expense.aggregate([
                { $match: { expenseType: type.name, status: 'APPROVED' } },
                { $group: { _id: null, total: { $sum: '$amount' } } }
            ]);

            return {
                typeId: type._id,
                typeName: type.name,
                expenseCount,
                totalExpenseAmount: totalExpenseAmount[0]?.total || 0,
                isDefault: type.isDefault,
                createdAt: type.createdAt
            };
        }));

        res.json(typeStats);
    } catch (error) {
        console.error('Error fetching expense type usage stats:', error);
        res.status(500).json({ error: 'Failed to fetch expense type statistics' });
    }
};

module.exports = {
    getAllTypes,
    createType,
    updateType,
    deleteType,
    initializeDefaultTypes,
    getTypeUsageStats
};
