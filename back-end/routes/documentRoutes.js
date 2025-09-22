const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');
const authController = require('../controllers/authController');
const { uploadProjectDocument } = require('../config/cloudinary');
const ProjectDocument = require('../models/Document');
const Project = require('../models/Projects');

// Helper function to get MIME type by filename
function getContentTypeByFileName(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  
  const mimeTypes = {
    // Documents
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ppt': 'application/vnd.ms-powerpoint',
    'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'txt': 'text/plain',
    'rtf': 'application/rtf',
    
    // Images
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'svg': 'image/svg+xml',
    'webp': 'image/webp',
    
    // Audio
    'mp3': 'audio/mpeg',
    'wav': 'audio/wav',
    'ogg': 'audio/ogg',
    
    // Video
    'mp4': 'video/mp4',
    'avi': 'video/x-msvideo',
    'mov': 'video/quicktime',
    'wmv': 'video/x-ms-wmv',
    'webm': 'video/webm',
    
    // Archives
    'zip': 'application/zip',
    'rar': 'application/x-rar-compressed',
    '7z': 'application/x-7z-compressed',
    'tar': 'application/x-tar',
    'gz': 'application/gzip'
  };
  
  return mimeTypes[ext] || 'application/octet-stream'; // Default to binary if unknown
}

// Debug routes - no authentication required
router.get('/debug', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Document routes are working correctly',
    timestamp: new Date().toISOString()
  });
});

// Test route to check project ID path parameter
router.get('/debug/project/:projectId', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Project document route is working',
    projectId: req.params.projectId,
    timestamp: new Date().toISOString()
  });
});

// Test route to check Cloudinary configuration
router.get('/debug/cloudinary', async (req, res) => {
  try {
    const { cloudinary } = require('../config/cloudinary');
    
    // Test the Cloudinary connection
    const result = await cloudinary.api.ping();
    
    res.status(200).json({
      status: 'success',
      message: 'Cloudinary connection successful',
      cloudinaryConfig: {
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'Not set',
        api_key_present: !!process.env.CLOUDINARY_API_KEY,
        api_secret_present: !!process.env.CLOUDINARY_API_SECRET
      },
      result: result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Cloudinary test error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Cloudinary connection failed',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Route to proxy document viewing with proper MIME types
router.get('/view/:projectId/:documentId', authController.protect, async (req, res) => {
  try {
    const { projectId, documentId } = req.params;
    
    // Get the document
    const document = await ProjectDocument.findOne({ 
      _id: documentId,
      project: projectId,
      isDeleted: false
    });
    
    if (!document) {
      return res.status(404).json({ 
        status: 'error', 
        error: 'Document not found' 
      });
    }
    
    // Check permissions
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ 
        status: 'error', 
        error: 'Project not found' 
      });
    }
    
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        (project.clientId && project.clientId.toString() !== req.user._id.toString())) {
      return res.status(403).json({ 
        status: 'error',
        error: 'You do not have permission to view this document' 
      });
    }
    
    // Record this as a document preview
    await document.addPreview(req.user._id);
    
    // Get file extension and set appropriate content type
    const fileExt = path.extname(document.originalName).toLowerCase().replace('.', '');
    
    // Map of file extensions to MIME types
    const mimeTypes = {
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'ppt': 'application/vnd.ms-powerpoint',
      'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    };
    
    // Redirect to the document URL with appropriate headers
    res.redirect(document.url);
    
  } catch (error) {
    console.error('Error viewing document:', error);
    res.status(500).json({ 
      status: 'error',
      error: 'Internal server error',
      details: error.message 
    });
  }
});

// Add a new route specifically for downloading files with the correct filename
router.get('/download/:projectId/:documentId', authController.protect, async (req, res) => {
  try {
    const { projectId, documentId } = req.params;
    
    // Get the document
    const document = await ProjectDocument.findOne({ 
      _id: documentId,
      project: projectId,
      isDeleted: false
    });
    
    if (!document) {
      return res.status(404).json({ 
        status: 'error', 
        error: 'Document not found' 
      });
    }
    
    // Check permissions (same as viewing)
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ 
        status: 'error', 
        error: 'Project not found' 
      });
    }
    
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        (project.clientId && project.clientId.toString() !== req.user._id.toString())) {
      return res.status(403).json({ 
        status: 'error',
        error: 'You do not have permission to download this document' 
      });
    }
    
    // For all file types, improve the download experience
    try {
      // Set download headers for all file types
      const contentType = getContentTypeByFileName(document.originalName);
      
      // Set appropriate headers for downloading
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(document.originalName)}"`);
      if (contentType) {
        res.setHeader('Content-Type', contentType);
      }
      
      // Add CORS headers to allow cross-origin downloads
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      
      // Redirect to the document URL with proper cache headers
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(document.url);
    } catch (downloadError) {
      console.error('Error setting up download:', downloadError);
      res.status(500).json({ 
        status: 'error',
        error: 'Error downloading file',
        details: downloadError.message 
      });
    }
  } catch (error) {
    console.error('Error downloading document:', error);
    res.status(500).json({ 
      status: 'error',
      error: 'Internal server error',
      details: error.message 
    });
  }
});

// Debug route to test file uploads with no auth
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Create a local storage for test uploads
const testStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const testsDir = path.join(__dirname, '..', 'uploads', 'tests');
    if (!fs.existsSync(testsDir)) {
      fs.mkdirSync(testsDir, { recursive: true });
    }
    cb(null, testsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

const testUpload = multer({ 
  storage: testStorage,
  fileFilter: (req, file, cb) => {
    // Log all file information for debugging
    console.log('Debug Upload - File Information:');
    console.log('Original name:', file.originalname);
    console.log('Mime type:', file.mimetype);
    console.log('Extension:', path.extname(file.originalname));
    
    // Accept all files for testing
    cb(null, true);
  }
});

router.post('/debug/upload-test', testUpload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ 
        status: 'error',
        message: 'No file uploaded' 
      });
    }
    
    res.status(200).json({
      status: 'success',
      message: 'File upload test successful',
      file: {
        originalname: req.file.originalname,
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: req.file.path
      }
    });
  } catch (error) {
    console.error('Debug upload test error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Upload test failed',
      error: error.message
    });
  }
});

// All routes below this require authentication
router.use(authController.protect);

// Import local upload middleware
const { uploadLocal } = require('../config/localUpload');

// Upload a document to a project
router.post('/upload', (req, res, next) => {
  console.log('Starting document upload process...');
  
  // Enhanced error handling for Cloudinary upload
  uploadProjectDocument.single('file')(req, res, (err) => {
    if (err) {
      console.error('Cloudinary upload error:', err.message);
      
      // Check if it's a file format error
      if (err.message.includes('file format') || err.message.includes('An unknown file format')) {
        return res.status(400).json({ 
          status: 'error',
          error: 'File format not supported',
          message: 'Please upload only supported file formats (images, PDF, Word, Excel, PowerPoint).',
          details: err.message
        });
      }
      
      // For other errors, try local upload as a fallback
      console.log('Falling back to local storage...');
      return uploadLocal.single('file')(req, res, (localErr) => {
        if (localErr) {
          console.error('Local upload error:', localErr.message);
          return res.status(400).json({ 
            status: 'error',
            error: 'File upload failed',
            message: localErr.message || 'The file format may not be supported or the file is too large',
            details: 'Unable to upload file using either cloud or local storage'
          });
        }
        
        // Continue to controller with local file
        console.log('Successfully uploaded to local storage');
        req.isLocalUpload = true;
        next();
      });
    }
    
    // Successful Cloudinary upload
    if (req.file) {
      console.log('Successfully uploaded to Cloudinary');
      console.log('File details:', {
        originalname: req.file.originalname,
        path: req.file.path,
        mimetype: req.file.mimetype,
        size: req.file.size
      });
    } else {
      console.log('Cloudinary upload successful but no file data returned');
    }
    
    next();
  });
}, documentController.uploadProjectDocument);

// Get all documents for a project
router.get('/project/:projectId', 
  documentController.getProjectDocuments
);

// Get documents by type for a project
router.get('/project/:projectId/type/:documentType',
  documentController.getProjectDocumentsByType
);

// Get a single document
router.get('/project/:projectId/document/:documentId',
  documentController.getProjectDocument
);

// Delete a document (soft delete)
router.delete('/project/:projectId/document/:documentId',
  documentController.deleteProjectDocument
);

// Update document description
router.patch('/project/:projectId/document/:documentId',
  documentController.updateProjectDocument
);

// Generate document summary
router.post('/generate-summary/:documentId',
  documentController.generateDocumentSummary
);

// Get all tags for a project
router.get('/project/:projectId/tags',
  documentController.getProjectTags
);

// Analyze and tag a document
router.post('/analyze/:documentId',
  documentController.analyzeDocument
);

// Get related documents
router.get('/related/:documentId',
  documentController.getRelatedDocuments
);

// Organize project documents using AI
router.post('/project/:projectId/organize-ai',
  documentController.organizeDocumentsWithAI
);

// Error handling middleware for document routes
router.use((err, req, res, next) => {
  console.error('Document route error:', err);
  console.error('Error stack:', err.stack);
  
  let statusCode = 500;
  let errorMessage = 'An error occurred during document processing';
  
  // Handle specific error types
  if (err.message && err.message.includes('file format')) {
    statusCode = 400;
    errorMessage = 'File format not supported. Please upload only images, PDFs, Office documents, or media files.';
  } else if (err.message && err.message.includes('larger than')) {
    statusCode = 400;
    errorMessage = 'File size exceeds the maximum allowed limit (25MB).';
  }
  
  res.status(statusCode).json({
    status: 'error',
    error: errorMessage,
    message: err.message || 'Unknown error',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
