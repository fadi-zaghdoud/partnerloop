const express = require('express');
const router = express.Router();
const {
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    initializeDefaultCategories,
    getCategoryUsageStats
} = require('../controllers/categoryManagementController');

const {
    getAllTypes,
    createType,
    updateType,
    deleteType,
    initializeDefaultTypes,
    getTypeUsageStats
} = require('../controllers/expenseTypeController');

const authMiddleware = require('../middleware/authMiddleware');

// Apply authentication middleware to all routes
// router.use(authMiddleware); // Temporarily commented for debugging

// ===== EXPENSE CATEGORY ROUTES =====
// Get all categories
router.get('/categories', getAllCategories);

// Initialize default categories (ADMIN only)
router.post('/categories/initialize-defaults', initializeDefaultCategories);

// Create new category (ADMIN only)
router.post('/categories', createCategory);

// Update category (ADMIN only)
router.put('/categories/:categoryId', updateCategory);

// Delete category (ADMIN only)
router.delete('/categories/:categoryId', deleteCategory);

// Get category usage statistics (ADMIN only)
router.get('/categories/stats', getCategoryUsageStats);

// ===== EXPENSE TYPE ROUTES =====
// Get all expense types
router.get('/expense-types', getAllTypes);

// Initialize default expense types (ADMIN only)
router.post('/expense-types/initialize-defaults', initializeDefaultTypes);

// Create new expense type (ADMIN only)
router.post('/expense-types', createType);

// Update expense type (ADMIN only)
router.put('/expense-types/:typeId', updateType);

// Delete expense type (ADMIN only)
router.delete('/expense-types/:typeId', deleteType);

// Get expense type usage statistics (ADMIN only)
router.get('/expense-types/stats', getTypeUsageStats);

module.exports = router;
