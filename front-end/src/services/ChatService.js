// src/services/chatService.js
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

// Get auth token from localStorage
const getAuthToken = () => {
  const tokenDetailsString = localStorage.getItem('userDetails');
  if (!tokenDetailsString) {
    throw new Error('No authentication token found');
  }
  const tokenDetails = JSON.parse(tokenDetailsString);
  return tokenDetails.token;
};

// Create axios instance with auth header
const createAuthAPI = () => {
  const token = getAuthToken();
  return axios.create({
    baseURL: API_URL,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  });
};

// Get all conversations for current user
export const getUserConversations = async () => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.get('/chat');
    return response.data;
  } catch (error) {
    console.error('Error fetching conversations:', error);
    throw error;
  }
};

// Create a new conversation
export const createConversation = async (conversationData) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.post('/chat', conversationData);
    return response.data;
  } catch (error) {
    console.error('Error creating conversation:', error);
    throw error;
  }
};

// Create a direct conversation with another user
export const createDirectConversation = async (participantId) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.post('/chat', {
      type: 'DIRECT',
      participantIds: [participantId]
    });
    return response.data;
  } catch (error) {
    console.error('Error creating direct conversation:', error);
    throw error;
  }
};

// Get messages for a conversation
export const getConversationMessages = async (conversationId) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.get(`/chat/${conversationId}/messages`);
    return response.data;
  } catch (error) {
    console.error('Error fetching messages:', error);
    throw error;
  }
};

// Send a message to a conversation
export const sendMessage = async (conversationId, messageData) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.post(`/chat/${conversationId}/messages`, messageData);
    return response.data;
  } catch (error) {
    console.error('Error sending message:', error);
    throw error;
  }
};

// Upload voice file
export const uploadVoice = async (voiceFile) => {
  try {
    const token = getAuthToken();
    const formData = new FormData();
    formData.append('voice', voiceFile);

    const response = await axios.post(`${API_URL}/upload/voice`, formData, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error uploading voice:', error);
    throw error;
  }
};

// Mark messages as read
export const markMessagesAsRead = async (conversationId) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.patch(`/chat/${conversationId}/messages/read`);
    return response.data;
  } catch (error) {
    console.error('Error marking messages as read:', error);
    throw error;
  }
};

// Add reaction to a message
export const addReaction = async (messageId, emoji) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.post(`/chat/messages/${messageId}/reactions`, {
      emoji
    });
    return response.data;
  } catch (error) {
    console.error('Error adding reaction:', error);
    throw error;
  }
};

// Remove reaction from a message
export const removeReaction = async (messageId) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.delete(`/chat/messages/${messageId}/reactions`);
    return response.data;
  } catch (error) {
    console.error('Error removing reaction:', error);
    throw error;
  }
};

// Delete a message
export const deleteMessage = async (messageId, hardDelete = false) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.delete(`/chat/messages/${messageId}?hardDelete=${hardDelete}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting message:', error);
    throw error;
  }
};

// Archive a conversation
export const archiveConversation = async (conversationId) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.patch(`/chat/${conversationId}/archive`);
    return response.data;
  } catch (error) {
    console.error('Error archiving conversation:', error);
    throw error;
  }
};
