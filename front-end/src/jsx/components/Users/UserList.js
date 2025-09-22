import React, { useState, useEffect } from 'react';
import { getAllUsers } from '../../../services/UserService';
import { createDirectConversation, getUserConversations } from '../../../services/ChatService';
import swal from 'sweetalert';
import { useNavigate } from 'react-router-dom';

// Default avatar image
import defaultAvatar from '../../../images/avatar/1.jpg';

const UserList = () => {
  const [users, setUsers] = useState([]);
  const [userConversations, setUserConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const navigate = useNavigate();

  useEffect(() => {
    fetchUsers();
    fetchUserConversations();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await getAllUsers();
      
      // Get current user ID from localStorage
      const userDetailsString = localStorage.getItem('userDetails');
      let currentUserId = null;
      
      if (userDetailsString) {
        try {
          const userDetails = JSON.parse(userDetailsString);
          currentUserId = userDetails.user?._id;
        } catch (e) {
          console.error('Error parsing user details:', e);
        }
      }
      
      // Filter out the current user from the list
      const filteredUsers = response.data.users?.filter(user => user._id !== currentUserId) || [];
      setUsers(filteredUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      swal('Error', 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserConversations = async () => {
    try {
      const response = await getUserConversations();
      setUserConversations(response.conversations || []);
    } catch (error) {
      console.error('Error fetching user conversations:', error);
      // Don't show error to user, just log it
    }
  };

  const handleStartConversation = async (userId) => {
    try {
      const response = await createDirectConversation(userId);
      
      swal('Success', 'Conversation created!', 'success');
      // Navigate to the conversation or refresh the chat list
      navigate('/chat');
    } catch (error) {
      console.error('Error creating conversation:', error);
      
      // Handle specific error cases
      if (error.response?.data?.code === 'SELF_CONVERSATION') {
        swal('Error', 'You cannot start a conversation with yourself', 'error');
      } else if (error.response?.data?.code === 'CONVERSATION_EXISTS') {
        // If we have an existing conversation, just navigate to chat
        swal('Info', 'Opening existing conversation...', 'info');
        navigate('/chat');
      } else {
        swal('Error', error.response?.data?.error || 'Failed to start conversation', 'error');
      }
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.username?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || user.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status) => {
    const statusConfig = {
      'APPROVED': { class: 'badge-success', text: 'Approved' },
      'PENDING': { class: 'badge-warning', text: 'Pending' },
      'REJECTED': { class: 'badge-danger', text: 'Rejected' }
    };
    
    const config = statusConfig[status] || { class: 'badge-secondary', text: status };
    
    return <span className={`badge ${config.class}`}>{config.text}</span>;
  };

  const getUserTypeBadge = (userType) => {
    const typeConfig = {
      'ADMIN': { class: 'badge-primary', text: 'Admin' },
      'INTERNAL': { class: 'badge-info', text: 'Internal' },
      'EXTERNAL': { class: 'badge-secondary', text: 'External' }
    };
    
    const config = typeConfig[userType] || { class: 'badge-secondary', text: userType };
    
    return <span className={`badge ${config.class}`}>{config.text}</span>;
  };

  // Check if user has an existing conversation with the current user
  const hasExistingConversation = (userId) => {
    return userConversations.some(conversation => 
      conversation.type === 'DIRECT' && 
      conversation.participants.some(participant => participant.user._id === userId)
    );
  };

  if (loading) {
    return (
      <div className="row">
        <div className="col-12">
          <div className="card">
            <div className="card-body text-center">
              <div className="spinner-border text-primary" role="status">
                <span className="sr-only">Loading...</span>
              </div>
              <p className="mt-2">Loading users...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="row">
      <div className="col-12">
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Users</h4>
            <p className="mb-0">Select a user to start a conversation</p>
          </div>
          <div className="card-body">
            {/* Search and Filter Controls */}
            <div className="row mb-4">
              <div className="col-md-6">
                <div className="form-group">
                  <label htmlFor="searchInput">Search Users</label>
                  <input
                    type="text"
                    className="form-control"
                    id="searchInput"
                    placeholder="Search by name, email, or username..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-md-6">
                <div className="form-group">
                  <label htmlFor="statusFilter">Filter by Status</label>
                  <select
                    className="form-control"
                    id="statusFilter"
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="APPROVED">Approved</option>
                    <option value="PENDING">Pending</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Users Grid */}
            <div className="row">
              {filteredUsers.length === 0 ? (
                <div className="col-12 text-center">
                  <p className="text-muted">No users found matching your criteria.</p>
                </div>
              ) : (
                filteredUsers.map((user) => (
                  <div key={user._id} className="col-xl-3 col-lg-4 col-md-6 col-sm-12 mb-4">
                    <div className="card user-card h-100">
                      <div className="card-body text-center">
                        <div className="user-avatar mb-3">
                          <img
                            src={user.avatar || defaultAvatar}
                            alt={`${user.firstName} ${user.lastName}`}
                            className="rounded-circle"
                            style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                          />
                        </div>
                        
                        <h5 className="card-title mb-1">
                          {user.firstName} {user.lastName}
                        </h5>
                        
                        <p className="text-muted mb-2">@{user.username}</p>
                        
                        <p className="text-muted mb-3">{user.email}</p>
                        
                        <div className="user-badges mb-3">
                          {getStatusBadge(user.status)}
                          <span className="mx-1"></span>
                          {getUserTypeBadge(user.userType)}
                          {hasExistingConversation(user._id) && (
                            <>
                              <span className="mx-1"></span>
                              <span className="badge badge-info">
                                <i className="fas fa-comments me-1"></i>
                                Chat History
                              </span>
                            </>
                          )}
                        </div>
                        
                        <button
                          className={`btn btn-sm ${hasExistingConversation(user._id) ? 'btn-success' : 'btn-primary'}`}
                          onClick={() => handleStartConversation(user._id)}
                          disabled={user.status !== 'APPROVED'}
                        >
                          <i className={`fas ${hasExistingConversation(user._id) ? 'fa-comments' : 'fa-comment'} me-1`}></i>
                          {hasExistingConversation(user._id) ? 'Open Chat' : 'Start Chat'}
                        </button>
                        
                        {user.status !== 'APPROVED' && (
                          <small className="d-block text-muted mt-1">
                            User must be approved to start conversation
                          </small>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Results Summary */}
            <div className="row mt-4">
              <div className="col-12">
                <p className="text-muted">
                  Showing {filteredUsers.length} of {users.length} users
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserList; 