import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Table, Button, Badge, Modal, Form } from 'react-bootstrap';
import { toast } from 'react-toastify';

const PendingUsers = () => {
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Helper function to get auth token
  const getAuthToken = () => {
    try {
      const userDetails = JSON.parse(localStorage.getItem('userDetails') || '{}');
      return userDetails.token;
    } catch (error) {
      console.error('Error parsing user details:', error);
      return null;
    }
  };

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const fetchPendingUsers = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      const response = await fetch('http://localhost:5000/api/v1/users/pending', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setPendingUsers(data.data.users);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || `HTTP ${response.status}: Failed to fetch pending users`);
      }
    } catch (error) {
      console.error('Error fetching pending users:', error);
      if (error.message.includes('authentication') || error.message.includes('log in')) {
        toast.error('Please log in again to access this page');
      } else {
        toast.error(`Failed to fetch pending users: ${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId) => {
    try {
      const token = getAuthToken();
      
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      const response = await fetch(`http://localhost:5000/api/v1/users/${userId}/approve`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        toast.success('User approved successfully!');
        fetchPendingUsers(); // Refresh the list
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to approve user');
      }
    } catch (error) {
      console.error('Error approving user:', error);
      toast.error(`Failed to approve user: ${error.message}`);
    }
  };

  const handleReject = async () => {
    try {
      const token = getAuthToken();
      
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      const response = await fetch(`http://localhost:5000/api/v1/users/${selectedUser._id}/reject`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason: rejectionReason })
      });

      if (response.ok) {
        toast.success('User rejected successfully!');
        setShowRejectModal(false);
        setSelectedUser(null);
        setRejectionReason('');
        fetchPendingUsers(); // Refresh the list
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to reject user');
      }
    } catch (error) {
      console.error('Error rejecting user:', error);
      toast.error(`Failed to reject user: ${error.message}`);
    }
  };

  const openRejectModal = (user) => {
    setSelectedUser(user);
    setShowRejectModal(true);
  };

  const closeRejectModal = () => {
    setShowRejectModal(false);
    setSelectedUser(null);
    setRejectionReason('');
  };

  return (
    <>
      <Row>
        <Col lg={12}>
          <Card>
            <Card.Header>
              <Card.Title>Pending User Approvals</Card.Title>
            </Card.Header>
            <Card.Body>
              {loading ? (
                <div className="text-center">
                  <div className="spinner-border" role="status">
                    <span className="visually-hidden">Loading...</span>
                  </div>
                </div>
              ) : pendingUsers.length === 0 ? (
                <div className="text-center py-4">
                  <h5>No pending users</h5>
                  <p className="text-muted">All users have been processed.</p>
                </div>
              ) : (
                <Table responsive>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Username</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Registration Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingUsers.map((user) => (
                      <tr key={user._id}>
                        <td>
                          <div className="d-flex align-items-center">
                            <div className="avatar avatar-xs me-2">
                              <img 
                                src={user.avatar || '/images/user.jpg'} 
                                alt="avatar" 
                                className="rounded-circle"
                              />
                            </div>
                            <div>
                              <h6 className="mb-0">{user.firstName} {user.lastName}</h6>
                            </div>
                          </div>
                        </td>
                        <td>{user.username}</td>
                        <td>{user.email}</td>
                        <td>{user.phone || 'N/A'}</td>
                        <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                        <td>
                          <Badge bg="warning">Pending</Badge>
                        </td>
                        <td>
                          <div className="d-flex gap-2">
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => handleApprove(user._id)}
                            >
                              <i className="fas fa-check"></i> Approve
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => openRejectModal(user)}
                            >
                              <i className="fas fa-times"></i> Reject
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Reject User Modal */}
      <Modal show={showRejectModal} onHide={closeRejectModal}>
        <Modal.Header closeButton>
          <Modal.Title>Reject User</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>
            Are you sure you want to reject the registration for{' '}
            <strong>{selectedUser?.firstName} {selectedUser?.lastName}</strong>?
          </p>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Reason for rejection (optional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Enter reason for rejection..."
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeRejectModal}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleReject}>
            Reject User
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default PendingUsers;
