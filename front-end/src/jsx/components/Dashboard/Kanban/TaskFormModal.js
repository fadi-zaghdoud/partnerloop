import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Button, Form, Row, Col, Alert } from 'react-bootstrap';
import Select from 'react-select';
import { toast } from 'react-toastify';

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low', color: '#28a745' },
  { value: 'MEDIUM', label: 'Medium', color: '#fd7e14' },
  { value: 'HIGH', label: 'High', color: '#dc3545' },
  { value: 'CRITICAL', label: 'Critical', color: '#6f42c1' }
];

const STATUS_OPTIONS = [
  { value: 'TODO', label: 'To-Do', color: '#6c757d' },
  { value: 'IN_PROGRESS', label: 'In Progress', color: '#007bff' },
  { value: 'REVIEW', label: 'Review', color: '#ffc107' },
  { value: 'DONE', label: 'Done', color: '#28a745' }
];

const TaskFormModal = ({ show, onHide, onSubmit, task, projectId, availableStatuses, projectMembers }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    status: 'TODO',
    priority: 'MEDIUM',
    assignee: '',
    assignees: [],
    startAt: '',
    dueAt: '',
    progress: 0,
    estimatedHours: '',
    tags: []
  });
  const [errors, setErrors] = useState({});
  const [tagInput, setTagInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Convert availableStatuses to select options format (memoized)
  const statusOptions = useMemo(() => {
    return availableStatuses?.length > 0 
      ? availableStatuses.map(status => ({
          value: status.id,
          label: status.title,
          color: status.color
        }))
      : STATUS_OPTIONS;
  }, [availableStatuses]);

  // Convert project members to select options format (memoized)
  const memberOptions = useMemo(() => {
    console.log('Project Members:', projectMembers); // Debug log
    return [
      { value: '', label: 'Unassigned' },
      ...(projectMembers?.map(member => {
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
      }) || [])
    ];
  }, [projectMembers]);

  // Reset form when modal opens/closes or task changes
  useEffect(() => {
    const defaultStatus = statusOptions.length > 0 ? statusOptions[0].value : 'TODO';
    
    if (show) {
      if (task) {
        // Editing existing task
        setFormData({
          title: task.title || '',
          description: task.description || '',
          status: task.status || defaultStatus,
          priority: task.priority || 'MEDIUM',
          assignee: task.assignee?._id || '',
          assignees: task.assignees?.map(assignee => assignee._id || assignee) || [],
          startAt: task.startAt ? new Date(task.startAt).toISOString().slice(0, 16) : '',
          dueAt: task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 16) : '',
          progress: task.progress || 0,
          estimatedHours: task.estimatedHours || '',
          tags: task.tags || []
        });
      } else {
        // Creating new task
        setFormData({
          title: '',
          description: '',
          status: defaultStatus,
          priority: 'MEDIUM',
          assignee: '',
          assignees: [],
          startAt: '',
          dueAt: '',
          progress: 0,
          estimatedHours: '',
          tags: []
        });
      }
      setErrors({});
      setTagInput('');
    }
  }, [show, task, statusOptions]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  // Handle select changes
  const handleSelectChange = (selectedOption, actionMeta) => {
    setFormData(prev => ({
      ...prev,
      [actionMeta.name]: selectedOption.value
    }));
  };

  // Handle tag input
  const handleTagInputChange = (e) => {
    setTagInput(e.target.value);
  };

  // Add tag
  const addTag = (e) => {
    e.preventDefault();
    const trimmedTag = tagInput.trim();
    if (trimmedTag && !formData.tags.includes(trimmedTag)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, trimmedTag]
      }));
      setTagInput('');
    }
  };

  // Remove tag
  const removeTag = (tagToRemove) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  // Handle tag input key press
  const handleTagKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag(e);
    }
  };

  // Handle assignee multi-select change
  const handleAssigneesChange = (selectedOptions) => {
    setFormData(prev => ({
      ...prev,
      assignees: selectedOptions ? selectedOptions.map(option => option.value) : []
    }));
  };

  // Validate form
  const validateForm = () => {
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Task title is required';
    }

    if (formData.startAt && formData.dueAt) {
      const startDate = new Date(formData.startAt);
      const dueDate = new Date(formData.dueAt);
      if (startDate > dueDate) {
        newErrors.dueAt = 'Due date must be after start date';
      }
    }

    if (formData.progress < 0 || formData.progress > 100) {
      newErrors.progress = 'Progress must be between 0 and 100';
    }

    if (formData.estimatedHours && (isNaN(formData.estimatedHours) || formData.estimatedHours < 0)) {
      newErrors.estimatedHours = 'Estimated hours must be a positive number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Clean and prepare the data
      const submitData = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        status: formData.status,
        priority: formData.priority,
        progress: parseInt(formData.progress) || 0,
        tags: formData.tags || []
      };

      // Only add assignees if there are any selected
      if (formData.assignees && formData.assignees.length > 0) {
        submitData.assignees = formData.assignees;
      }

      // Only add dates if they are provided
      if (formData.startAt) {
        submitData.startAt = new Date(formData.startAt).toISOString();
      }
      
      if (formData.dueAt) {
        submitData.dueAt = new Date(formData.dueAt).toISOString();
      }

      // Only add estimated hours if provided
      if (formData.estimatedHours && formData.estimatedHours !== '') {
        submitData.estimatedHours = parseFloat(formData.estimatedHours);
      }

      console.log('Submitting task data:', submitData); // Debug log

      await onSubmit(submitData);
    } catch (error) {
      console.error('Error submitting task:', error);
      // Show more detailed error to user
      if (error.message) {
        toast.error(`Failed to ${task ? 'update' : 'create'} task: ${error.message}`);
      } else {
        toast.error(`Failed to ${task ? 'update' : 'create'} task`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title>
          {task ? 'Edit Task' : 'Create New Task'}
        </Modal.Title>
      </Modal.Header>

      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {/* Title */}
          <Form.Group className="mb-3">
            <Form.Label>Task Title *</Form.Label>
            <Form.Control
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Enter task title"
              isInvalid={!!errors.title}
            />
            <Form.Control.Feedback type="invalid">
              {errors.title}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Description */}
          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Enter task description"
            />
          </Form.Group>

          <Row>
            {/* Status */}
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Status</Form.Label>
                <Select
                  name="status"
                  value={statusOptions.find(option => option.value === formData.status)}
                  onChange={handleSelectChange}
                  options={statusOptions}
                  formatOptionLabel={(option) => (
                    <div className="d-flex align-items-center">
                      <div 
                        style={{
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          backgroundColor: option.color,
                          marginRight: '8px'
                        }}
                      ></div>
                      {option.label}
                    </div>
                  )}
                />
              </Form.Group>
            </Col>

            {/* Priority */}
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Priority</Form.Label>
                <Select
                  name="priority"
                  value={PRIORITY_OPTIONS.find(option => option.value === formData.priority)}
                  onChange={handleSelectChange}
                  options={PRIORITY_OPTIONS}
                  formatOptionLabel={(option) => (
                    <div className="d-flex align-items-center">
                      <div 
                        style={{
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          backgroundColor: option.color,
                          marginRight: '8px'
                        }}
                      ></div>
                      {option.label}
                    </div>
                  )}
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
                  options={memberOptions.filter(option => option.value !== '')} // Exclude "Unassigned" option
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

          <Row>
            {/* Start Date */}
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Start Date</Form.Label>
                <Form.Control
                  type="datetime-local"
                  name="startAt"
                  value={formData.startAt}
                  onChange={handleChange}
                />
              </Form.Group>
            </Col>

            {/* Due Date */}
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Due Date</Form.Label>
                <Form.Control
                  type="datetime-local"
                  name="dueAt"
                  value={formData.dueAt}
                  onChange={handleChange}
                  isInvalid={!!errors.dueAt}
                />
                <Form.Control.Feedback type="invalid">
                  {errors.dueAt}
                </Form.Control.Feedback>
              </Form.Group>
            </Col>
          </Row>

          <Row>
            {/* Progress */}
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Progress (%)</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  max="100"
                  name="progress"
                  value={formData.progress || 0}
                  onChange={handleChange}
                  placeholder="0"
                  isInvalid={!!errors.progress}
                />
                <Form.Control.Feedback type="invalid">
                  {errors.progress}
                </Form.Control.Feedback>
              </Form.Group>
            </Col>
          </Row>

          {/* Tags */}
          <Form.Group className="mb-3">
            <Form.Label>Tags</Form.Label>
            <div className="d-flex mb-2">
              <Form.Control
                type="text"
                value={tagInput}
                onChange={handleTagInputChange}
                onKeyPress={handleTagKeyPress}
                placeholder="Add a tag"
                className="me-2"
              />
              <Button variant="outline-primary" onClick={addTag} disabled={!tagInput.trim()}>
                Add
              </Button>
            </div>
            {formData.tags.length > 0 && (
              <div>
                {formData.tags.map((tag, index) => (
                  <span key={index} className="badge bg-secondary me-2 mb-2">
                    {tag}
                    <button
                      type="button"
                      className="btn-close btn-close-white ms-2"
                      style={{ fontSize: '0.7rem' }}
                      onClick={() => removeTag(tag)}
                    ></button>
                  </span>
                ))}
              </div>
            )}
          </Form.Group>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={onHide} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                {task ? 'Updating...' : 'Creating...'}
              </>
            ) : (
              task ? 'Update Task' : 'Create Task'
            )}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default TaskFormModal;
