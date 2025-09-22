const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

// Initialize socket.io with the HTTP server
const initializeSocket = (server) => {
  io = socketIo(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST']
    }
  });

  // Middleware to authenticate socket connections
  io.use((socket, next) => {
    if (socket.handshake.auth && socket.handshake.auth.token) {
      jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) return next(new Error('Authentication error'));
        socket.userId = decoded.id;
        next();
      });
    } else {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.userId);

    // Join user's personal room for notifications
    socket.join(`user:${socket.userId}`);

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.userId);
    });
  });

  return io;
};

// Get the io instance
const getIo = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

// Send notification to a specific user
const sendNotification = (userId, notification) => {
  try {
    if (!io) {
      console.error('Socket.io not initialized when trying to send notification');
      return;
    }
    const userRoom = `user:${userId}`;
    io.to(userRoom).emit('notification', notification);
    console.log(`📢 Notification sent to user:${userId}`);
  } catch (error) {
    console.error('Error sending notification:', error);
  }
};

module.exports = {
  initializeSocket,
  getIo,
  sendNotification
};