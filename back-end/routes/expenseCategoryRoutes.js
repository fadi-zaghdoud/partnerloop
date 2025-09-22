const express = require('express');
const router = express.Router();
const expenseCategoryController = require('../controllers/expenseCategoryController');
const { protect } = require('../controllers/authController');

// Apply authentication middleware to all routes
router.use(protect);

// Expense Category Routes
router.get('/', expenseCategoryController.getExpenseCategories);
router.post('/', expenseCategoryController.createExpenseCategory);
router.put('/:categoryId', expenseCategoryController.updateExpenseCategory);
router.delete('/:categoryId', expenseCategoryController.deleteExpenseCategory);

// Category Statistics
router.get('/:categoryId/statistics', expenseCategoryController.getCategoryStatistics);

// Initialize Default Categories (Admin only)
router.post('/initialize-defaults', expenseCategoryController.initializeDefaultCategories);

module.exports = router;
