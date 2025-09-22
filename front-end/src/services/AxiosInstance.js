import axios from 'axios';
import { store } from '../store/store';

const axiosInstance = axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1',
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
    }
});

// Request interceptor to add auth token
axiosInstance.interceptors.request.use(
    (config) => {
        const state = store.getState();
        const token = state.auth.auth.token;
        
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        
        return config;
    },
    (error) => {
        return Promise.reject(new Error(error.message || 'Request failed'));
    }
);

// Response interceptor to handle auth errors
axiosInstance.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        console.error('Axios error:', error.response); // Debug log
        
        if (error.response?.status === 401) {
            // Token expired or invalid
            localStorage.removeItem('userDetails');
            window.location.href = '/login';
        }
        
        // Create a more detailed error message
        let errorMessage = 'Request failed';
        
        if (error.response?.data?.message) {
            errorMessage = error.response.data.message;
        } else if (error.response?.data?.errors) {
            errorMessage = error.response.data.errors.join(', ');
        } else if (error.message) {
            errorMessage = error.message;
        }
        
        return Promise.reject(new Error(errorMessage));
    }
);

export default axiosInstance;
