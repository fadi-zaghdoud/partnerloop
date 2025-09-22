import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

// Create axios instance for email requests
const emailAPI = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add authorization header to all requests
emailAPI.interceptors.request.use(
  (config) => {
    const userDetails = localStorage.getItem('userDetails');
    console.log('🔐 Request interceptor - userDetails:', userDetails);
    
    if (userDetails) {
      const { token } = JSON.parse(userDetails);
      console.log('🎫 Token found:', token ? 'YES' : 'NO');
      console.log('🎫 Token preview:', token ? `${token.substring(0, 20)}...` : 'None');
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      console.log('❌ No userDetails in localStorage for request');
    }
    
    console.log('📤 Final request config:', {
      method: config.method,
      url: config.url,
      hasAuth: !!config.headers.Authorization
    });
    
    return config;
  },
  (error) => {
    console.error('🚫 Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
emailAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error);
    return Promise.reject(error);
  }
);

// Email service functions
export const emailService = {
  // Send a new message
  async sendMessage(messageData) {
    try {
      console.log('📧 Sending email with data:', messageData);
      const response = await emailAPI.post('/messages/send', messageData);
      console.log('✅ Email sent successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Email send error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Get inbox messages for a user (where current user is recipient)
  async getInboxMessages(userId, page = 1, limit = 10) {
    try {
      console.log(`📥 Loading inbox for user ${userId}, page ${page}`);
      const response = await emailAPI.get(`/messages/inbox/${userId}?page=${page}&limit=${limit}`);
      console.log('📥 Inbox response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Inbox error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Get sent messages for a user (where current user is sender)
  async getSentMessages(userId, page = 1, limit = 10) {
    try {
      console.log(`📤 Loading sent emails for user ${userId}, page ${page}`);
      const response = await emailAPI.get(`/messages/sent/${userId}?page=${page}&limit=${limit}`);
      console.log('📤 Sent emails response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Sent emails error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Get single message by ID for Read view
  async getMessageById(messageId) {
    try {
      console.log(`📄 Loading message ${messageId}`);
      const response = await emailAPI.get(`/messages/${messageId}`);
      console.log('📄 Message response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Message error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Mark message as read
  async markAsRead(messageId) {
    try {
      console.log(`✅ Marking message ${messageId} as read`);
      const response = await emailAPI.patch(`/messages/read/${messageId}`);
      console.log('✅ Mark as read response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Mark as read error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Move message to trash
  async moveToTrash(messageId) {
    try {
      console.log(`🗑️ Moving message ${messageId} to trash`);
      const response = await emailAPI.patch(`/messages/trash/${messageId}`);
      console.log('🗑️ Move to trash response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Move to trash error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Get trash messages for a user (where isTrash === true)
  async getTrashMessages(userId, page = 1, limit = 10) {
    try {
      console.log(`🗑️ Loading trash for user ${userId}, page ${page}`);
      const response = await emailAPI.get(`/messages/trash/${userId}?page=${page}&limit=${limit}`);
      console.log('🗑️ Trash response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Trash error:', error.response?.data || error.message);
      throw error;
    }
  },

  // Restore message from trash
  async restoreFromTrash(messageId) {
    try {
      const response = await emailAPI.patch(`/messages/restore/${messageId}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Permanently delete message
  async deleteMessagePermanently(messageId) {
    try {
      const response = await emailAPI.delete(`/messages/${messageId}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get email statistics
  async getEmailStats(userId) {
    try {
      console.log('📊 Frontend: Requesting email stats for user:', userId);
      const response = await emailAPI.get(`/messages/stats/${userId}`);
      console.log('✅ Frontend: Email stats response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Frontend: Email stats error:', error);
      if (error.response) {
        console.error('Error response status:', error.response.status);
        console.error('Error response data:', error.response.data);
      }
      throw error;
    }
  },

  // Get all users for recipient selection
  async getUsers() {
    try {
      console.log('🌐 Making API call to /users/for-email');
      const response = await emailAPI.get('/users/for-email');
      console.log('📡 API response:', response);
      return response.data;
    } catch (error) {
      console.error('💥 API error in getUsers:', error);
      throw error;
    }
  }
};

// Helper function to get current user ID
export const getCurrentUserId = () => {
  const userDetails = localStorage.getItem('userDetails');
  console.log('🔑 userDetails from localStorage:', userDetails);
  
  if (userDetails) {
    const user = JSON.parse(userDetails);
    console.log('👤 Parsed user:', user);
    const userId = user.user?._id || user._id || user.id;
    console.log('🆔 Extracted userId:', userId);
    
    if (!userId) {
      console.warn('⚠️ No valid userId found in user object:', user);
    }
    
    return userId;
  }
  console.log('❌ No userDetails found in localStorage - user not logged in');
  return null;
};

// Helper function to format date
export const formatEmailDate = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays === 1) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } else if (diffDays === 2) {
    return 'Yesterday';
  } else if (diffDays <= 7) {
    return `${diffDays - 1}d ago`;
  } else {
    return date.toLocaleDateString();
  }
};

// Helper function to truncate text
export const truncateText = (text, maxLength = 100) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

export default emailService;
