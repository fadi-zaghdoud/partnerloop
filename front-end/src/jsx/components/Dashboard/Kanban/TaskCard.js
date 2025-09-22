import React from 'react';
import { Dropdown } from 'react-bootstrap';
import { Link } from 'react-router-dom';

// Default avatar images - you can replace these with your actual images
import pic11 from './../../../../images/contacts/pic11.jpg';
import pic22 from './../../../../images/contacts/pic22.jpg';
import pic33 from './../../../../images/contacts/pic33.jpg';
import pic222 from './../../../../images/contacts/pic222.jpg';

const TaskCard = ({ task, onEdit, onDelete, isDragging }) => {
  // Get priority color
  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'HIGH': return '#dc3545';
      case 'MEDIUM': return '#fd7e14';
      case 'LOW': return '#28a745';
      case 'CRITICAL': return '#6f42c1';
      default: return '#6c757d';
    }
  };

  // Get status color
  const getStatusColor = (status) => {
    switch (status) {
      case 'TODO': return '#6c757d';
      case 'IN_PROGRESS': return '#007bff';
      case 'REVIEW': return '#ffc107';
      case 'DONE': return '#28a745';
      default: return '#6c757d';
    }
  };

  // Calculate days until due date
  const getDaysUntilDue = (dueDate) => {
    if (!dueDate) return null;
    const due = new Date(dueDate);
    const now = new Date();
    const diffTime = due - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const daysUntilDue = getDaysUntilDue(task.dueAt);
  const isOverdue = daysUntilDue < 0;

  // Format due date text
  const getDueDateText = () => {
    if (!task.dueAt) return 'No due date';
    if (isOverdue) return `Overdue by ${Math.abs(daysUntilDue)} days`;
    if (daysUntilDue === 0) return 'Due today';
    if (daysUntilDue === 1) return 'Due tomorrow';
    return `Due in ${daysUntilDue} days`;
  };

  return (
    <div 
      className={`card draggable-handle draggable mb-3 ${isDragging ? 'dragging' : ''} ${isOverdue ? 'overdue' : ''}`}
      style={{
        opacity: isDragging ? 0.8 : 1,
        boxShadow: isDragging ? '0 8px 16px rgba(0,0,0,0.2)' : '0 2px 4px rgba(0,0,0,0.1)',
        border: isOverdue ? '2px solid #dc3545' : '1px solid #dee2e6'
      }}
    >
      <div className="card-body">
        {/* Header with priority and actions */}
        <div className="d-flex justify-content-between mb-2">
          <span className="d-flex align-items-center">
            <svg className="me-2" width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="5" cy="5" r="5" fill={getPriorityColor(task.priority)}/>
            </svg>
            <small className="text-muted">{task.priority || 'MEDIUM'}</small>
          </span>
          
          <Dropdown>
            <Dropdown.Toggle variant="" as="div" className="i-false cursor-pointer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="3.5" cy="11.5" r="2.5" transform="rotate(-90 3.5 11.5)" fill="#717579"/>
                <circle cx="11.5" cy="11.5" r="2.5" transform="rotate(-90 11.5 11.5)" fill="#717579"/>
                <circle cx="19.5" cy="11.5" r="2.5" transform="rotate(-90 19.5 11.5)" fill="#717579"/>
              </svg>
            </Dropdown.Toggle>
            <Dropdown.Menu className="dropdown-menu-right" align="end">
              <Dropdown.Item onClick={onEdit}>
                <i className="fas fa-edit me-2"></i>Edit
              </Dropdown.Item>
              <Dropdown.Item onClick={onDelete} className="text-danger">
                <i className="fas fa-trash me-2"></i>Delete
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>

        {/* Task title */}
        <h6 className="font-w600 fs-16 mb-2">
          <Link to="#" className="text-dark text-decoration-none">
            {task.title || 'Untitled Task'}
          </Link>
        </h6>

        {/* Task description */}
        {task.description && (
          <p className="text-muted small mb-3" style={{ 
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}>
            {task.description}
          </p>
        )}

        {/* Progress bar */}
        <div className="progress default-progress my-3">
          <div 
            className="progress-bar progress-animated"
            style={{
              width: `${task.progress || 0}%`, 
              height: "8px",
              backgroundColor: getStatusColor(task.status)
            }} 
            role="progressbar"
          >
            <span className="sr-only">{task.progress || 0}% Complete</span>
          </div>
        </div>

        {/* Tags */}
        {task.tags && task.tags.length > 0 && (
          <div className="mb-3">
            {task.tags.slice(0, 3).map((tag, index) => (
              <span key={index} className="badge badge-light me-1 mb-1" style={{ fontSize: '10px' }}>
                {tag}
              </span>
            ))}
            {task.tags.length > 3 && (
              <span className="badge badge-secondary" style={{ fontSize: '10px' }}>
                +{task.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Footer with assignees and due date */}
        <div className="row justify-content-between align-items-center kanban-user">
          <div className="col-6">
            {(task.assignees && task.assignees.length > 0) || task.assignee ? (
              <ul className="users d-flex align-items-center" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {/* Display multiple assignees if available */}
                {task.assignees && task.assignees.length > 0 ? (
                  <>
                    {task.assignees.slice(0, 3).map((assignee, index) => (
                      <li key={assignee._id || index} style={{ marginRight: '4px' }}>
                        <img 
                          src={assignee.avatar || pic22} 
                          alt={assignee.name || assignee.firstName || 'User'} 
                          title={assignee.name || `${assignee.firstName || ''} ${assignee.lastName || ''}`.trim() || 'Assigned user'}
                          style={{ 
                            width: '24px', 
                            height: '24px', 
                            borderRadius: '50%',
                            border: '2px solid white',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }}
                        />
                      </li>
                    ))}
                    {/* Show +X more if there are more than 3 assignees */}
                    {task.assignees.length > 3 && (
                      <li style={{ marginLeft: '4px' }}>
                        <span 
                          className="badge badge-secondary d-flex align-items-center justify-content-center"
                          style={{ 
                            width: '24px', 
                            height: '24px', 
                            borderRadius: '50%',
                            fontSize: '10px',
                            fontWeight: 'bold'
                          }}
                          title={`${task.assignees.length - 3} more assignees`}
                        >
                          +{task.assignees.length - 3}
                        </span>
                      </li>
                    )}
                  </>
                ) : (
                  /* Fallback to single assignee for backward compatibility */
                  task.assignee && (
                    <li>
                      <img 
                        src={task.assignee.avatar || pic22} 
                        alt={task.assignee.name || 'User'} 
                        title={task.assignee.name || 'Assigned user'}
                        style={{ width: '24px', height: '24px', borderRadius: '50%' }}
                      />
                    </li>
                  )
                )}
              </ul>
            ) : (
              <small className="text-muted">Unassigned</small>
            )}
          </div>
          <div className="col-6 d-flex justify-content-end">
            <span 
              className={`fs-12 ${isOverdue ? 'text-danger fw-bold' : 'text-muted'}`}
              title={task.dueAt ? new Date(task.dueAt).toLocaleDateString() : 'No due date'}
            >
              <i className={`far fa-clock me-1 ${isOverdue ? 'text-danger' : ''}`}></i>
              {getDueDateText()}
            </span>
          </div>
        </div>

        {/* Estimated vs Actual hours */}
        {(task.estimatedHours || task.actualHours) && (
          <div className="mt-2 pt-2 border-top">
            <small className="text-muted">
              {task.estimatedHours && (
                <span className="me-3">
                  <i className="fas fa-clock me-1"></i>
                  Est: {task.estimatedHours}h
                </span>
              )}
              {task.actualHours && (
                <span>
                  <i className="fas fa-stopwatch me-1"></i>
                  Act: {task.actualHours}h
                </span>
              )}
            </small>
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskCard;
