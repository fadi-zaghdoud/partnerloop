const express = require('express');
const router = express.Router();
const budgetController = require('../controllers/budgetController');
const { protect } = require('../controllers/authController');

// Apply authentication middleware to all routes
router.use(protect);

// Financial Dashboard
router.get('/projects/:projectId/dashboard', budgetController.getProjectFinancialDashboard);

// Project Budget Routes
router.post('/projects/:projectId/budget', budgetController.createProjectBudget);
router.get('/projects/:projectId/budget', budgetController.getProjectBudget);
router.put('/projects/:projectId/budget', budgetController.updateProjectBudget);
router.delete('/projects/:projectId/budget', budgetController.deleteProjectBudget);

// Budget Statistics and Analysis
router.get('/projects/:projectId/budget/statistics', budgetController.getBudgetStatistics);
router.get('/projects/:projectId/budget/optimization', budgetController.generateBudgetOptimization);

// Admin Routes
router.get('/budgets', budgetController.getAllProjectBudgets);

module.exports = router;
