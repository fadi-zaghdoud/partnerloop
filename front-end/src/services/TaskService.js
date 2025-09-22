import axios from '../services/AxiosInstance';

class TaskService {
  // Get all tasks for a project
  async getTasks(projectId) {
    try {
      const response = await axios.get(`/tasks?projectId=${projectId}`);
      if (response.data.status === 'success') {
        return response.data.data.tasks;
      }
      return response.data; // fallback for direct array response
    } catch (error) {
      console.error('Error fetching tasks:', error);
      throw error;
    }
  }

  // Get single task by ID
  async getTask(taskId) {
    try {
      const response = await axios.get(`/tasks/${taskId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching task:', error);
      throw error;
    }
  }

  // Create new task
  async createTask(taskData) {
    try {
      const response = await axios.post('/tasks', taskData);
      return response.data;
    } catch (error) {
      console.error('Error creating task:', error);
      throw error;
    }
  }

  // Update task (for Gantt drag & drop and other updates)
  async updateTask(taskId, updates) {
    try {
      const response = await axios.patch(`/tasks/${taskId}`, updates);
      if (response.data.status === 'success') {
        return response.data.data.task;
      }
      return response.data; // fallback for direct task response
    } catch (error) {
      console.error('Error updating task:', error);
      throw error;
    }
  }

  // Delete task
  async deleteTask(taskId) {
    try {
      const response = await axios.delete(`/tasks/${taskId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting task:', error);
      throw error;
    }
  }

  // Update task dependencies
  async updateTaskDependencies(taskId, dependencies) {
    try {
      const response = await axios.patch(`/tasks/${taskId}/dependencies`, {
        dependencies
      });
      return response.data;
    } catch (error) {
      console.error('Error updating task dependencies:', error);
      throw error;
    }
  }

  // Get task statistics for a project
  async getTaskStats(projectId) {
    try {
      const response = await axios.get(`/tasks/stats/${projectId}`);
      if (response.data.status === 'success') {
        return response.data.data.stats;
      }
      return response.data; // fallback for direct stats response
    } catch (error) {
      console.error('Error fetching task statistics:', error);
      throw error;
    }
  }

  // Batch update multiple tasks
  async batchUpdateTasks(updates) {
    try {
      const promises = updates.map(({ taskId, data }) => 
        this.updateTask(taskId, data)
      );
      const results = await Promise.all(promises);
      return results;
    } catch (error) {
      console.error('Error in batch update:', error);
      throw error;
    }
  }

  // Get overdue tasks for a project
  async getOverdueTasks(projectId) {
    try {
      const tasksResponse = await this.getTasks(projectId);
      if (tasksResponse.status === 'success') {
        const now = new Date();
        const overdueTasks = tasksResponse.data.tasks.filter(task => {
          const dueDate = new Date(task.dueAt);
          return dueDate < now && task.progress < 100;
        });
        return {
          status: 'success',
          data: { tasks: overdueTasks }
        };
      }
      return tasksResponse;
    } catch (error) {
      console.error('Error fetching overdue tasks:', error);
      throw error;
    }
  }

  // Get tasks by status
  async getTasksByStatus(projectId, status) {
    try {
      const tasksResponse = await this.getTasks(projectId);
      if (tasksResponse.status === 'success') {
        const filteredTasks = tasksResponse.data.tasks.filter(task => 
          task.status === status
        );
        return {
          status: 'success',
          data: { tasks: filteredTasks }
        };
      }
      return tasksResponse;
    } catch (error) {
      console.error('Error fetching tasks by status:', error);
      throw error;
    }
  }

  // Get tasks assigned to user
  async getMyTasks(userId) {
    try {
      const response = await axios.get(`/api/v1/users/${userId}/tasks`);
      return response.data;
    } catch (error) {
      console.error('Error fetching user tasks:', error);
      throw error;
    }
  }

  // Update task progress
  async updateTaskProgress(taskId, progress) {
    return this.updateTask(taskId, { progress });
  }

  // Update task dates (for Gantt drag & drop)
  async updateTaskDates(taskId, startAt, dueAt) {
    return this.updateTask(taskId, { 
      startAt: startAt.toISOString(), 
      dueAt: dueAt.toISOString() 
    });
  }

  // Assign task to user
  async assignTask(taskId, assigneeId) {
    return this.updateTask(taskId, { assignee: assigneeId });
  }

  // Change task priority
  async updateTaskPriority(taskId, priority) {
    return this.updateTask(taskId, { priority });
  }

  // Add comment to task (if comment system is integrated)
  async addTaskComment(taskId, comment) {
    try {
      const response = await axios.post(`/tasks/${taskId}/comments`, {
        content: comment
      });
      return response.data;
    } catch (error) {
      console.error('Error adding task comment:', error);
      throw error;
    }
  }

  // Get task comments (if comment system is integrated)
  async getTaskComments(taskId) {
    try {
      const response = await axios.get(`/tasks/${taskId}/comments`);
      return response.data;
    } catch (error) {
      console.error('Error fetching task comments:', error);
      throw error;
    }
  }

  // Export tasks to different formats
  async exportTasks(projectId, format = 'json') {
    try {
      const response = await axios.get(`/tasks/export/${projectId}?format=${format}`, {
        responseType: format === 'csv' ? 'blob' : 'json'
      });
      return response.data;
    } catch (error) {
      console.error('Error exporting tasks:', error);
      throw error;
    }
  }

  // Search tasks
  async searchTasks(projectId, query) {
    try {
      const response = await axios.get(`/tasks/search?projectId=${projectId}&q=${encodeURIComponent(query)}`);
      return response.data;
    } catch (error) {
      console.error('Error searching tasks:', error);
      throw error;
    }
  }
}

// Export singleton instance
const taskService = new TaskService();
export default taskService;
