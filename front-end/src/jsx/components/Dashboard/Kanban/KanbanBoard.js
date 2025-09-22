import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { toast } from 'react-toastify';
import { Spinner } from 'react-bootstrap';
import TaskService from '../../../../services/TaskService';
import KanbanConfigService from '../../../../services/KanbanConfigService';
import TaskCard from './TaskCard';
import TaskFormModal from './TaskFormModal';
import KanbanColumn from './KanbanColumn';
import io from 'socket.io-client';

const KanbanBoard = ({ project }) => {
  const { projectId } = useParams();
  const [tasks, setTasks] = useState([]);
  const [columns, setColumns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [socket, setSocket] = useState(null);

  // Load Kanban configuration
  useEffect(() => {
    loadKanbanConfig();
  }, [projectId]);

  const loadKanbanConfig = async () => {
    try {
      const config = await KanbanConfigService.getKanbanConfig(projectId || 'global');
      const activeColumns = config?.columns?.filter(col => col.isActive) || 
                          KanbanConfigService.getDefaultColumns();
      
      // Sort by order
      activeColumns.sort((a, b) => (a.order || 0) - (b.order || 0));
      setColumns(activeColumns);
    } catch (error) {
      console.error('Error loading Kanban config:', error);
      // Fallback to default columns
      setColumns(KanbanConfigService.getDefaultColumns());
    }
  };

  // Handle column title changes
  const handleTitleChange = async (columnId, newTitle) => {
    try {
      // Update local state immediately
      setColumns(prevColumns => 
        prevColumns.map(col => 
          col.id === columnId ? { ...col, title: newTitle } : col
        )
      );

      // Save to backend
      const updatedColumns = columns.map(col => 
        col.id === columnId ? { ...col, title: newTitle } : col
      );

      const configData = {
        projectId: projectId || 'global',
        columns: updatedColumns,
        isGlobal: !projectId || projectId === 'global'
      };

      await KanbanConfigService.saveKanbanConfig(projectId || 'global', configData);
      toast.success(`Column renamed to "${newTitle}"`);
    } catch (error) {
      console.error('Error saving column title:', error);
      toast.error('Failed to save column title');
      // Revert local state on error
      loadKanbanConfig();
    }
  };

  // Initialize socket connection
  useEffect(() => {
    if (projectId) {
      const newSocket = io(process.env.REACT_APP_API_URL || 'http://localhost:5000', {
        auth: {
          token: localStorage.getItem('token')
        }
      });

      newSocket.on('connect', () => {
        console.log('Connected to socket server');
        newSocket.emit('join:project', projectId);
      });

      newSocket.on('task:updated', (updatedTask) => {
        setTasks(prevTasks => 
          prevTasks.map(task => 
            task._id === updatedTask._id ? updatedTask : task
          )
        );
        toast.info('Task updated by another user');
      });

      newSocket.on('task:created', (newTask) => {
        setTasks(prevTasks => [...prevTasks, newTask]);
        toast.success('New task created');
      });

      newSocket.on('task:deleted', (deletedTaskId) => {
        setTasks(prevTasks => 
          prevTasks.filter(task => task._id !== deletedTaskId)
        );
        toast.warning('Task deleted');
      });

      setSocket(newSocket);

      return () => {
        newSocket.emit('leave:project', projectId);
        newSocket.disconnect();
      };
    }
  }, [projectId]);

  // Fetch tasks for the project
  useEffect(() => {
    if (projectId) {
      fetchTasks();
    }
  }, [projectId]);

  const fetchTasks = async () => {
    setLoading(true);
    setError('');
    
    try {
      const fetchedTasks = await TaskService.getTasks(projectId);
      setTasks(fetchedTasks || []);
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setError('Failed to fetch tasks');
      toast.error('Failed to fetch tasks');
    } finally {
      setLoading(false);
    }
  };

  // Group tasks by status
  const tasksByStatus = columns.reduce((acc, column) => {
    acc[column.id] = tasks.filter(task => task.status === column.id);
    return acc;
  }, {});

  // Handle drag end
  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    // If dropped outside droppable area
    if (!destination) {
      return;
    }

    // If dropped in same position
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const taskId = draggableId;
    const newStatus = destination.droppableId;

    // Optimistic update
    setTasks(prevTasks => 
      prevTasks.map(task => 
        task._id === taskId ? { ...task, status: newStatus } : task
      )
    );

    try {
      // Update task status on backend
      await TaskService.updateTask(taskId, { status: newStatus });
      const targetColumn = columns.find(col => col.id === newStatus);
      toast.success(`Task moved to ${targetColumn?.title || newStatus}`);
    } catch (error) {
      console.error('Error updating task status:', error);
      // Revert optimistic update
      setTasks(prevTasks => 
        prevTasks.map(task => 
          task._id === taskId ? { ...task, status: source.droppableId } : task
        )
      );
      toast.error('Failed to update task status');
    }
  };

  // Handle task creation
  const handleCreateTask = async (taskData) => {
    try {
      const newTask = await TaskService.createTask({
        ...taskData,
        project: projectId
      });
      setTasks(prevTasks => [...prevTasks, newTask]);
      setShowTaskModal(false);
      toast.success('Task created successfully');
    } catch (error) {
      console.error('Error creating task:', error);
      toast.error('Failed to create task');
    }
  };

  // Handle task editing
  const handleEditTask = async (taskData) => {
    try {
      const updatedTask = await TaskService.updateTask(editingTask._id, taskData);
      setTasks(prevTasks => 
        prevTasks.map(task => 
          task._id === editingTask._id ? updatedTask : task
        )
      );
      setEditingTask(null);
      setShowTaskModal(false);
      toast.success('Task updated successfully');
    } catch (error) {
      console.error('Error updating task:', error);
      toast.error('Failed to update task');
    }
  };

  // Handle task deletion
  const handleDeleteTask = async (taskId) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await TaskService.deleteTask(taskId);
        setTasks(prevTasks => prevTasks.filter(task => task._id !== taskId));
        toast.success('Task deleted successfully');
      } catch (error) {
        console.error('Error deleting task:', error);
        toast.error('Failed to delete task');
      }
    }
  };

  // Open create task modal
  const openCreateModal = (status = null) => {
    // If no status provided, use the first column
    const defaultStatus = status || (columns.length > 0 ? columns[0].id : 'TODO');
    setEditingTask(null);
    setShowTaskModal(true);
  };

  // Open edit task modal
  const openEditModal = (task) => {
    setEditingTask(task);
    setShowTaskModal(true);
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: '400px' }}>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        {error}
        <button 
          className="btn btn-primary btn-sm ms-3" 
          onClick={fetchTasks}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="kanban-board">
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="row kanban-bx">
          {columns.map((column) => (
            <div key={column.id} className="col-lg-3 col-md-6 mb-4">
              <KanbanColumn
                status={column}
                tasks={tasksByStatus[column.id] || []}
                onCreateTask={() => openCreateModal(column.id)}
                onEditTask={openEditModal}
                onDeleteTask={handleDeleteTask}
                onTitleChange={handleTitleChange}
              />
            </div>
          ))}
        </div>
      </DragDropContext>

      {/* Task Form Modal */}
      <TaskFormModal
        show={showTaskModal}
        onHide={() => {
          setShowTaskModal(false);
          setEditingTask(null);
        }}
        onSubmit={editingTask ? handleEditTask : handleCreateTask}
        task={editingTask}
        projectId={projectId}
        availableStatuses={columns}
        projectMembers={project?.members || []}
      />
    </div>
  );
};

export default KanbanBoard;
