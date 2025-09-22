// src/socket.js
import { io } from 'socket.io-client';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';

// Function to connect socket with token
export const connectSocket = (token) => {
  return io(BACKEND_URL, {
    auth: {
      token: token
    },
    transports: ['websocket'] // optionally enforce websocket transport
  });
};
