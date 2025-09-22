const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const passport = require('passport');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const axios = require('axios');
const { extractText, extractTextFromUrl } = require('./utils/textExtractor');
const { initializeSocket } = require('./services/socket');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Rate limiting - more permissive configuration
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // increased from 100 to 500 requests per windowMs
  skip: (req) => {
    // Skip rate limiting for preflight OPTIONS requests and email routes
    if (req.method === 'OPTIONS') return true;
    // Skip rate limiting for email-related routes to prevent issues
    if (req.url.includes('/api/v1/messages')) return true;
    return false;
  },
  message: {
    status: 'error',
    message: 'Too many requests from this IP, please try again later.'
  }
});

// Middleware
app.use(limiter);

// Enhanced CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      process.env.FRONTEND_URL
    ].filter(Boolean);
    
    // For development, be more permissive
    if (process.env.NODE_ENV !== 'production') {
      if (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
        return callback(null, true);
      }
    }
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('⚠️ CORS allowing origin for development:', origin);
      // In development, allow all origins to prevent issues
      callback(null, true);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'x-requested-with',
    'Access-Control-Allow-Origin',
    'Access-Control-Allow-Headers',
    'Access-Control-Allow-Methods',
    'X-Requested-With',
    'Accept',
    'Origin'
  ],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  optionsSuccessStatus: 200,
  preflightContinue: false
};

app.use(cors(corsOptions));

// Handle preflight OPTIONS requests explicitly
app.options('*', (req, res) => {
  console.log('🔄 OPTIONS request for:', req.url, 'from origin:', req.headers.origin);
  
  const origin = req.headers.origin || 'http://localhost:3000';
  
  // Only set origin if it's from an allowed origin
  const allowedOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001'
  ];
  
  if (allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
    res.header('Access-Control-Allow-Origin', origin);
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-requested-with');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Max-Age', '86400'); // 24 hours
  
  console.log('✅ OPTIONS response sent for:', req.url);
  res.sendStatus(200);
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logger with more details
app.use((req, res, next) => {
  console.log(`🌐 ${req.method} ${req.url} - Origin: ${req.headers.origin || 'none'}`);
  console.log(`📝 Headers:`, {
    'content-type': req.headers['content-type'],
    'authorization': req.headers.authorization ? 'Bearer ***' : 'none',
    'user-agent': req.headers['user-agent']?.substring(0, 50) + '...'
  });
  next();
});

// Initialize Passport middleware
app.use(passport.initialize());

// Create uploads directories
const uploadsDir = path.join(__dirname, 'uploads');
const voiceDir = path.join(uploadsDir, 'voice');
const filesDir = path.join(uploadsDir, 'files');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(voiceDir)) fs.mkdirSync(voiceDir, { recursive: true });
if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir, { recursive: true });

// Configure multer for voice file uploads
const voiceStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, voiceDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'voice-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const voiceUpload = multer({
  storage: voiceStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) cb(null, true);
    else cb(new Error('Only audio files are allowed'), false);
  }
});

// Configure multer for general file uploads
const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, filesDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|mp4|mov|avi|xlsx|xls|ppt|pptx/;
const fileUpload = multer({
  storage: fileStorage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(1);
    const mime = file.mimetype.toLowerCase();
    
    // Special handling for Office document types that might have complex mime types
    const officeMimeTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ];
    
    // If it's an Office document, approve based on mime type
    if (officeMimeTypes.includes(mime)) {
      cb(null, true);
      return;
    }
    
    // For other files, check both extension and mime type against allowed patterns
    if (allowedTypes.test(ext)) {
      cb(null, true);
    } else {
      console.log(`Rejecting file: ${file.originalname}, MIME: ${mime}, Extension: ${ext}`);
      cb(new Error(`Unsupported file type: ${ext}`), false);
    }
  }
});

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'Uploads')));

// Passport Google OAuth strategy setup
require('./config/passport');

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

// Import models
require('./models');
const Message = require('./models/Message');
const Document = require('./models/Document');
const Conversation = require('./models/Conversation');
const Notification = require('./models/Notification');
const User = require('./models/User');

// Import routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const meetingRoutes = require('./routes/meetingRoutes');
const kanbanRoutes = require('./routes/kanbanRoutes');
const emailRoutes = require('./routes/emailRoutes');
const chatRoutes = require('./routes/chatRoutes'); // New chat routes
const notificationRoutes = require('./routes/notificationRoutes'); // Notification routes
const documentRoutes = require('./routes/documentRoutes'); // Project document routes
const downloadRoutes = require('./routes/downloadRoutes'); // Download proxy routes
const pdfAccessRoutes = require('./routes/pdfAccessRoutes'); // PDF access routes for blocked Cloudinary PDFs
const uploadRoutes = require('./routes/uploadRoutes'); // File upload routes
const pdfCreationRoutes = require('./routes/pdfCreationRoutes'); // PDF creation routes

// Import financial management routes
const budgetRoutes = require('./routes/budgetRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const expenseCategoryRoutes = require('./routes/expenseCategoryRoutes');
const budgetAllocationRoutes = require('./routes/budgetAllocationRoutes');
const financialReportRoutes = require('./routes/financialReportRoutes');
const categoryAndTypeRoutes = require('./routes/categoryAndTypeRoutes');
const calendarRoutes = require('./routes/calendarRoutes'); // Calendar routes

// Routes with additional CORS handling for email endpoints
app.use('/api/v1/messages*', (req, res, next) => {
  // Additional CORS headers for email routes
  res.header('Access-Control-Allow-Origin', req.headers.origin || 'http://localhost:3000');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-requested-with');
  res.header('Access-Control-Allow-Credentials', 'true');
  next();
});


app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/meetings', meetingRoutes);
app.use('/api/v1/kanban', kanbanRoutes);
app.use('/api/v1/chat', chatRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/documents', documentRoutes);
app.use('/api/v1/upload', uploadRoutes); // File upload routes
app.use('/api/v1/download', downloadRoutes);
app.use('/api/v1/pdf-access', pdfAccessRoutes); // New PDF access routes
app.use('/api/v1/pdf', pdfCreationRoutes); // PDF creation routes

// Financial Management Routes
app.use('/api/v1/financial', budgetRoutes);
app.use('/api/v1/financial', expenseRoutes);
app.use('/api/v1/financial/categories', expenseCategoryRoutes);
app.use('/api/v1/financial', budgetAllocationRoutes);
app.use('/api/v1/financial', financialReportRoutes);
app.use('/api/v1/financial', categoryAndTypeRoutes);

// Calendar routes
app.use('/api/v1/calendar', calendarRoutes);

// Additional direct test routes for document API
app.get('/api/v1/documents-test', (req, res) => {
  console.log('Document API direct test route accessed');
  res.status(200).json({
    status: 'success',
    message: 'Document API direct access is working'
  });
});

// Direct test route for project documents
app.get('/api/v1/documents-test/project/:projectId', async (req, res) => {
  try {
    console.log('Project documents direct test route accessed');
    const projectId = req.params.projectId;
    
    // Try to find the project
    const Project = require('./models/Projects');
    const project = await Project.findById(projectId);
    
    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found',
        projectId: projectId
      });
    }
    
    res.status(200).json({
      status: 'success',
      message: 'Project found successfully',
      projectId: projectId,
      projectTitle: project.title || 'Untitled',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error in test route:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error in test route',
      error: error.message
    });
  }
});

// Voice upload route (Cloudinary)
const { cloudinary } = require('./config/cloudinary');
const multerMemory = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
app.post('/api/v1/upload/voice', multerMemory.single('voice'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ status: 'error', message: 'No voice file uploaded' });
    }
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const filenameWithoutExt = path.basename(file.originalname, path.extname(file.originalname));
    // Cloudinary treats audio as resource_type 'video'
    const audioExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma'];
    let resourceType = 'auto';
    if (audioExtensions.includes(ext)) {
      resourceType = 'video';
    }
    const timestamp = Date.now();
    const randomStr = Math.round(Math.random() * 1e9);
    const uniqueFilename = `${filenameWithoutExt}_${timestamp}_${randomStr}.${ext}`;
    const uploadResult = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: 'chat-voice',
          resource_type: resourceType,
          public_id: uniqueFilename,
          use_filename: true,
          unique_filename: false
        },
        (error, result) => {
          if (error) {
            console.error('Cloudinary upload error:', error);
            reject(error);
          } else {
            resolve(result);
          }
        }
      ).end(file.buffer);
    });
    const voiceUrl = uploadResult.secure_url;
    res.status(200).json({
      status: 'success',
      data: {
        voiceUrl,
        filename: uploadResult.public_id,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        cloudinaryId: uploadResult.public_id
      }
    });
  } catch (error) {
    console.error('Error uploading voice file:', error);
    res.status(500).json({ status: 'error', message: 'Could not upload voice file' });
  }
});

// File upload route with summarization
app.post('/api/v1/upload/file', fileUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ status: 'error', message: 'No file uploaded' });
    }

    const { conversationId, senderId } = req.body;
    if (!conversationId || !senderId) {
      return res.status(400).json({ status: 'error', message: 'conversationId and senderId are required' });
    }

    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/files/${req.file.filename}`;

    const xlsx = require('xlsx');

    async function extractText(filePath, mimetype) {
      if (mimetype === 'application/pdf') {
        const dataBuffer = fs.readFileSync(filePath);
        const pdfData = await pdfParse(dataBuffer);
        return pdfData.text;
      } else if (
        mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        mimetype === 'application/msword'
      ) {
        const dataBuffer = fs.readFileSync(filePath);
        const result = await mammoth.extractRawText({ buffer: dataBuffer });
        return result.value;
      } else if (
        mimetype === 'application/vnd.ms-excel' ||
        mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ) {
        const workbook = xlsx.readFile(filePath);
        let text = '';
        workbook.SheetNames.forEach(sheet => {
          const worksheet = workbook.Sheets[sheet];
          const sheetData = xlsx.utils.sheet_to_csv(worksheet);
          text += `Sheet: ${sheet}\n${sheetData}\n\n`;
        });
        return text;
      } else {
        return '';
      }
    }

    const document = new Document({
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      path: `/uploads/files/${req.file.filename}`,
      url: fileUrl,
      uploadedBy: senderId,
      message: null,
    });
    await document.save();

    const message = new Message({
      conversation: conversationId,
      sender: senderId,
      type: 'FILE',
      content: req.file.originalname,
      attachments: [document._id],
    });
    await message.save();

    document.message = message._id;
    await document.save();

    // Update conversation's last activity
    const conversation = await Conversation.findById(conversationId);
    if (conversation) {
      conversation.lastActivity = new Date();
      await conversation.save();
      
      // Create notifications for all other active participants
      const otherParticipants = conversation.participants.filter(
        p => p.isActive && !p.user.equals(senderId)
      );

      // Get sender's name for notification
      const sender = await User.findById(senderId);
      if (sender) {
        const senderName = `${sender.firstName} ${sender.lastName}`;
        
        // Create a notification for each recipient
        const notificationPromises = otherParticipants.map(participant => {
          return Notification.createAndSend({
            title: 'New File Shared',
            message: `${senderName} shared a file: ${req.file.originalname}`,
            type: 'MESSAGE_RECEIVED',
            recipient: participant.user,
            sender: senderId,
            relatedEntityId: message._id,
            relatedEntityType: 'Message',
            actionUrl: `/chat/${conversationId}`,
            priority: 'MEDIUM'
          });
        });
        
        // Execute all notification creation promises
        await Promise.all(notificationPromises);
      }
    }

    const filePath = path.join(__dirname, 'Uploads', 'files', req.file.filename);
    const extractedText = await extractText(filePath, req.file.mimetype);

    let summary = 'No extractable text for summarization';

    if (extractedText && extractedText.trim().length > 0) {
      const geminiRequestBody = {
        contents: [
          {
            parts: [
              {
                text: `Please summarize the following text:\n\n${extractedText}`
              }
            ]
          }
        ]
      };

      try {
        const geminiResponse = await axios.post(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
          geminiRequestBody,
          {
            headers: {
              'Content-Type': 'application/json',
              'X-goog-api-key': process.env.GEMINI_API_KEY,
            }
          }
        );

        summary = geminiResponse.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary generated';
        message.summary = summary;
        await message.save();
      } catch (geminiError) {
        console.error('Gemini API error:', geminiError.response?.data || geminiError.message);
        summary = 'Failed to generate summary';
      }
    }

    const messageResponse = message.toObject();
    messageResponse.attachments = [{
      url: document.url,
      mimetype: document.mimeType,
      filename: document.originalName,
    }];

    res.status(200).json({
      status: 'success',
      message: 'File uploaded, linked, and summarized',
      data: { message: messageResponse, document, summary },
    });

  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ status: 'error', message: 'Could not upload file' });
  }
});

// Summarize text endpoint

app.use('/api/v1/messages', emailRoutes);

// Simple route
app.get('/', (req, res) => {
  res.json({
    message: 'PartnerLoop API Server',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Test endpoint for CORS debugging
app.get('/api/v1/test-cors', (req, res) => {
  console.log('🔍 CORS Test - Origin:', req.headers.origin);
  res.json({
    message: 'CORS test successful',
    origin: req.headers.origin,
    timestamp: new Date().toISOString()
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString()
  });
});

app.post('/api/v1/conversations/:conversationId/summarize', async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { text } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ status: 'error', message: 'Text is required for summarization' });
    }

    const geminiRequestBody = {
      contents: [
        {
          parts: [
            {
              text: `Please summarize the following text:\n\n${text}`
            }
          ]
        }
      ]
    };

    const geminiResponse = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      geminiRequestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': process.env.GEMINI_API_KEY,
        }
      }
    );

    const summary = geminiResponse.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary generated';

    return res.status(200).json({
      status: 'success',
      conversationId,
      summary,
    });
  } catch (error) {
    console.error('Summarize API error:', error.response?.data || error.message);
    res.status(500).json({ status: 'error', message: 'Failed to generate summary' });
  }
});

// Document summarization endpoint for Cloudinary files
app.post('/api/v1/conversations/:conversationId/summarize-document', async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { messageId, documentUrl, contentType } = req.body;

    if (!messageId || !documentUrl || !contentType) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'messageId, documentUrl, and contentType are required' 
      });
    }

    // Find the message to update with summary
    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ status: 'error', message: 'Message not found' });
    }

    // Check if summary already exists
    if (message.summary) {
      return res.json({
        status: 'success',
        summary: message.summary,
      });
    }

    let extractedText = '';
    
    try {
      // Determine MIME type based on content type
      let mimeType = 'application/octet-stream';
      if (contentType === 'pdf') {
        mimeType = 'application/pdf';
      } else if (contentType === 'word') {
        mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      } else if (contentType === 'excel') {
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      } else if (contentType === 'csv') {
        mimeType = 'text/csv';
      }
      
      // Extract text directly from Cloudinary URL
      extractedText = await extractTextFromUrl(documentUrl, mimeType);
      
    } catch (downloadError) {
      console.error('Error downloading/processing document:', downloadError);
      return res.status(500).json({ 
        status: 'error', 
        message: 'Failed to download or process document' 
      });
    }

    let summary = 'No extractable text for summarization';

    if (extractedText && extractedText.trim().length > 0) {
      const geminiRequestBody = {
        contents: [
          {
            parts: [
              {
                text: `Please summarize the following ${contentType} document:\n\n${extractedText}`
              }
            ]
          }
        ]
      };

      try {
        const geminiResponse = await axios.post(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
          geminiRequestBody,
          {
            headers: {
              'Content-Type': 'application/json',
              'X-goog-api-key': process.env.GEMINI_API_KEY,
            }
          }
        );

        summary = geminiResponse.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary generated';
        
        // Save summary to message
        message.summary = summary;
        await message.save();
        
      } catch (geminiError) {
        console.error('Gemini API error:', geminiError.response?.data || geminiError.message);
        summary = 'Failed to generate summary';
      }
    }

    res.json({
      status: 'success',
      summary,
    });

  } catch (error) {
    console.error('Document summarize API error:', error.response?.data || error.message);
    res.status(500).json({ status: 'error', message: 'Failed to generate document summary' });
  }
});

// New endpoint to summarize chat messages
app.post('/api/v1/conversations/:conversationId/summarize-chat', async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { userId, numMessages } = req.body;

    // Validate inputs
    if (!userId) {
      return res.status(400).json({ status: 'error', message: 'userId is required' });
    }
    if (!numMessages || !Number.isInteger(Number(numMessages)) || numMessages < 1 || numMessages > 50) {
      return res.status(400).json({ status: 'error', message: 'numMessages must be an integer between 1 and 50' });
    }

    // Fetch the specified number of messages from other users
    const messages = await Message.find({
      conversation: conversationId,
      sender: { $ne: userId }, // Exclude current user's messages
      isDeleted: false
    })
      .sort({ createdAt: -1 }) // Sort by newest first
      .limit(Number(numMessages)) // Limit to user-specified number
      .populate('sender', 'firstName lastName')
      .lean();

    if (!messages || messages.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No messages from other users to summarize' });
    }

    // Format messages for Gemini API
    const chatText = messages
      .map(msg => `${msg.sender ? `${msg.sender.firstName} ${msg.sender.lastName}` : 'Unknown'}: ${msg.content}`)
      .join('\n');

    // Prepare Gemini API request
    const geminiRequestBody = {
      contents: [
        {
          parts: [
            {
              text: `Summarize the following conversation in 3-5 sentences:\n\n${chatText}`
            }
          ]
        }
      ]
    };

    // Call Gemini API
    const geminiResponse = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      geminiRequestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': process.env.GEMINI_API_KEY,
        }
      }
    );

    const summary = geminiResponse.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary generated';

    // Save the summary as a system message
    const summaryMessage = new Message({
      conversation: conversationId,
      sender: userId,
// System message
      type: 'SUMMARY',
      content: summary,
      summary: summary
    });

    await summaryMessage.save();

    // Update conversation's last activity
    await Conversation.findByIdAndUpdate(conversationId, { lastActivity: new Date() });

    // Emit the summary message to all clients in the room
    io.to(conversationId).emit('receiveMessage', {
      ...summaryMessage.toObject(),
      sender: null,
      type: 'SUMMARY'
    });

    // Respond to the client
    res.status(200).json({
      status: 'success',
      conversationId,
      summary,
      message: summaryMessage
    });
  } catch (error) {
    console.error('Summarize chat error:', error.response?.data || error.message);
    res.status(500).json({ status: 'error', message: 'Failed to generate chat summary' });
  }
});

// Simple route
app.get('/', (req, res) => {
  res.json({
    message: 'PartnerLoop API Server',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Test project creation endpoint (for debugging)
app.post('/api/v1/test-project', async (req, res) => {
  try {
    console.log('Test project creation with data:', req.body);
    const Project = require('./models/Projects');
    const projectData = {
      title: req.body.title || 'Test Project',
      description: req.body.description || 'Test Description',
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      client: req.body.client || 'Test Client',
      members: [],
      createdBy: req.body.createdBy || '507f1f77bcf86cd799439011' // Test ObjectId
    };
    
    const project = new Project(projectData);
    const savedProject = await project.save();
    res.status(201).json(savedProject);
  } catch (error) {
    console.error('Test project creation error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Test authentication endpoint
app.get('/api/v1/test-auth', (req, res) => {
  console.log('Headers:', req.headers);
  console.log('Authorization header:', req.headers.authorization);
  res.json({
    message: 'Auth test endpoint',
    headers: req.headers,
    hasAuth: !!req.headers.authorization
  });
});

// Test project endpoint (no auth required)
app.post('/api/v1/test-project-simple', (req, res) => {
  console.log('=== SIMPLE PROJECT TEST ===');
  console.log('Request body:', req.body);
  res.json({
    message: 'Simple project test successful',
    receivedData: req.body
  });
});

// Test project creation without auth (for debugging)
app.post('/api/v1/test-project-create', async (req, res) => {
  try {
    console.log('=== TEST PROJECT CREATION ===');
    console.log('Request body:', req.body);
    
    const Project = require('./models/Projects');
    const projectData = {
      title: req.body.title || 'Test Project',
      description: req.body.description || 'Test Description',
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(req.body.endDate || Date.now() + 7 * 24 * 60 * 60 * 1000),
      client: req.body.client || 'Test Client',
      members: [],
      createdBy: '507f1f77bcf86cd799439011' // Test ObjectId
    };
    
    console.log('Test project data:', projectData);
    
    const project = new Project(projectData);
    const savedProject = await project.save();
    
    console.log('Test project created:', savedProject._id);
    res.status(201).json(savedProject);
  } catch (error) {
    console.error('Test project creation error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('=== SERVER ERROR ===');
  console.error('Error:', err);
  console.error('Stack:', err.stack);
  res.status(500).json({
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Create HTTP server from Express app
const server = http.createServer(app);

// Initialize Socket.IO server using the socket service
const io = initializeSocket(server);

// Middleware to attach io instance to requests
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Add application-specific socket event handlers
io.on('connection', (socket) => {
  // Join conversation room (existing functionality)
  socket.on('joinRoom', (roomId) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId}`);
  });

  // Join calendar room
  socket.on('join:calendar', (calendarId) => {
    const roomName = `calendar:${calendarId}`;
    socket.join(roomName);
    console.log(`Socket ${socket.id} joined calendar room ${roomName}`);
    
    // Notify other users in the calendar room
    socket.to(roomName).emit('user:joined:calendar', {
      userId: socket.userId,
      calendarId: calendarId
    });
  });

  // Leave calendar room
  socket.on('leave:calendar', (calendarId) => {
    const roomName = `calendar:${calendarId}`;
    socket.leave(roomName);
    console.log(`Socket ${socket.id} left calendar room ${roomName}`);
  });

  // Join project room (for Gantt/Kanban sync)
  socket.on('join:project', (projectId) => {
    const roomName = `project:${projectId}`;
    socket.join(roomName);
    console.log(`Socket ${socket.id} joined project room ${roomName}`);
    
    // Notify other users in the project room
    socket.to(roomName).emit('user:joined', {
      userId: socket.userId,
      projectId: projectId
    });
  });

  // Leave project room
  socket.on('leave:project', (projectId) => {
    const roomName = `project:${projectId}`;
    socket.leave(roomName);
    console.log(`Socket ${socket.id} left project room ${roomName}`);
    
    // Notify other users in the project room
    socket.to(roomName).emit('user:left', {
      userId: socket.userId,
      projectId: projectId
    });
  });

  // Send message (existing functionality)
  socket.on('sendMessage', async (messageData) => {
    try {
      const { roomId, content } = messageData;
      if (!roomId || !content) return socket.emit('errorMessage', 'Invalid data');

      const message = new Message({
        conversation: roomId,
        sender: socket.userId,
        content,
      });

      await message.save();
      await Conversation.findByIdAndUpdate(roomId, { lastActivity: new Date() });

      io.to(roomId).emit('receiveMessage', message);
    } catch (error) {
      console.error('Send message error:', error);
      socket.emit('errorMessage', 'Failed to send message');
    }
  });

  // Handle real-time task updates for Gantt/Kanban sync
  socket.on('task:update', (data) => {
    const { projectId, taskId, updates } = data;
    if (projectId) {
      // Broadcast to all users in the project room except sender
      socket.to(`project:${projectId}`).emit('task:updated', {
        taskId,
        updates,
        updatedBy: socket.userId
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
