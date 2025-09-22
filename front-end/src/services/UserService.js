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

// Get all users (for user list)
export const getAllUsers = async () => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.get('/users');
    return response.data;
  } catch (error) {
    console.error('Error fetching users:', error);
    throw error;
  }
};

// Get current user profile
export const getCurrentUser = async () => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.get('/users/me');
    return response.data;
  } catch (error) {
    console.error('Error fetching current user:', error);
    throw error;
  }
};

// Update current user profile
export const updateCurrentUser = async (profileData) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.patch('/users/updateMe', profileData);
    return response.data;
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
};

// Get user by ID
export const getUserById = async (userId) => {
  try {
    const authAPI = createAuthAPI();
    const response = await authAPI.get(`/users/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching user:', error);
    throw error;
  }
}; 