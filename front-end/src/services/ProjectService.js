import axios from './AxiosInstance';

class ProjectService {
  // Get all projects
  async getProjects() {
    try {
      const response = await axios.get('/projects');
      if (response.data.status === 'success') {
        return response.data.data.projects;
      }
      return response.data;
    } catch (error) {
      console.error('Error fetching projects:', error);
      throw error;
    }
  }

  // Get single project by ID
  async getProject(projectId) {
    try {
      const response = await axios.get(`/projects/${projectId}`);
      if (response.data.status === 'success') {
        return response.data.data.project;
      }
      return response.data;
    } catch (error) {
      console.error('Error fetching project:', error);
      throw error;
    }
  }

  // Create new project
  async createProject(projectData) {
    try {
      const response = await axios.post('/projects', projectData);
      return response.data;
    } catch (error) {
      console.error('Error creating project:', error);
      throw error;
    }
  }

  // Update project
  async updateProject(projectId, updates) {
    try {
      const response = await axios.patch(`/projects/${projectId}`, updates);
      if (response.data.status === 'success') {
        return response.data.data.project;
      }
      return response.data;
    } catch (error) {
      console.error('Error updating project:', error);
      throw error;
    }
  }

  // Delete project
  async deleteProject(projectId) {
    try {
      const response = await axios.delete(`/projects/${projectId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting project:', error);
      throw error;
    }
  }

  // Get project members
  async getProjectMembers(projectId) {
    try {
      const response = await axios.get(`/projects/${projectId}/members`);
      if (response.data.status === 'success') {
        return response.data.data.members;
      }
      return response.data;
    } catch (error) {
      console.error('Error fetching project members:', error);
      throw error;
    }
  }

  // Add member to project
  async addMember(projectId, memberData) {
    try {
      const response = await axios.post(`/projects/${projectId}/members`, memberData);
      return response.data;
    } catch (error) {
      console.error('Error adding member:', error);
      throw error;
    }
  }

  // Remove member from project
  async removeMember(projectId, memberId) {
    try {
      const response = await axios.delete(`/projects/${projectId}/members/${memberId}`);
      return response.data;
    } catch (error) {
      console.error('Error removing member:', error);
      throw error;
    }
  }

  // Get project statistics
  async getProjectStats(projectId) {
    try {
      const response = await axios.get(`/projects/${projectId}/stats`);
      if (response.data.status === 'success') {
        return response.data.data.stats;
      }
      return response.data;
    } catch (error) {
      console.error('Error fetching project stats:', error);
      throw error;
    }
  }
}

const projectService = new ProjectService();
export default projectService;
