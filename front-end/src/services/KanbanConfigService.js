import axios from './AxiosInstance';

class KanbanConfigService {
  // Get Kanban configuration for a project or global
  async getKanbanConfig(projectId = 'global') {
    try {
      const response = await axios.get(`/kanban/config/${projectId}`);
      if (response.data.status === 'success') {
        return response.data.data.config;
      }
      return response.data;
    } catch (error) {
      console.error('Error fetching Kanban config:', error);
      throw error;
    }
  }

  // Save Kanban configuration
  async saveKanbanConfig(projectId, config) {
    try {
      const response = await axios.post(`/kanban/config/${projectId}`, config);
      if (response.data.status === 'success') {
        return response.data.data.config;
      }
      return response.data;
    } catch (error) {
      console.error('Error saving Kanban config:', error);
      throw error;
    }
  }

  // Update Kanban configuration
  async updateKanbanConfig(projectId, config) {
    try {
      const response = await axios.patch(`/kanban/config/${projectId}`, config);
      if (response.data.status === 'success') {
        return response.data.data.config;
      }
      return response.data;
    } catch (error) {
      console.error('Error updating Kanban config:', error);
      throw error;
    }
  }

  // Delete Kanban configuration (reset to default)
  async deleteKanbanConfig(projectId, isGlobal = false) {
    try {
      const response = await axios.delete(`/kanban/config/${projectId}?isGlobal=${isGlobal}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting Kanban config:', error);
      throw error;
    }
  }

  // Get column templates
  async getColumnTemplates() {
    try {
      const response = await axios.get('/kanban/templates');
      if (response.data.status === 'success') {
        return response.data.data.templates;
      }
      return response.data;
    } catch (error) {
      console.error('Error fetching column templates:', error);
      throw error;
    }
  }

  // Validate column configuration
  validateColumns(columns) {
    if (!Array.isArray(columns) || columns.length === 0) {
      return { isValid: false, error: 'At least one column is required' };
    }

    for (let i = 0; i < columns.length; i++) {
      const column = columns[i];
      if (!column.id || !column.title || !column.color) {
        return { 
          isValid: false, 
          error: `Column ${i + 1} is missing required fields (id, title, color)` 
        };
      }

      // Check for duplicate IDs
      const duplicateIndex = columns.findIndex((c, index) => 
        index !== i && c.id === column.id
      );
      if (duplicateIndex !== -1) {
        return { 
          isValid: false, 
          error: `Duplicate column ID "${column.id}" found` 
        };
      }
    }

    return { isValid: true };
  }

  // Get default columns
  getDefaultColumns() {
    return [
      { id: 'TODO', title: 'To-Do List', color: '#6c757d', order: 1, isActive: true },
      { id: 'IN_PROGRESS', title: 'In Progress', color: '#007bff', order: 2, isActive: true },
      { id: 'REVIEW', title: 'Review', color: '#ffc107', order: 3, isActive: true },
      { id: 'DONE', title: 'Done', color: '#28a745', order: 4, isActive: true }
    ];
  }
}

const kanbanConfigService = new KanbanConfigService();
export default kanbanConfigService;
