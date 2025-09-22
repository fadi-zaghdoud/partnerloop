import axios from './AxiosInstance';

class CalendarService {
  // Get tasks assigned to current user
  async getMyTasks(userId) {
    try {
      // Since the current API requires projectId, we'll need to get all projects
      // and fetch tasks for each project, then filter by assignee
      const projectsResponse = await axios.get('/projects');
      const projects = projectsResponse.data.data?.projects || projectsResponse.data || [];
      
      let allUserTasks = [];
      
      // Fetch tasks from all projects and filter by assignee
      for (const project of projects) {
        try {
          const response = await axios.get(`/tasks?projectId=${project._id}`);
          const projectTasks = response.data.data?.tasks || response.data || [];
          
          // Filter tasks assigned to current user (check both assignee and assignees array)
          const userTasks = projectTasks.filter(task => {
            // Check single assignee field (for backward compatibility)
            if (task.assignee && task.assignee._id === userId) {
              return true;
            }
            // Check assignees array
            if (task.assignees && task.assignees.length > 0) {
              return task.assignees.some(assignee => assignee._id === userId);
            }
            return false;
          });
          
          // Add project information to each task
          const tasksWithProject = userTasks.map(task => ({
            ...task,
            project: {
              _id: project._id,
              title: project.title,
              name: project.name
            }
          }));
          
          allUserTasks = allUserTasks.concat(tasksWithProject);
        } catch (error) {
          console.warn(`Failed to fetch tasks for project ${project._id}:`, error);
          // Continue with other projects
        }
      }
      
      return allUserTasks;
    } catch (error) {
      console.error('Error fetching user tasks:', error);
      throw error;
    }
  }

  // Get meetings for current user 
  async getMyMeetings(userId) {
    try {
      // Try to get meetings where user is a participant
      const response = await axios.get(`/meetings?participantId=${userId}`);
      if (response.data.status === 'success') {
        return response.data.data.meetings;
      }
      return response.data; // fallback for direct array response
    } catch (error) {
      console.warn('Meeting endpoint not available yet:', error.message);
      // Return empty array if endpoint doesn't exist yet
      // This allows the calendar to work with just tasks for now
      return [];
    }
  }

  // Format task for FullCalendar
  formatTaskForCalendar(task) {
    // Use dueAt field if available, fallback to dueDate, then startAt, then current date
    const taskDate = task.dueAt || task.dueDate || task.startAt || new Date();
    
    return {
      id: `task-${task._id}`,
      title: `📋 ${task.title}`,
      start: taskDate,
      allDay: true,
      backgroundColor: '#28a745',
      borderColor: '#28a745',
      textColor: '#fff',
      extendedProps: {
        type: 'task',
        data: task,
        projectTitle: task.project?.title || 'Unknown Project'
      }
    };
  }

  // Format meeting for FullCalendar
  formatMeetingForCalendar(meeting) {
    // Get project name
    const projectName = meeting.projectId?.title || 'Unknown Project';
    
    // Get participant count
    const participantCount = meeting.participants ? meeting.participants.length : 0;
    
    // Create enhanced title with project and participant info
    const enhancedTitle = `🤝 ${meeting.title} (${projectName} • ${participantCount} participant${participantCount !== 1 ? 's' : ''})`;
    
    return {
      id: `meeting-${meeting._id}`,
      title: enhancedTitle,
      start: meeting.startTime,
      end: meeting.endTime,
      backgroundColor: '#007bff',
      borderColor: '#007bff',
      textColor: '#fff',
      extendedProps: {
        type: 'meeting',
        data: meeting,
        projectTitle: projectName,
        participantCount: participantCount
      }
    };
  }

  // Get all calendar events for user (tasks + meetings)
  async getMyCalendarEvents(userId) {
    try {
      const [tasks, meetings] = await Promise.all([
        this.getMyTasks(userId),
        this.getMyMeetings(userId)
      ]);

      const taskEvents = tasks.map(task => this.formatTaskForCalendar(task));
      const meetingEvents = meetings.map(meeting => this.formatMeetingForCalendar(meeting));

      return [...taskEvents, ...meetingEvents];
    } catch (error) {
      console.error('Error fetching calendar events:', error);
      throw error;
    }
  }
}

export default new CalendarService();