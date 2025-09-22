import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import ConversationList from './ConversationList';
import ChatWindow from './ChatWindow';
import { getUserConversations } from '../../../services/ChatService';

const ChatApp = () => {
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [highlightMessageId, setHighlightMessageId] = useState(null);
  const location = useLocation();
  
  useEffect(() => {
    // Load conversations when component mounts
    loadConversations();
    
    // Check for navigation state from notification click
    if (location.state?.fromNotification) {
      console.log('Navigated from notification:', location.state);
      setHighlightMessageId(location.state.highlightMessageId);
    }
    
    // Legacy support: Check localStorage for older implementations
    const selectedConversationId = localStorage.getItem('selectedConversationId');
    if (selectedConversationId) {
      console.log('Found selected conversation ID in localStorage:', selectedConversationId);
      localStorage.removeItem('selectedConversationId');
    }
  }, [location.state]);
  
  const loadConversations = async () => {
    try {
      setLoading(true);
      const response = await getUserConversations();
      // The API directly returns the array of conversations
      const allConversations = response || [];
      setConversations(allConversations);
      
      // First priority: Check for conversation ID in router state (coming from React Router navigation)
      if (location.state?.selectedConversationId && allConversations.length > 0) {
        console.log('Setting selected conversation from router state:', location.state.selectedConversationId);
        
        // Find the conversation in the loaded conversations
        const conversationToSelect = allConversations.find(
          conversation => conversation._id === location.state.selectedConversationId
        );
        
        // If found, select it
        if (conversationToSelect) {
          setSelectedConversation(conversationToSelect);
        }
      }
      // Second priority: Check localStorage for older implementations
      else {
        const selectedConversationId = localStorage.getItem('selectedConversationId');
        if (selectedConversationId && allConversations.length > 0) {
          console.log('Setting selected conversation from localStorage ID:', selectedConversationId);
          
          // Find the conversation in the loaded conversations
          const conversationToSelect = allConversations.find(
            conversation => conversation._id === selectedConversationId
          );
          
          // If found, select it
          if (conversationToSelect) {
            setSelectedConversation(conversationToSelect);
          }
          
          // Remove it from localStorage to avoid persistent selection
          localStorage.removeItem('selectedConversationId');
        }
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectConversation = (conversation) => {
    setSelectedConversation(conversation);
  };

  const handleMessageSent = (message) => {
    // You can add logic here to update conversation list
    // For example, update last activity or unread count
    console.log('Message sent:', message);
  };

  return (
    <div className="row">
      <div className="col-12">
        <div className="card">
          <div className="card-body p-0">
            <div className="row g-0">
              {/* Conversation List Sidebar */}
              <div className="col-md-4 col-lg-3 border-end">
                <ConversationList
                  onSelectConversation={handleSelectConversation}
                  selectedConversationId={selectedConversation?._id}
                  initialConversations={conversations}
                  loading={loading}
                />
              </div>
              
              {/* Chat Window */}
              <div className="col-md-8 col-lg-9">
                <div className="h-100" style={{ minHeight: '500px' }}>
                  <ChatWindow
                    selectedConversation={selectedConversation}
                    onMessageSent={handleMessageSent}
                    highlightMessageId={highlightMessageId}
                    fromNotification={location.state?.fromNotification}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatApp; 