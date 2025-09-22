const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const authController = require('../controllers/authController');

// All routes require authentication
router.use(authController.protect);

// Task statistics (must come before /:id route)
router.get('/stats/:projectId', taskController.getTasksStats);

// Task CRUD routes
router.get('/', taskController.getTasks); // GET /api/tasks?projectId=...
router.post('/', taskController.createTask);
router.get('/:id', taskController.getTask);
router.patch('/:id', taskController.updateTask); // For Gantt drag & drop updates
router.delete('/:id', taskController.deleteTask);

// Task dependencies routes
router.patch('/:id/dependencies', taskController.updateTaskDependencies);

module.exports = router;
