// Example server.js snippet showing how to integr// Import routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const emailRoutes = require('./routes/emailRoutes'); // <-- New email routes
const calendarRoutes = require('./routes/calendarRoutes'); // <-- Calendar routes
const googleCalendarRoutes = require('./routes/googleCalendarRoutes'); // <-- Google Calendar routeshe email routes
// This is an alternative to the main index.js file in the back-end directory

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const passport = require('passport');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

// Middleware
app.use(limiter);
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Initialize Passport middleware
app.use(passport.initialize());
require('./config/passport'); // Passport configuration

// Database connection
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/partnerloop', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('Database connection error:', error.message);
    process.exit(1);
  }
};
connectDB();

// Import models to ensure they are registered
require('./models');

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/emails', emailRoutes); // <-- Email routes integration
app.use('/api/v1/calendar', calendarRoutes); // <-- Calendar routes integration
app.use('/api/v1/google/calendar', googleCalendarRoutes); // <-- Google Calendar routes integration

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString(),
    services: {
      email: 'Active',
      calendar: 'Active'
    }
  });
});

// Simple root route
app.get('/', (req, res) => {
  res.json({
    message: 'PartnerLoop API Server with Internal Email System',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: '/api/v1/auth',
      users: '/api/v1/users',
      emails: '/api/v1/emails',
      calendar: '/api/v1/calendar',
      googleCalendar: '/api/v1/google/calendar'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    message: 'Route not found',
    availableRoutes: [
      'GET /',
      'GET /health',
      'POST /api/v1/auth/login',
      'POST /api/v1/auth/signup', 
      'GET /api/v1/users',
      'POST /api/v1/emails/send',
      'GET /api/v1/emails/inbox/:userId',
      'GET /api/v1/emails/sent/:userId',
      'PATCH /api/v1/emails/read/:id',
      'PATCH /api/v1/emails/trash/:id'
    ]
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📧 Email system endpoints available at http://localhost:${PORT}/api/v1/emails`);
  console.log(`📅 Calendar system endpoints available at http://localhost:${PORT}/api/v1/calendar`);
  console.log(`🔄 Google Calendar integration available at http://localhost:${PORT}/api/v1/google/calendar`);
  console.log(`🏥 Health check: http://localhost:${PORT}/health`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
