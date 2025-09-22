import axios from 'axios';
import swal from 'sweetalert';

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
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
emailAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      
      // Handle specific error cases
      if (status === 401) {
        swal('Error', 'You are not authorized. Please login again.', 'error');
        localStorage.removeItem('token');
        window.location.href = '/login';
      } else if (status === 403) {
        swal('Error', data.message || 'Access denied', 'error');
      } else if (status === 404) {
        swal('Error', data.message || 'Email not found', 'error');
      } else if (status === 500) {
        swal('Error', 'Internal server error. Please try again later.', 'error');
      }
    } else {
      swal('Error', 'Network error. Please check your connection.', 'error');
    }
    
    return Promise.reject(error);
  }
);

// --- EMAIL ACTIONS ---

// Send a new email
export async function sendEmail(emailData) {
  try {
    const response = await emailAPI.post('/emails/send', emailData);
    if (response.data.success) {
      swal('Success', 'Email sent successfully!', 'success');
      return response.data;
    }
    throw new Error(response.data.message || 'Failed to send email');
  } catch (error) {
    console.error('Send email error:', error);
    throw error;
  }
}

// Get inbox emails for a user
export async function getInboxEmails(userId, options = {}) {
  try {
    const { page = 1, limit = 20, includeTrash = false, filter = 'all' } = options;
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      includeTrash: includeTrash.toString(),
      filter
    });
    
    const response = await emailAPI.get(`/emails/inbox/${userId}?${queryParams}`);
    return response.data;
  } catch (error) {
    console.error('Get inbox emails error:', error);
    throw error;
  }
}

// Get sent emails for a user
export async function getSentEmails(userId, options = {}) {
  try {
    const { page = 1, limit = 20, includeTrash = false } = options;
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      includeTrash: includeTrash.toString()
    });
    
    const response = await emailAPI.get(`/emails/sent/${userId}?${queryParams}`);
    return response.data;
  } catch (error) {
    console.error('Get sent emails error:', error);
    throw error;
  }
}

// Get trash emails for a user
export async function getTrashEmails(userId, options = {}) {
  try {
    const { page = 1, limit = 20 } = options;
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString()
    });
    
    const response = await emailAPI.get(`/emails/trash/${userId}?${queryParams}`);
    return response.data;
  } catch (error) {
    console.error('Get trash emails error:', error);
    throw error;
  }
}

// Get email statistics for a user
export async function getEmailStats(userId) {
  try {
    const response = await emailAPI.get(`/emails/stats/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Get email stats error:', error);
    throw error;
  }
}

// Get single email by ID
export async function getEmailById(emailId) {
  try {
    const response = await emailAPI.get(`/emails/${emailId}`);
    return response.data;
  } catch (error) {
    console.error('Get email by ID error:', error);
    throw error;
  }
}

// Mark email as read
export async function markEmailAsRead(emailId) {
  try {
    const response = await emailAPI.patch(`/emails/read/${emailId}`);
    if (response.data.success) {
      return response.data;
    }
    throw new Error(response.data.message || 'Failed to mark email as read');
  } catch (error) {
    console.error('Mark email as read error:', error);
    throw error;
  }
}

// Move email to trash
export async function moveEmailToTrash(emailId) {
  try {
    const response = await emailAPI.patch(`/emails/trash/${emailId}`);
    if (response.data.success) {
      swal('Success', 'Email moved to trash!', 'success');
      return response.data;
    }
    throw new Error(response.data.message || 'Failed to move email to trash');
  } catch (error) {
    console.error('Move email to trash error:', error);
    throw error;
  }
}

// Restore email from trash
export async function restoreEmailFromTrash(emailId) {
  try {
    const response = await emailAPI.patch(`/emails/restore/${emailId}`);
    if (response.data.success) {
      swal('Success', 'Email restored from trash!', 'success');
      return response.data;
    }
    throw new Error(response.data.message || 'Failed to restore email from trash');
  } catch (error) {
    console.error('Restore email from trash error:', error);
    throw error;
  }
}

// Permanently delete email
export async function deleteEmailPermanently(emailId) {
  try {
    const result = await swal({
      title: 'Are you sure?',
      text: 'This email will be permanently deleted and cannot be recovered!',
      icon: 'warning',
      buttons: ['Cancel', 'Yes, delete it!'],
      dangerMode: true,
    });
    
    if (result) {
      const response = await emailAPI.delete(`/emails/${emailId}`);
      if (response.data.success) {
        swal('Deleted!', 'Email has been permanently deleted.', 'success');
        return response.data;
      }
      throw new Error(response.data.message || 'Failed to delete email permanently');
    }
    return null; // User cancelled
  } catch (error) {
    console.error('Delete email permanently error:', error);
    throw error;
  }
}

// Bulk operations
export async function bulkMarkAsRead(emailIds) {
  try {
    const promises = emailIds.map(id => markEmailAsRead(id));
    const results = await Promise.allSettled(promises);
    
    const successful = results.filter(result => result.status === 'fulfilled').length;
    const failed = results.filter(result => result.status === 'rejected').length;
    
    if (successful > 0) {
      swal('Success', `${successful} email(s) marked as read${failed > 0 ? `, ${failed} failed` : ''}`, 'success');
    }
    
    return { successful, failed };
  } catch (error) {
    console.error('Bulk mark as read error:', error);
    throw error;
  }
}

export async function bulkMoveToTrash(emailIds) {
  try {
    const promises = emailIds.map(id => moveEmailToTrash(id));
    const results = await Promise.allSettled(promises);
    
    const successful = results.filter(result => result.status === 'fulfilled').length;
    const failed = results.filter(result => result.status === 'rejected').length;
    
    if (successful > 0) {
      swal('Success', `${successful} email(s) moved to trash${failed > 0 ? `, ${failed} failed` : ''}`, 'success');
    }
    
    return { successful, failed };
  } catch (error) {
    console.error('Bulk move to trash error:', error);
    throw error;
  }
}

export async function bulkDelete(emailIds) {
  try {
    const result = await swal({
      title: 'Are you sure?',
      text: `${emailIds.length} email(s) will be permanently deleted and cannot be recovered!`,
      icon: 'warning',
      buttons: ['Cancel', 'Yes, delete them!'],
      dangerMode: true,
    });
    
    if (result) {
      const promises = emailIds.map(id => emailAPI.delete(`/emails/${id}`));
      const results = await Promise.allSettled(promises);
      
      const successful = results.filter(result => result.status === 'fulfilled').length;
      const failed = results.filter(result => result.status === 'rejected').length;
      
      if (successful > 0) {
        swal('Deleted!', `${successful} email(s) permanently deleted${failed > 0 ? `, ${failed} failed` : ''}`, 'success');
      }
      
      return { successful, failed };
    }
    return null; // User cancelled
  } catch (error) {
    console.error('Bulk delete error:', error);
    throw error;
  }
}

// Search emails
export async function searchEmails(userId, query, type = 'inbox', options = {}) {
  try {
    const { page = 1, limit = 20 } = options;
    const queryParams = new URLSearchParams({
      q: query,
      page: page.toString(),
      limit: limit.toString()
    });
    
    const response = await emailAPI.get(`/emails/search/${type}/${userId}?${queryParams}`);
    return response.data;
  } catch (error) {
    console.error('Search emails error:', error);
    throw error;
  }
}

// Get all users for email composition (recipients)
export async function getUsers() {
  try {
    const response = await emailAPI.get('/users');
    return response.data;
  } catch (error) {
    console.error('Get users error:', error);
    throw error;
  }
}

// Helper functions
export function formatEmailDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays === 1) {
    return 'Today';
  } else if (diffDays === 2) {
    return 'Yesterday';
  } else if (diffDays <= 7) {
    return `${diffDays - 1} days ago`;
  } else {
    return date.toLocaleDateString();
  }
}

export function truncateText(text, maxLength = 100) {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

export function getPriorityColor(priority) {
  const colors = {
    LOW: '#28a745',
    NORMAL: '#6c757d',
    HIGH: '#fd7e14',
    URGENT: '#dc3545'
  };
  return colors[priority] || colors.NORMAL;
}

export default {
  sendEmail,
  getInboxEmails,
  getSentEmails,
  getTrashEmails,
  getEmailStats,
  getEmailById,
  markEmailAsRead,
  moveEmailToTrash,
  restoreEmailFromTrash,
  deleteEmailPermanently,
  bulkMarkAsRead,
  bulkMoveToTrash,
  bulkDelete,
  searchEmails,
  getUsers,
  formatEmailDate,
  truncateText,
  getPriorityColor
};
