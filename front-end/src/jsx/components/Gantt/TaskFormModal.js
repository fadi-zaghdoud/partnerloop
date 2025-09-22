import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Form, Button, Row, Col, Alert, Badge, InputGroup } from 'react-bootstrap';
import Select from 'react-select';
import { toast } from 'react-toastify';
import TaskService from '../../services/TaskService';

const TaskFormModal = ({ 
  show, 
  onHide, 
  task = null, 
  projectId, 
  onTaskSaved,
  projectMembers = []
}) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    startAt: '',
    dueAt: '',
    assignee: '',
    assignees: [],
    priority: 'MEDIUM',
    estimatedHours: 0,
    tags: [],
    dependencies: []
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [availableTasks, setAvailableTasks] = useState([]);

  // Convert project members to select options format (memoized)
  const memberOptions = useMemo(() => {
    return projectMembers?.map(member => {
      const displayName = member.name || 
                         (member.firstName && member.lastName ? `${member.firstName} ${member.lastName}` : '') ||
                         member.email || 
                         'Unknown User';
      return {
        value: member._id || member.id,
        label: displayName,
        email: member.email,
        avatar: member.avatar
      };
    }) || [];
  }, [projectMembers]);

  // Initialize form data when task or modal visibility changes
  useEffect(() => {
    if (show) {
      if (task) {
        // Editing existing task
        setFormData({
          title: task.title || '',
          description: task.description || '',
          startAt: task.startAt ? new Date(task.startAt).toISOString().slice(0, 16) : '',
          dueAt: task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 16) : '',
          assignee: task.assignee?._id || '',
          assignees: task.assignees?.map(assignee => assignee._id || assignee) || [],
          priority: task.priority || 'MEDIUM',
          estimatedHours: task.estimatedHours || 0,
          tags: task.tags || [],
          dependencies: task.dependencies?.map(dep => dep._id || dep) || []
        });
      } else {
        // Creating new task
        const now = new Date();
        const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        
        setFormData({
          title: '',
          description: '',
          startAt: now.toISOString().slice(0, 16),
          dueAt: nextWeek.toISOString().slice(0, 16),
          assignee: '',
          assignees: [],
          priority: 'MEDIUM',
          estimatedHours: 0,
          tags: [],
          dependencies: []
        });
      }
      
      // Fetch available tasks for dependencies
      fetchAvailableTasks();
    }
  }, [show, task]);

  const fetchAvailableTasks = async () => {
    if (!projectId) return;
    
    try {
      const response = await TaskService.getTasks(projectId);
      if (response.status === 'success') {
        // Exclude current task from dependencies list
        const tasks = response.data.tasks.filter(t => !task || t._id !== task._id);
        setAvailableTasks(tasks);
      }
    } catch (error) {
      console.error('Error fetching available tasks:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type } = e.target;
    let processedValue = value;

    if (type === 'number') {
      processedValue = parseFloat(value) || 0;
    }

    setFormData(prev => ({
      ...prev,
      [name]: processedValue
    }));
  };

  const handleTagAdd = () => {
    const trimmedTag = tagInput.trim();
    if (trimmedTag && !formData.tags.includes(trimmedTag)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, trimmedTag]
      }));
      setTagInput('');
    }
  };

  const handleTagRemove = (tagToRemove) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const handleTagKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTagAdd();
    }
  };

  const handleAssigneesChange = (selectedOptions) => {
    setFormData(prev => ({
      ...prev,
      assignees: selectedOptions ? selectedOptions.map(option => option.value) : []
    }));
  };

  const handleDependencyChange = (e) => {
    const selectedOptions = Array.from(e.target.selectedOptions);
    const dependencies = selectedOptions.map(option => option.value);
    setFormData(prev => ({
      ...prev,
      dependencies
    }));
  };

  const validateForm = () => {
    const errors = [];

    if (!formData.title.trim()) {
      errors.push('Task title is required');
    }

    if (!formData.startAt) {
      errors.push('Start date is required');
    }

    if (!formData.dueAt) {
      errors.push('Due date is required');
    }

    if (formData.startAt && formData.dueAt && new Date(formData.startAt) > new Date(formData.dueAt)) {
      errors.push('Start date cannot be later than due date');
    }

    if (formData.estimatedHours < 0) {
      errors.push('Estimated hours cannot be negative');
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setError(validationErrors.join(', '));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const taskData = {
        ...formData,
        project: projectId,
        startAt: new Date(formData.startAt).toISOString(),
        dueAt: new Date(formData.dueAt).toISOString()
      };

      // Remove empty assignee
      if (!taskData.assignee) {
        delete taskData.assignee;
      }

      let response;
      if (task) {
        // Update existing task
        response = await TaskService.updateTask(task._id, taskData);
        toast.success('Task updated successfully');
      } else {
        // Create new task
        response = await TaskService.createTask(taskData);
        toast.success('Task created successfully');
      }

      if (onTaskSaved) {
        onTaskSaved(response.data.task);
      }

      onHide();
    } catch (error) {
      console.error('Error saving task:', error);
      const errorMessage = error.response?.data?.message || 'Failed to save task';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError('');
    setTagInput('');
    onHide();
  };

  return (
    <Modal show={show} onHide={handleClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          <i className="fas fa-tasks me-2"></i>
          {task ? 'Edit Task' : 'Create New Task'}
        </Modal.Title>
      </Modal.Header>

      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}

          <Row>
            <Col md={8}>
              <Form.Group className="mb-3">
                <Form.Label>Task Title *</Form.Label>
                <Form.Control
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Enter task title"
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
              placeholder="Enter task description (optional)"
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Start Date *</Form.Label>
                <Form.Control
                  type="datetime-local"
                  name="startAt"
                  value={formData.startAt}
                  onChange={handleInputChange}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Due Date *</Form.Label>
                <Form.Control
                  type="datetime-local"
                  name="dueAt"
                  value={formData.dueAt}
                  onChange={handleInputChange}
                  required
                />
              </Form.Group>
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Assignee (Legacy)</Form.Label>
                <Form.Select
                  name="assignee"
                  value={formData.assignee}
                  onChange={handleInputChange}
                >
                  <option value="">Select single assignee (optional)</option>
                  {projectMembers.map(member => {
                    const memberId = member._id || member.id;
                    const memberName = member.name || `${member.firstName} ${member.lastName}` || member.username || 'Unknown User';
                    return (
                      <option key={memberId} value={memberId}>
                        {memberName} ({member.email})
                      </option>
                    );
                  })}
                </Form.Select>
                <Form.Text className="text-muted">
                  For backward compatibility. Use "Assignees" below for multiple members.
                </Form.Text>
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

          {/* Assignees Section */}
          <Row>
            <Col md={12}>
              <Form.Group className="mb-3">
                <Form.Label>Assignees</Form.Label>
                <Select
                  isMulti
                  value={memberOptions.filter(option => formData.assignees.includes(option.value))}
                  onChange={handleAssigneesChange}
                  options={memberOptions}
                  placeholder="Select team members..."
                  className="basic-multi-select"
                  classNamePrefix="select"
                  formatOptionLabel={(option) => (
                    <div className="d-flex align-items-center">
                      <img 
                        src={option.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'} 
                        alt={option.label}
                        className="rounded-circle me-2"
                        style={{ width: '24px', height: '24px', objectFit: 'cover' }}
                        onError={(e) => {
                          e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                        }}
                      />
                      <div>
                        <div className="fw-bold">{option.label}</div>
                        {option.email && <small className="text-muted">{option.email}</small>}
                      </div>
                    </div>
                  )}
                />
                {formData.assignees.length > 0 && (
                  <div className="mt-2">
                    <small className="text-muted">
                      Selected: {formData.assignees.length} member{formData.assignees.length !== 1 ? 's' : ''}
                    </small>
                  </div>
                )}
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Tags</Form.Label>
            <InputGroup>
              <Form.Control
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyPress={handleTagKeyPress}
                placeholder="Add tags (press Enter)"
              />
              <Button variant="outline-secondary" onClick={handleTagAdd}>
                Add
              </Button>
            </InputGroup>
            {formData.tags.length > 0 && (
              <div className="mt-2">
                {formData.tags.map((tag, index) => (
                  <Badge 
                    key={index} 
                    bg="secondary" 
                    className="me-2 mb-1"
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleTagRemove(tag)}
                  >
                    {tag} <i className="fas fa-times ms-1"></i>
                  </Badge>
                ))}
              </div>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Dependencies</Form.Label>
            <Form.Select
              multiple
              name="dependencies"
              value={formData.dependencies}
              onChange={handleDependencyChange}
              style={{ minHeight: '100px' }}
            >
              {availableTasks.map(availableTask => (
                <option key={availableTask._id} value={availableTask._id}>
                  {availableTask.title}
                </option>
              ))}
            </Form.Select>
            <Form.Text className="text-muted">
              Hold Ctrl/Cmd to select multiple tasks. This task will depend on the selected tasks.
            </Form.Text>
          </Form.Group>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={loading}>
            {loading && <i className="fas fa-spinner fa-spin me-2"></i>}
            {task ? 'Update Task' : 'Create Task'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default TaskFormModal;
