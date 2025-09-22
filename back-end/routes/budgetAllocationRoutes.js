const express = require('express');
const router = express.Router();
const budgetAllocationController = require('../controllers/budgetAllocationController');
const { protect } = require('../controllers/authController');

// Apply authentication middleware to all routes
router.use(protect);

// Budget Allocation Routes
router.post('/projects/:projectId/allocations', budgetAllocationController.createBudgetAllocation);
router.get('/projects/:projectId/allocations', budgetAllocationController.getProjectBudgetAllocations);
router.put('/allocations/:allocationId', budgetAllocationController.updateBudgetAllocation);
router.delete('/allocations/:allocationId', budgetAllocationController.deleteBudgetAllocation);

// Allocation Statistics
router.get('/allocations/:allocationId/statistics', budgetAllocationController.getAllocationStatistics);

// Budget Reallocation (Admin only)
router.post('/projects/:projectId/reallocate', budgetAllocationController.reallocateBudget);

module.exports = router;
