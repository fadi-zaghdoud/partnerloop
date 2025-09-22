const Task = require('../models/Task');
const Projects = require('../models/Projects');
const mongoose = require('mongoose');
const Notification = require('../models/Notification');

// Get all tasks for a project
exports.getTasks = async (req, res) => {
  try {
    const { projectId } = req.query;
    
    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        message: 'Project ID is required'
      });
    }

    // Verify project exists and user has access
    const project = await Projects.findById(projectId);
    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found'
      });
    }

    const tasks = await Task.find({ project: projectId })
      .populate('assignee', 'name email avatar')
      .populate('assignees', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('dependencies', 'title startAt dueAt progress')
      .sort({ startAt: 1 });

    res.status(200).json({
      status: 'success',
      results: tasks.length,
      data: {
        tasks
      }
    });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve tasks'
    });
  }
};

// Get single task
exports.getTask = async (req, res) => {
  try {
    const { id } = req.params;
    
    const task = await Task.findById(id)
      .populate('assignee', 'name email avatar')
      .populate('assignees', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('project', 'title')
      .populate('dependencies', 'title startAt dueAt progress');

    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        task
      }
    });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve task'
    });
  }
};

// Create new task
exports.createTask = async (req, res) => {
  try {
    console.log('📝 CREATE TASK - Request body:', req.body);
    
    const {
      title,
      description,
      startAt,
      dueAt,
      project,
      assignee,
      assignees,
      priority = 'MEDIUM',
      estimatedHours = 0,
      tags = []
    } = req.body;

    console.log('📝 CREATE TASK - Extracted assignee:', assignee);
    console.log('📝 CREATE TASK - Extracted assignees:', assignees);

    // Verify project exists
    const projectExists = await Projects.findById(project);
    if (!projectExists) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found'
      });
    }

    const task = await Task.create({
      title,
      description,
      startAt: new Date(startAt),
      dueAt: new Date(dueAt),
      project,
      assignee: assignee || null,
      assignees: assignees && assignees.length > 0 ? assignees : (assignee ? [assignee] : []),
      priority,
      estimatedHours,
      tags,
      createdBy: req.user.id
    });

    const populatedTask = await Task.findById(task._id)
      .populate('assignee', 'name email avatar')
      .populate('assignees', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('project', 'title');

    // If task has assignees, notify them
    try {
      // Handle both single assignee and multiple assignees
      const taskAssignees = [];
      
      // Add single assignee if exists
      if (populatedTask.assignee) {
        taskAssignees.push(populatedTask.assignee);
      }
      
      // Add multiple assignees if exists
      if (populatedTask.assignees && populatedTask.assignees.length > 0) {
        taskAssignees.push(...populatedTask.assignees);
      }
      
      console.log('📋 Task assignees found:', taskAssignees.length);
      
      if (taskAssignees.length > 0) {
        // Create notifications for all assignees
        for (const assigneeObj of taskAssignees) {
          const recipientId = assigneeObj._id || assigneeObj;
          
          console.log('📋 Creating task assignment notification for:', recipientId);
          
          // Create notification in database
          const notificationData = {
            type: 'TASK_ASSIGNED',
            title: 'Task Assigned',
            message: `You have been assigned to task "${populatedTask.title}"`,
            recipient: recipientId,
            sender: req.user.id,
            relatedEntityId: populatedTask._id,
            relatedEntityType: 'Task',
            actionUrl: `/kanban/${project}`,
            priority: 'HIGH'
          };

          console.log('🔔 Creating notification with data:', notificationData);
          const notification = await Notification.create(notificationData);
          await notification.populate('sender', 'firstName lastName avatar');
          
          // Send real-time notification via Socket.IO if available
          if (req.io) {
            req.io.to(`user:${recipientId}`).emit('notification', notification);
            console.log(`📢 Real-time task notification sent to user:${recipientId}`);
          } else {
            console.error('❌ req.io not available for sending real-time notification');
          }
        }
        
        console.log('✅ Task assignment notifications created successfully');
      } else {
        console.log('⚠️ No assignees found for task:', populatedTask.title);
      }
    } catch (notifErr) {
      console.error('TASK_ASSIGNED notification (create) failed:', notifErr);
    }

    // Add task to calendar if it has a due date
    try {
      const { syncTaskToCalendar } = require('../services/calendarIntegrationService');
      await syncTaskToCalendar(task);
    } catch (calendarError) {
      console.error('Error adding task to calendar:', calendarError);
      // We continue even if calendar integration fails
    }
    
    // Emit Socket.io event for real-time updates
    if (req.io) {
      req.io.to(`project:${project}`).emit('task:created', {
        task: populatedTask
      });
    }

    res.status(201).json({
      status: 'success',
      data: {
        task: populatedTask
      }
    });
  } catch (error) {
    console.error('Create task error:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        status: 'error',
        message: 'Validation error',
        errors
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to create task'
    });
  }
};

// Update task (for Gantt drag & drop and progress updates)
exports.updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Find the task
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Convert date strings to Date objects if present
    if (updates.startAt) {
      updates.startAt = new Date(updates.startAt);
    }
    if (updates.dueAt) {
      updates.dueAt = new Date(updates.dueAt);
    }

    // Keep previous assignee for change detection
    const prevAssignee = task.assignee ? task.assignee.toString() : null;

    // Update the task
    const updatedTask = await Task.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate('assignee', 'name email avatar')
      .populate('assignees', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('project', 'title')
      .populate('dependencies', 'title startAt dueAt progress');

    // If assignee changed, notify the new assignee
    try {
      if (Object.prototype.hasOwnProperty.call(updates, 'assignee')) {
        const newAssignee = updatedTask.assignee ? (updatedTask.assignee._id || updatedTask.assignee).toString() : null;
        if (newAssignee && newAssignee !== prevAssignee) {
          // Create notification in database
          const notificationData = {
            type: 'TASK_ASSIGNED',
            title: 'Task Assigned',
            message: `You have been assigned to task "${updatedTask.title}"`,
            recipient: newAssignee,
            sender: req.user.id,
            relatedEntityId: updatedTask._id,
            relatedEntityType: 'Task',
            actionUrl: `/kanban/${updatedTask.project._id || updatedTask.project}`,
            priority: 'HIGH'
          };

          const notification = await Notification.create(notificationData);
          await notification.populate('sender', 'firstName lastName avatar');
          
          // Send real-time notification via Socket.IO if available
          if (req.io) {
            req.io.to(`user:${newAssignee}`).emit('notification', notification);
            console.log(`📢 Real-time task update notification sent to user:${newAssignee}`);
          }
        }
      }
    } catch (notifErr) {
      console.error('TASK_ASSIGNED notification (update) failed:', notifErr);
    }

    // Update calendar event if task dates changed or it was assigned/unassigned
    try {
      if (updates.startAt || updates.dueAt || updates.assignee || updates.assignees ||
          updates.title || updates.description || updates.status) {
        const { syncTaskToCalendar } = require('../services/calendarIntegrationService');
        await syncTaskToCalendar(updatedTask);
      }
    } catch (calendarError) {
      console.error('Error updating task in calendar:', calendarError);
      // We continue even if calendar integration fails
    }
    
    // Emit Socket.io event for real-time updates
    if (req.io) {
      req.io.to(`project:${updatedTask.project._id}`).emit('task:updated', {
        task: updatedTask,
        updatedFields: Object.keys(updates)
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        task: updatedTask
      }
    });
  } catch (error) {
    console.error('Update task error:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        status: 'error',
        message: 'Validation error',
        errors
      });
    }

    if (error.message.includes('Circular dependency') || error.message.includes('depend on itself')) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to update task'
    });
  }
};

// Delete task
exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Remove this task from dependencies of other tasks
    await Task.updateMany(
      { dependencies: id },
      { $pull: { dependencies: id } }
    );

    // Remove from calendar if exists
    try {
      if (task.calendarEventId) {
        const { removeCalendarEvent } = require('../services/calendarIntegrationService');
        await removeCalendarEvent('TASK', task._id);
      }
    } catch (calendarError) {
      console.error('Error removing task from calendar:', calendarError);
      // Continue with deletion even if calendar removal fails
    }

    await Task.findByIdAndDelete(id);

    // Emit Socket.io event for real-time updates
    if (req.io) {
      req.io.to(`project:${task.project}`).emit('task:deleted', {
        taskId: id,
        projectId: task.project
      });
    }

    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete task'
    });
  }
};

// Update task dependencies
exports.updateTaskDependencies = async (req, res) => {
  try {
    const { id } = req.params;
    const { dependencies } = req.body;

    if (!Array.isArray(dependencies)) {
      return res.status(400).json({
        status: 'error',
        message: 'Dependencies must be an array'
      });
    }

    // Validate dependency IDs
    for (const depId of dependencies) {
      if (!mongoose.Types.ObjectId.isValid(depId)) {
        return res.status(400).json({
          status: 'error',
          message: `Invalid dependency ID: ${depId}`
        });
      }
    }

    const updatedTask = await Task.findByIdAndUpdate(
      id,
      { $set: { dependencies } },
      { new: true, runValidators: true }
    )
      .populate('assignee', 'name email avatar')
      .populate('dependencies', 'title startAt dueAt progress');

    if (!updatedTask) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Emit Socket.io event for real-time updates
    if (req.io) {
      req.io.to(`project:${updatedTask.project}`).emit('task:updated', {
        task: updatedTask,
        updatedFields: ['dependencies']
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        task: updatedTask
      }
    });
  } catch (error) {
    console.error('Update task dependencies error:', error);
    
    if (error.message.includes('Circular dependency') || error.message.includes('depend on itself')) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to update task dependencies'
    });
  }
};

// Get tasks statistics for a project
exports.getTasksStats = async (req, res) => {
  try {
    const { projectId } = req.params;

    const stats = await Task.aggregate([
      { $match: { project: new mongoose.Types.ObjectId(projectId) } },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$progress', 100] }, 1, 0] }
          },
          inProgressTasks: {
            $sum: { 
              $cond: [
                { $and: [{ $gt: ['$progress', 0] }, { $lt: ['$progress', 100] }] }, 
                1, 0
              ] 
            }
          },
          notStartedTasks: {
            $sum: { $cond: [{ $eq: ['$progress', 0] }, 1, 0] }
          },
          overdueTasks: {
            $sum: { 
              $cond: [
                { 
                  $and: [
                    { $lt: ['$dueAt', new Date()] },
                    { $lt: ['$progress', 100] }
                  ] 
                }, 
                1, 0
              ] 
            }
          },
          avgProgress: { $avg: '$progress' },
          totalEstimatedHours: { $sum: '$estimatedHours' },
          totalActualHours: { $sum: '$actualHours' }
        }
      }
    ]);

    const result = stats[0] || {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      notStartedTasks: 0,
      overdueTasks: 0,
      avgProgress: 0,
      totalEstimatedHours: 0,
      totalActualHours: 0
    };

    res.status(200).json({
      status: 'success',
      data: {
        stats: result
      }
    });
  } catch (error) {
    console.error('Get tasks stats error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve tasks statistics'
    });
  }
};
