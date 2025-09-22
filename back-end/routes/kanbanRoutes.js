const express = require('express');
const router = express.Router();
const kanbanConfigController = require('../controllers/kanbanConfigController');
const authController = require('../controllers/authController');

// All routes require authentication
router.use(authController.protect);

// Get Kanban configuration for a project or global
router.get('/config/:projectId', kanbanConfigController.getKanbanConfig);

// Save Kanban configuration for a project or global
router.post('/config/:projectId', kanbanConfigController.saveKanbanConfig);
router.patch('/config/:projectId', kanbanConfigController.saveKanbanConfig);

// Delete Kanban configuration (reset to default)
router.delete('/config/:projectId', kanbanConfigController.deleteKanbanConfig);

// Get column templates
router.get('/templates', kanbanConfigController.getColumnTemplates);

module.exports = router;
