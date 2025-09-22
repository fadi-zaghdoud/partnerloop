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

// Get all notifications with pagination
export const getUserNotifications = async (page = 1, limit = 20, unread = false) => {
  try {
    const authAPI = createAuthAPI();
    return authAPI.get(`/notifications?page=${page}&limit=${limit}&unread=${unread}`);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    throw error;
  }
};

// Get unread notification count
export const getUnreadCount = async () => {
  try {
    const authAPI = createAuthAPI();
    return authAPI.get(`/notifications/unread-count`);
  } catch (error) {
    console.error('Error fetching unread count:', error);
    throw error;
  }
};

// Mark notification as read
export const markAsRead = async (notificationId) => {
  try {
    const authAPI = createAuthAPI();
    return authAPI.patch(`/notifications/${notificationId}/read`, {});
  } catch (error) {
    console.error('Error marking notification as read:', error);
    throw error;
  }
};

// Mark all notifications as read
export const markAllAsRead = async () => {
  try {
    const authAPI = createAuthAPI();
    return authAPI.patch(`/notifications/read-all`, {});
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    throw error;
  }
};

// Mark multiple notifications as read
export const markMultipleAsRead = async (notificationIds) => {
  try {
    const authAPI = createAuthAPI();
    return authAPI.patch(`/notifications/read-multiple`, { notificationIds });
  } catch (error) {
    console.error('Error marking multiple notifications as read:', error);
    throw error;
  }
};

// Delete notification
export const deleteNotification = async (notificationId) => {
  try {
    const authAPI = createAuthAPI();
    return authAPI.delete(`/notifications/${notificationId}`);
  } catch (error) {
    console.error('Error deleting notification:', error);
    throw error;
  }
};
