import React, { useState, useEffect } from 'react';
import { getUserConversations } from '../../../services/ChatService';
import { getCurrentUser } from '../../../services/UserService';
import swal from 'sweetalert';

// Default avatar image
import defaultAvatar from '../../../images/avatar/1.jpg';

const ConversationList = ({ onSelectConversation, selectedConversationId, initialConversations = [], loading: externalLoading }) => {
  const [conversations, setConversations] = useState(initialConversations || []);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // If initialConversations is provided from parent component, use those
  useEffect(() => {
    if (initialConversations && initialConversations.length > 0) {
      setConversations(initialConversations);
    }
  }, [initialConversations]);

  useEffect(() => {
    if (!initialConversations || initialConversations.length === 0) {
      fetchData();
    } else {
      // If we have initialConversations, just fetch the user
      fetchCurrentUser();
    }
  }, [initialConversations]);

  const fetchCurrentUser = async () => {
    try {
      setLoading(true);
      const currentUserRes = await getCurrentUser();
      setCurrentUser(currentUserRes.data.user);
    } catch (error) {
      console.error('Error fetching user data:', error);
      swal('Error', 'Failed to load user data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [conversationsRes, currentUserRes] = await Promise.all([
        getUserConversations(),
        getCurrentUser()
      ]);
      
      // The API directly returns the array of conversations
      setConversations(conversationsRes || []);
      setCurrentUser(currentUserRes.data.user);
    } catch (error) {
      console.error('Error fetching data:', error);
      swal('Error', 'Failed to load conversations', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getOtherParticipant = (conversation) => {
    if (conversation.type !== 'DIRECT' || !currentUser) return null;
    
    const otherParticipant = conversation.participants.find(
      p => p.user._id !== currentUser._id
    );
    
    return otherParticipant?.user || null;
  };

  const getConversationName = (conversation) => {
    if (conversation.type === 'DIRECT') {
      const otherUser = getOtherParticipant(conversation);
      return otherUser ? `${otherUser.firstName} ${otherUser.lastName}` : 'Unknown User';
    }
    return conversation.name || 'Group Chat';
  };

  const getConversationAvatar = (conversation) => {
    if (conversation.type === 'DIRECT') {
      const otherUser = getOtherParticipant(conversation);
      return otherUser?.avatar || defaultAvatar;
    }
    return defaultAvatar;
  };

  const formatLastActivity = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else if (diffInHours < 168) { // 7 days
      return `${Math.floor(diffInHours / 24)}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  if (loading) {
    return (
      <div className="conversation-list">
        <div className="text-center p-4">
          <div className="spinner-border text-primary" role="status">
            <span className="sr-only">Loading...</span>
          </div>
          <p className="mt-2">Loading conversations...</p>
        </div>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="conversation-list">
        <div className="text-center p-4">
          <i className="fas fa-comments fa-3x text-muted mb-3"></i>
          <h5>No Conversations</h5>
          <p className="text-muted">Start a conversation with another user to see it here.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="conversation-list">
      <div className="conversation-header p-3 border-bottom">
        <h6 className="mb-0">Conversations</h6>
      </div>
      
      <div className="conversation-items">
        {conversations.map((conversation) => {
          const isSelected = selectedConversationId === conversation._id;
          const otherUser = getOtherParticipant(conversation);
          
          return (
            <div
              key={conversation._id}
              className={`conversation-item p-3 border-bottom cursor-pointer ${
                isSelected ? 'bg-primary text-white' : 'hover-bg-light'
              }`}
              onClick={() => onSelectConversation(conversation)}
            >
              <div className="d-flex align-items-center">
                <div className="conversation-avatar me-3">
                  <img
                    src={getConversationAvatar(conversation)}
                    alt={getConversationName(conversation)}
                    className="rounded-circle"
                    style={{ width: '50px', height: '50px', objectFit: 'cover' }}
                  />
                </div>
                
                <div className="conversation-info flex-grow-1">
                  <div className="d-flex justify-content-between align-items-start">
                    <h6 className="mb-1 conversation-name">
                      {getConversationName(conversation)}
                    </h6>
                    <small className={`conversation-time ${
                      isSelected ? 'text-white-50' : 'text-muted'
                    }`}>
                      {formatLastActivity(conversation.lastActivity)}
                    </small>
                  </div>
                  {/* Last message preview */}
                  {conversation.lastMessage && (
                    <div
                      className="conversation-last-message text-truncate"
                      style={{
                        fontWeight: conversation.unread && !isSelected ? 'bold' : 'normal',
                        color: isSelected ? '#fff' : '#333',
                        maxWidth: 220,
                      }}
                    >
                      {conversation.lastMessage.type === 'TEXT' && conversation.lastMessage.content
                        ? conversation.lastMessage.content
                        : conversation.lastMessage.type === 'VOICE'
                        ? '[Voice message]'
                        : conversation.lastMessage.type === 'FILE'
                        ? '[File]'
                        : '[Message]'}
                    </div>
                  )}
                  <div className="conversation-meta">
                    <small className={`conversation-type ${
                      isSelected ? 'text-white-50' : 'text-muted'
                    }`}>
                      {conversation.type === 'DIRECT' ? 'Direct Message' : 'Group Chat'}
                    </small>
                    
                    {conversation.type === 'DIRECT' && otherUser && (
                      <span className={`badge ms-2 ${
                        isSelected ? 'bg-white text-primary' : 'bg-secondary'
                      }`}>
                        {otherUser.status === 'APPROVED' ? 'Online' : 'Offline'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ConversationList; 