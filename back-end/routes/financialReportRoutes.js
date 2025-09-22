const express = require('express');
const router = express.Router();
const financialReportController = require('../controllers/financialReportController');
const { protect } = require('../controllers/authController');

// Apply authentication middleware to all routes
router.use(protect);

// Financial Report Routes
router.post('/projects/:projectId/reports', financialReportController.generateFinancialReport);
router.get('/projects/:projectId/reports', financialReportController.getProjectReports);
router.get('/reports/:reportId', financialReportController.getReport);
router.get('/reports/:reportId/download', financialReportController.downloadReport);
router.delete('/reports/:reportId', financialReportController.deleteReport);

// Dashboard and Analytics
router.get('/projects/:projectId/dashboard', financialReportController.generateDashboardReport);
router.get('/projects/:projectId/forecast', financialReportController.generateFinancialForecast);

// Admin Routes
router.get('/reports', financialReportController.getAllReports);

module.exports = router;
