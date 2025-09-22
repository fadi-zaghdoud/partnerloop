import React, { useState } from 'react';
import { Droppable, Draggable } from 'react-beautiful-dnd';
import { Form } from 'react-bootstrap';
import TaskCard from './TaskCard';

const KanbanColumn = ({ status, tasks, onCreateTask, onEditTask, onDeleteTask, onTitleChange }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(status.title);

  const handleTitleClick = () => {
    setIsEditing(true);
    setEditTitle(status.title);
  };

  const handleTitleSave = () => {
    if (editTitle.trim() && editTitle !== status.title) {
      onTitleChange(status.id, editTitle.trim());
    }
    setIsEditing(false);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleTitleSave();
    } else if (e.key === 'Escape') {
      setEditTitle(status.title);
      setIsEditing(false);
    }
  };

  return (
    <div className="kanbanPreview-bx">
      <div className="sub-card align-items-center d-flex justify-content-between mb-4">
        <div style={{ flex: 1 }}>
          {isEditing ? (
            <Form.Control
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={handleKeyPress}
              autoFocus
              style={{
                fontSize: '20px',
                fontWeight: '600',
                color: status.color,
                border: '2px solid #007bff',
                borderRadius: '4px'
              }}
            />
          ) : (
            <h4 
              className="fs-20 mb-0 font-w600" 
              style={{ 
                color: status.color,
                cursor: 'pointer',
                padding: '8px',
                borderRadius: '4px',
                transition: 'background-color 0.2s'
              }}
              onClick={handleTitleClick}
              onMouseOver={(e) => e.target.style.backgroundColor = '#f8f9fa'}
              onMouseOut={(e) => e.target.style.backgroundColor = 'transparent'}
              title="Click to edit column title"
            >
              {status.title} (<span className="totalCount">{tasks.length}</span>)
            </h4>
          )}
        </div>
        <div className="plus-bx">
          <button 
            className="btn btn-link p-0"
            onClick={onCreateTask}
            title="Add new task"
          >
            <i className="fas fa-plus text-primary"></i>
          </button>
        </div>
      </div>

      <Droppable droppableId={status.id}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`draggable-zone dropzoneContainer ${
              snapshot.isDraggingOver ? 'drag-over' : ''
            }`}
            style={{
              minHeight: '400px',
              padding: '8px',
              backgroundColor: snapshot.isDraggingOver ? '#f8f9fa' : 'transparent',
              border: snapshot.isDraggingOver ? '2px dashed #007bff' : '2px dashed transparent',
              borderRadius: '8px',
              transition: 'all 0.2s ease'
            }}
          >
            {tasks.map((task, index) => (
              <Draggable key={task._id} draggableId={task._id} index={index}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    style={{
                      ...provided.draggableProps.style,
                      transform: snapshot.isDragging 
                        ? `${provided.draggableProps.style?.transform} rotate(5deg)` 
                        : provided.draggableProps.style?.transform,
                      transition: 'transform 0.2s ease'
                    }}
                  >
                    <TaskCard
                      task={task}
                      onEdit={() => onEditTask(task)}
                      onDelete={() => onDeleteTask(task._id)}
                      isDragging={snapshot.isDragging}
                    />
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}

            {/* Empty state */}
            {tasks.length === 0 && (
              <div className="text-center py-5">
                <i className="fas fa-tasks fa-3x text-muted mb-3"></i>
                <p className="text-muted">No tasks yet</p>
                <button 
                  className="btn btn-outline-primary btn-sm"
                  onClick={onCreateTask}
                >
                  <i className="fas fa-plus me-2"></i>
                  Add first task
                </button>
              </div>
            )}
          </div>
        )}
      </Droppable>
    </div>
  );
};

export default KanbanColumn;
