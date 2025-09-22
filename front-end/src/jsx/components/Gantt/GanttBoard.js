import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, Row, Col, Button, Modal, Form, Alert, Spinner, ProgressBar, Badge, Dropdown } from 'react-bootstrap';
import Gantt from 'frappe-gantt';
import { toast } from 'react-toastify';
import io from 'socket.io-client';
import TaskService from '../../../services/TaskService';
import './GanttBoard.scss';

const GanttBoard = ({ projectId, onTaskSelect }) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [viewMode, setViewMode] = useState('Day');
  const [socket, setSocket] = useState(null);
  const [stats, setStats] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [customColumnWidth, setCustomColumnWidth] = useState(null);
  const containerScrollRef = useRef(null);
  
  const ganttRef = useRef();
  const ganttInstance = useRef();

  // Initialize Socket.io connection
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token && projectId) {
      const socketInstance = io(process.env.REACT_APP_API_URL || 'http://localhost:5000', {
        auth: { token }
      });

      socketInstance.emit('join:project', projectId);
      
      // Listen for real-time task updates
      socketInstance.on('task:updated', handleRealTimeTaskUpdate);
      socketInstance.on('task:created', handleRealTimeTaskCreate);
      socketInstance.on('task:deleted', handleRealTimeTaskDelete);

      setSocket(socketInstance);

      return () => {
        socketInstance.emit('leave:project', projectId);
        socketInstance.disconnect();
      };
    }
  }, [projectId]);

  // Handle real-time updates
  const handleRealTimeTaskUpdate = (data) => {
    setTasks(prevTasks => {
      const updatedTasks = prevTasks.map(task => 
        task._id === data.task._id ? data.task : task
      );
      return updatedTasks;
    });
    
    if (ganttInstance.current) {
      refreshGanttChart();
    }
    
    toast.info('Task updated in real-time', { position: 'top-right', autoClose: 2000 });
  };

  const handleRealTimeTaskCreate = (data) => {
    setTasks(prevTasks => [...prevTasks, data.task]);
    if (ganttInstance.current) {
      refreshGanttChart();
    }
    toast.success('New task added', { position: 'top-right', autoClose: 2000 });
  };

  const handleRealTimeTaskDelete = (data) => {
    setTasks(prevTasks => prevTasks.filter(task => task._id !== data.taskId));
    if (ganttInstance.current) {
      refreshGanttChart();
    }
    toast.warn('Task deleted', { position: 'top-right', autoClose: 2000 });
  };

  // Fetch tasks from API
  const fetchTasks = async () => {
    if (!projectId) return;
    
    setLoading(true);
    setError('');
    
    try {
      const tasks = await TaskService.getTasks(projectId);
      setTasks(tasks);
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setError('Failed to fetch tasks');
      toast.error('Failed to fetch tasks');
    } finally {
      setLoading(false);
    }
  };

  // Fetch task statistics
  const fetchTaskStats = async () => {
    if (!projectId) return;
    
    try {
      const stats = await TaskService.getTaskStats(projectId);
      setStats(stats);
    } catch (err) {
      console.error('Error fetching task stats:', err);
    }
  };

  // Convert tasks to Gantt format
  const convertTasksToGanttFormat = (tasks) => {
    return tasks.map(task => {
      const startDate = new Date(task.startAt);
      const endDate = new Date(task.dueAt);
      
      return {
        id: task._id,
        name: task.title,
        start: startDate,
        end: endDate,
        progress: task.progress || 0,
        dependencies: task.dependencies?.map(dep => dep._id || dep).join(',') || '',
        custom_class: getTaskCustomClass(task),
        task: task // Store original task data
      };
    });
  };

  // Get custom CSS class based on task status
  const getTaskCustomClass = (task) => {
    const now = new Date();
    const dueDate = new Date(task.dueAt);
    
    if (task.progress === 100) return 'gantt-task-completed';
    if (dueDate < now && task.progress < 100) return 'gantt-task-overdue';
    if (task.priority === 'HIGH' || task.priority === 'CRITICAL') return 'gantt-task-high-priority';
    if (task.progress > 0) return 'gantt-task-in-progress';
    return 'gantt-task-normal';
  };

  // Initialize or refresh Gantt chart
  const initializeGanttChart = () => {
    if (!ganttRef.current || displayedTasks.length === 0) return;

    try {
      const ganttTasks = convertTasksToGanttFormat(displayedTasks);
      const columnWidth = customColumnWidth || columnWidthMap[viewMode] || 36;
      if (ganttInstance.current) {
        ganttInstance.current.options.column_width = columnWidth;
        ganttInstance.current.refresh(ganttTasks);
      } else {
        ganttInstance.current = new Gantt(ganttRef.current, ganttTasks, {
          header_height: 42,
          column_width: columnWidth,
          step: 24,
          view_modes: ['Quarter Day', 'Half Day', 'Day', 'Week', 'Month'],
          bar_height: 26,
          bar_corner_radius: 4,
          padding: 20,
          view_mode: viewMode,
          date_format: 'YYYY-MM-DD',
          custom_popup_html: (task) => createTaskPopupHTML(task),
          on_click: handleTaskClick,
          on_date_change: handleTaskDateChange,
          on_progress_change: handleTaskProgressChange,
          on_view_change: (mode) => setViewMode(mode)
        });
      }
      // Defer weekend highlight to ensure DOM ready
      setTimeout(highlightWeekends, 0);
    } catch (error) {
      console.error('Error initializing Gantt chart:', error);
      setError('Failed to initialize Gantt chart');
    }
  };

  const refreshGanttChart = () => {
    if (ganttInstance.current && displayedTasks.length > 0) {
      const ganttTasks = convertTasksToGanttFormat(displayedTasks);
      ganttInstance.current.refresh(ganttTasks);
      setTimeout(highlightWeekends, 0);
    }
  };

  // Create custom popup HTML for tasks
  const createTaskPopupHTML = (task) => {
    const originalTask = task.task;
    const assigneeName = originalTask?.assignee?.name || 'Unassigned';
    const progress = task.progress || 0;
    const start = new Date(task.start).toLocaleDateString();
    const end = new Date(task.end).toLocaleDateString();
    const remaining = (() => {
      if (progress === 100) return 'Completed';
      const days = Math.ceil((task.end - Date.now())/86400000);
      return days >= 0 ? days + ' day' + (days!==1?'s':'') + ' left' : Math.abs(days) + ' day' + (Math.abs(days)!==1?'s':'') + ' overdue';
    })();
    return `
      <div class="details-container">
        <h5>${task.name}</h5>
        <p><strong>Assignee:</strong> ${assigneeName}</p>
        <p><strong>Progress:</strong> ${progress}%</p>
        <p><strong>Priority:</strong> ${originalTask?.priority || 'MEDIUM'}</p>
        <p><strong>Schedule:</strong> ${start} → ${end}</p>
        <p><strong>Status:</strong> ${originalTask?.status || 'TODO'} (${remaining})</p>
        ${originalTask?.description ? `<p><strong>Description:</strong> ${originalTask.description}</p>` : ''}
      </div>
    `;
  };

  // Handle task click in Gantt
  const handleTaskClick = (task) => {
    const originalTask = tasks.find(t => t._id === task.id);
    if (originalTask) {
      setEditingTask(originalTask);
      setShowTaskModal(true);
      if (onTaskSelect) {
        onTaskSelect(originalTask);
      }
    }
  };

  // Handle task date change (drag & drop)
  const handleTaskDateChange = async (task, start, end) => {
    try {
      await TaskService.updateTask(task.id, {
        startAt: start.toISOString(),
        dueAt: end.toISOString()
      });
      
      toast.success('Task dates updated successfully');
    } catch (error) {
      console.error('Error updating task dates:', error);
      toast.error('Failed to update task dates');
      refreshGanttChart(); // Revert changes on error
    }
  };

  // Handle task progress change
  const handleTaskProgressChange = async (task, progress) => {
    try {
      await TaskService.updateTask(task.id, {
        progress: Math.round(progress)
      });
      
      toast.success('Task progress updated successfully');
    } catch (error) {
      console.error('Error updating task progress:', error);
      toast.error('Failed to update task progress');
      refreshGanttChart(); // Revert changes on error
    }
  };

  // Update task
  const handleUpdateTask = async (taskData) => {
    try {
      const updatedTask = await TaskService.updateTask(editingTask._id, taskData);
      
      setTasks(prev => prev.map(task => 
        task._id === editingTask._id ? updatedTask : task
      ));
      setShowTaskModal(false);
      setEditingTask(null);
      toast.success('Task updated successfully');
    } catch (error) {
      console.error('Error updating task:', error);
      toast.error('Failed to update task');
    }
  };

  // Change view mode
  const changeViewMode = (mode) => {
    setViewMode(mode);
    if (ganttInstance.current) {
      ganttInstance.current.change_view_mode(mode);
    }
  };

  // Filtered tasks for display
  const displayedTasks = useMemo(() => {
    return tasks
      .filter(t => statusFilter === 'ALL' || (t.status || 'TODO') === statusFilter)
      .filter(t => priorityFilter === 'ALL' || (t.priority || 'MEDIUM') === priorityFilter);
  }, [tasks, statusFilter, priorityFilter]);

  const columnWidthMap = { 'Quarter Day': 18, 'Half Day': 22, Day: 36, Week: 70, Month: 120 };
  const calcFitColumnWidth = () => {
    if (!displayedTasks.length || !containerScrollRef.current) return null;
    const minStart = Math.min(...displayedTasks.map(t => new Date(t.startAt).getTime()));
    const maxEnd = Math.max(...displayedTasks.map(t => new Date(t.dueAt).getTime()));
    const spanDays = Math.max(1, Math.round((maxEnd - minStart) / 86400000) + 1);
    const available = containerScrollRef.current.clientWidth - 40; // padding
    return Math.max(20, Math.floor(available / spanDays));
  };
  const scrollToToday = () => {
    if (!ganttRef.current || !containerScrollRef.current) return;
    const todayHighlight = ganttRef.current.querySelector('.today-highlight');
    if (todayHighlight) {
      const x = parseFloat(todayHighlight.getAttribute('x')) || 0;
      containerScrollRef.current.scrollTo({ left: Math.max(0, x - 100), behavior: 'smooth' });
    }
  };
  const fitToScreen = () => {
    const width = calcFitColumnWidth();
    if (width) {
      setCustomColumnWidth(width);
      setTimeout(() => refreshGanttChart(), 50);
    }
  };
  const highlightWeekends = () => {
    if (!ganttInstance.current) return;
    const g = ganttInstance.current;
    const svg = g.$svg;
    if (!svg) return;

    // If dates array not yet populated, retry on next frame
    if (!Array.isArray(g.dates) || !g.dates.length) {
      requestAnimationFrame(highlightWeekends);
      return;
    }

    // Remove previous layer
    const old = svg.querySelector('#weekend-layer');
    if (old) old.remove();

    const layer = document.createElementNS('http://www.w3.org/2000/svg','g');
    layer.setAttribute('id','weekend-layer');
    svg.insertBefore(layer, svg.firstChild); // keep behind grid/ bars

    const colW = g.options.column_width || 36;
    const padding = g.options.padding || 0;

    // Determine height from grid bbox if available
    const gridGroup = svg.querySelector('.grid');
    let gridHeight = 0;
    try { gridHeight = gridGroup ? gridGroup.getBBox().height : 0; } catch(e) { gridHeight = 0; }
    if (!gridHeight) gridHeight = (g.options.header_height || 40) + (displayedTasks.length * (g.options.bar_height + 8));

    g.dates.forEach((d, i) => {
      const day = d.getDay();
      if (day === 0 || day === 6) {
        const x = padding + i * colW; // compute x manually
        const rect = document.createElementNS('http://www.w3.org/2000/svg','rect');
        rect.setAttribute('x', x);
        rect.setAttribute('y', 0);
        rect.setAttribute('width', colW);
        rect.setAttribute('height', gridHeight);
        rect.setAttribute('fill', day === 0 ? '#f1f5f9' : '#f8fafc');
        rect.setAttribute('opacity', '0.55');
        layer.appendChild(rect);
      }
    });
  };

  // Effects
  useEffect(() => {
    if (projectId) {
      fetchTasks();
      fetchTaskStats();
    }
  }, [projectId]);

  useEffect(() => {
    if (displayedTasks.length > 0) {
      initializeGanttChart();
    }
  }, [displayedTasks, viewMode, customColumnWidth]);

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '400px' }}>
        <Spinner animation="border" variant="primary" />
        <span className="ms-2">Loading Gantt chart...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="danger" className="m-3">
        <Alert.Heading>Error Loading Gantt Chart</Alert.Heading>
        <p>{error}</p>
        <Button variant="outline-danger" onClick={() => fetchTasks()}>
          Retry
        </Button>
      </Alert>
    );
  }

  if (!projectId) {
    return (
      <Alert variant="info" className="m-3">
        <Alert.Heading>No Project Selected</Alert.Heading>
        <p>Please select a project to view the Gantt chart.</p>
      </Alert>
    );
  }

  return (
    <Card className="gantt-board-card">
      <div className="gantt-header-wrapper">
        <div className="gantt-title-row">
          <h4 className="gantt-title mb-0"><i className="fas fa-diagram-project me-2"></i> Gantt Chart</h4>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <div className="view-mode-group btn-group btn-group-sm" role="group">
              {['Day','Week','Month'].map(mode => (
                <button key={mode} type="button" className={`btn ${viewMode === mode ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => changeViewMode(mode)}>{mode}</button>
              ))}
            </div>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={scrollToToday} title="Scroll to Today">Today</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fitToScreen} title="Fit Timeline">Fit</button>
          </div>
        </div>
        {stats && (
          <div className="gantt-stats-inline">
            <div className="stat-box total"><span className="label">Total</span><span className="value">{stats.totalTasks}</span></div>
            <div className="stat-box completed"><span className="label">Done</span><span className="value">{stats.completedTasks}</span></div>
            <div className="stat-box in-progress"><span className="label">In Progress</span><span className="value">{stats.inProgressTasks}</span></div>
            <div className="stat-box overdue"><span className="label">Overdue</span><span className="value">{stats.overdueTasks}</span></div>
            <div className="overall-progress mini">
              <div className="progress-label">Progress</div>
              <div className="progress-shell"><div className="progress-fill" style={{ width: `${Math.round(stats.avgProgress)}%` }} /></div>
              <div className="progress-percent">{Math.round(stats.avgProgress)}%</div>
            </div>
          </div>
        )}
        <div className="gantt-toolbar mt-2">
          <div className="gantt-filters d-flex align-items-center gap-2">
            <select className="form-select form-select-sm" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              {['ALL','TODO','IN_PROGRESS','REVIEW','DONE'].map(s => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
            </select>
            <select className="form-select form-select-sm" value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
              {['ALL','LOW','MEDIUM','HIGH','CRITICAL'].map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <ul className="gantt-legend list-unstyled mb-0 d-flex flex-wrap gap-3">
            <li><span className="dot completed" />Completed</li>
            <li><span className="dot in-progress" />In Progress</li>
            <li><span className="dot high" />High Priority</li>
            <li><span className="dot overdue" />Overdue</li>
            <li><span className="dot normal" />Planned</li>
          </ul>
        </div>
      </div>
      <Card.Body className="p-0">
        {displayedTasks.length === 0 ? (
          <div className="text-center py-5">
            <i className="fas fa-tasks fa-3x text-muted mb-3"></i>
            <h5 className="text-muted">No Tasks Found</h5>
            <p className="text-muted">Adjust filters or create tasks to see them here.</p>
          </div>
        ) : (
          <div className="gantt-container" ref={containerScrollRef}>
            <div ref={ganttRef} className="gantt-target"></div>
          </div>
        )}
      </Card.Body>

      {/* Task Edit Modal */}
      <TaskEditModal 
        show={showTaskModal}
        task={editingTask}
        onHide={() => {
          setShowTaskModal(false);
          setEditingTask(null);
        }}
        onSave={handleUpdateTask}
      />
    </Card>
  );
};

// Task Edit Modal Component
const TaskEditModal = ({ show, task, onHide, onSave }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    progress: 0,
    priority: 'MEDIUM',
    estimatedHours: 0
  });

  useEffect(() => {
    if (task) {
      setFormData({
        title: task.title || '',
        description: task.description || '',
        progress: task.progress || 0,
        priority: task.priority || 'MEDIUM',
        estimatedHours: task.estimatedHours || 0
      });
    }
  }, [task]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleInputChange = (e) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }));
  };

  return (
    <Modal show={show} onHide={onHide} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Edit Task</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Row>
            <Col md={8}>
              <Form.Group className="mb-3">
                <Form.Label>Task Title</Form.Label>
                <Form.Control
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Priority</Form.Label>
                <Form.Select
                  name="priority"
                  value={formData.priority}
                  onChange={handleInputChange}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              name="description"
              value={formData.description}
              onChange={handleInputChange}
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Progress (%)</Form.Label>
                <Form.Control
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  name="progress"
                  value={formData.progress}
                  onChange={handleInputChange}
                />
                <div className="d-flex justify-content-between">
                  <small className="text-muted">0%</small>
                  <Badge bg="primary">{formData.progress}%</Badge>
                  <small className="text-muted">100%</small>
                </div>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Estimated Hours</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  step="0.5"
                  name="estimatedHours"
                  value={formData.estimatedHours}
                  onChange={handleInputChange}
                />
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>
            Cancel
          </Button>
          <Button variant="primary" type="submit">
            Save Changes
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default GanttBoard;
