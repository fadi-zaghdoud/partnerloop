import React, { useState, useEffect, useCallback } from 'react';
import { Modal, Button, Form, ListGroup, Badge } from 'react-bootstrap';
import axiosInstance from '../../../services/AxiosInstance';

const MembersSelector = ({ 
  selectedMembers = [], 
  onMembersSelect, 
  disabled = false, 
  className = '',
  placeholder = "Select Members",
  userRole = null // Pass user role for permission check
}) => {
  const [showModal, setShowModal] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');

  // Check if user has permission to select members
  const canSelectMembers = userRole === 'ADMIN';

  // Fetch internal users
  const fetchInternalUsers = useCallback(async (search = '') => {
    try {
      setLoading(true);
      setError('');
      
      const params = {};
      if (search.trim()) {
        params.search = search.trim();
      }
      
      const response = await axiosInstance.get('/users/internal', { params });
      
      if (response.data.status === 'success') {
        setUsers(response.data.data.users);
      } else {
        throw new Error(response.data.message || 'Failed to fetch users');
      }
    } catch (error) {
      console.error('Error fetching internal users:', error);
      setError(error.message || 'Failed to fetch internal users');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load users when modal opens
  useEffect(() => {
    if (showModal) {
      fetchInternalUsers(searchTerm);
    }
  }, [showModal, searchTerm, fetchInternalUsers]);

  // Handle search input change
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  // Handle user selection/deselection
  const handleUserToggle = (user) => {
    const isSelected = selectedMembers.some(member => member._id === user._id);
    
    if (isSelected) {
      // Remove user
      const updatedMembers = selectedMembers.filter(member => member._id !== user._id);
      onMembersSelect(updatedMembers);
    } else {
      // Add user
      const updatedMembers = [...selectedMembers, user];
      onMembersSelect(updatedMembers);
    }
  };

  // Handle modal close
  const handleCloseModal = () => {
    setShowModal(false);
    setSearchTerm('');
    setError('');
  };

  // Handle remove selected member
  const handleRemoveMember = (memberId) => {
    const updatedMembers = selectedMembers.filter(member => member._id !== memberId);
    onMembersSelect(updatedMembers);
  };

  // Check if a user is selected
  const isUserSelected = (user) => {
    return selectedMembers.some(member => member._id === user._id);
  };

  return (
    <div className={className}>
      {/* Select Button */}
      <Button
        variant={selectedMembers.length > 0 ? "outline-primary" : "primary"}
        onClick={() => setShowModal(true)}
        disabled={disabled || !canSelectMembers}
        className="w-100"
      >
        {selectedMembers.length > 0 ? (
          <div className="d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center">
              <span>{selectedMembers.length} member{selectedMembers.length !== 1 ? 's' : ''} selected</span>
            </div>
          </div>
        ) : !canSelectMembers ? (
          "No permission to select members"
        ) : (
          placeholder
        )}
      </Button>

      {/* Selected Members Tags */}
      {selectedMembers.length > 0 && (
        <div className="mt-2">
          {selectedMembers.map((member) => (
            <Badge
              key={member._id}
              bg="primary"
              className="me-2 mb-2 d-inline-flex align-items-center"
              style={{ fontSize: '0.875rem', padding: '0.5rem' }}
            >
              <img
                src={member.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
                alt="Avatar"
                className="rounded-circle me-2"
                style={{ width: '20px', height: '20px' }}
                onError={(e) => {
                  e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                }}
              />
              <span>{member.firstName} {member.lastName}</span>
              <Button
                variant="link"
                size="sm"
                className="text-white p-0 ms-2"
                onClick={() => handleRemoveMember(member._id)}
                disabled={disabled || !canSelectMembers}
                style={{ textDecoration: 'none' }}
              >
                <i className="fas fa-times"></i>
              </Button>
            </Badge>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal show={showModal} onHide={handleCloseModal} size="md" centered>
        <Modal.Header closeButton>
          <Modal.Title>Select Members</Modal.Title>
        </Modal.Header>
        
        <Modal.Body>
          {/* Search Input */}
          <Form.Group className="mb-3">
            <Form.Control
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={handleSearchChange}
              autoFocus
            />
          </Form.Group>

          {/* Error Message */}
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="text-center py-3">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          )}

          {/* Users List */}
          {!loading && !error && (
            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {users.length > 0 ? (
                <ListGroup>
                  {users.map((user) => {
                    const isSelected = isUserSelected(user);
                    return (
                      <ListGroup.Item
                        key={user._id}
                        action
                        onClick={() => handleUserToggle(user)}
                        className={`d-flex align-items-center py-3 ${isSelected ? 'bg-primary text-white' : ''}`}
                        style={{ cursor: 'pointer' }}
                      >
                        <img
                          src={user.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
                          alt="Avatar"
                          className="rounded-circle me-3"
                          style={{ width: '40px', height: '40px' }}
                          onError={(e) => {
                            e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                          }}
                        />
                        <div className="flex-grow-1">
                          <div className="fw-bold">
                            {user.firstName} {user.lastName}
                          </div>
                          <div className={isSelected ? 'text-white-50' : 'text-muted small'}>
                            {user.email}
                          </div>
                        </div>
                        {isSelected && (
                          <div className="ms-2">
                            <i className="fas fa-check text-white"></i>
                          </div>
                        )}
                      </ListGroup.Item>
                    );
                  })}
                </ListGroup>
              ) : (
                <div className="text-center py-4">
                  <p className="text-muted mb-0">
                    {searchTerm ? 'No users found matching your search.' : 'No internal members found.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </Modal.Body>
        
        <Modal.Footer>
          <div className="me-auto">
            <small className="text-muted">
              {selectedMembers.length} member{selectedMembers.length !== 1 ? 's' : ''} selected
            </small>
          </div>
          <Button variant="secondary" onClick={handleCloseModal}>
            Done
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default MembersSelector; 