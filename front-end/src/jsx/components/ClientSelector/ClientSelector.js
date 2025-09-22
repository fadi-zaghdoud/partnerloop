import React, { useState, useEffect, useCallback } from 'react';
import { Modal, Button, Form, ListGroup } from 'react-bootstrap';
import axiosInstance from '../../../services/AxiosInstance';

const ClientSelector = ({ 
  selectedClient, 
  onClientSelect, 
  disabled = false, 
  className = '',
  placeholder = "Select Client",
  userRole = null // Pass user role for permission check
}) => {
  const [showModal, setShowModal] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');

  // Check if user has permission to select clients
  const canSelectClient = userRole === 'ADMIN';

  // Fetch external users
  const fetchExternalUsers = useCallback(async (search = '') => {
    try {
      setLoading(true);
      setError('');
      
      const params = {};
      if (search.trim()) {
        params.search = search.trim();
      }
      
      const response = await axiosInstance.get('/users/external', { params });
      
      if (response.data.status === 'success') {
        setUsers(response.data.data.users);
      } else {
        throw new Error(response.data.message || 'Failed to fetch users');
      }
    } catch (error) {
      console.error('Error fetching external users:', error);
      setError(error.message || 'Failed to fetch external users');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load users when modal opens
  useEffect(() => {
    if (showModal) {
      fetchExternalUsers(searchTerm);
    }
  }, [showModal, searchTerm, fetchExternalUsers]);

  // Handle search input change
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  // Handle user selection
  const handleUserSelect = (user) => {
    onClientSelect(user);
    setShowModal(false);
    setSearchTerm('');
  };

  // Handle modal close
  const handleCloseModal = () => {
    setShowModal(false);
    setSearchTerm('');
    setError('');
  };

  // Handle remove selected client
  const handleRemoveClient = () => {
    onClientSelect(null);
  };

  return (
    <div className={className}>
      {/* Select Button */}
      <Button
        variant={selectedClient ? "outline-primary" : "primary"}
        onClick={() => setShowModal(true)}
        disabled={disabled || !canSelectClient}
        className="w-100"
      >
        {selectedClient ? (
          <div className="d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center">
              <img
                src={selectedClient.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
                alt="Avatar"
                className="rounded-circle me-2"
                style={{ width: '24px', height: '24px' }}
                onError={(e) => {
                  e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
                }}
              />
              <span>{selectedClient.firstName} {selectedClient.lastName}</span>
            </div>
            <Button
              variant="link"
              size="sm"
              className="text-danger p-0 ms-2"
              onClick={(e) => {
                e.stopPropagation();
                handleRemoveClient();
              }}
              disabled={disabled || !canSelectClient}
            >
              <i className="fas fa-times"></i>
            </Button>
          </div>
        ) : !canSelectClient ? (
          "No permission to select client"
        ) : (
          placeholder
        )}
      </Button>

      {/* Modal */}
      <Modal show={showModal} onHide={handleCloseModal} size="md" centered>
        <Modal.Header closeButton>
          <Modal.Title>Select Client</Modal.Title>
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
                  {users.map((user) => (
                    <ListGroup.Item
                      key={user._id}
                      action
                      onClick={() => handleUserSelect(user)}
                      className="d-flex align-items-center py-3"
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
                        <div className="text-muted small">
                          {user.email}
                        </div>
                      </div>
                    </ListGroup.Item>
                  ))}
                </ListGroup>
              ) : (
                <div className="text-center py-4">
                  <p className="text-muted mb-0">
                    {searchTerm ? 'No users found matching your search.' : 'No external clients found.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </Modal.Body>
        
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseModal}>
            Cancel
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default ClientSelector; 