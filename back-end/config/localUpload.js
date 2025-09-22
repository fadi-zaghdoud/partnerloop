const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Create upload directories if they don't exist
const uploadsDir = path.join(__dirname, '..', 'uploads');
const documentsDir = path.join(uploadsDir, 'documents');
if (!fs.existsSync(documentsDir)) {
  fs.mkdirSync(documentsDir, { recursive: true });
}

// Configure multer for local file storage (as a backup if Cloudinary doesn't work)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, documentsDir);
  },
  filename: (req, file, cb) => {
    // Generate a unique name
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});

// File filter function to allow specific file types
const fileFilter = (req, file, cb) => {
  // Log file information for debugging
  console.log('Local Upload - File Information:');
  console.log('Original name:', file.originalname);
  console.log('Mime type:', file.mimetype);
  
  // Get file extension
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  
  // List of allowed file types
  const allowedExtensions = [
    // Images
    'jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp', 'tiff', 'tif', 
    
    // Documents
    'pdf', 
    
    // Office formats - Word
    'doc', 'docx', 'docm', 'rtf', 'dot', 'dotx', 'dotm', 'odt',
    
    // Office formats - Excel
    'xls', 'xlsx', 'xlsm', 'xlsb', 'csv', 'xlt', 'xltx', 'xltm', 'xlw',
    
    // Office formats - PowerPoint
    'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'ppsm', 'pot', 'potx', 'potm', 'odp',
    
    // Media - Audio
    'mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma', 'opus',
    
    // Media - Video
    'mp4', 'mov', 'avi', 'wmv', 'mkv', 'webm', 'flv', 'mpeg', 'mpg', 'm4v', '3gp'
  ];
  
  // List of allowed mime types
  const allowedMimeTypes = [
    // Images
    'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml', 'image/webp', 'image/bmp', 
    'image/tiff',
    
    // Documents
    'application/pdf', 'application/x-pdf',
    
    // Office - Word
    'application/msword', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-word.document.macroEnabled.12',
    'application/rtf', 'text/rtf', 'application/x-rtf',
    'application/vnd.oasis.opendocument.text',
    
    // Office - Excel
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel.sheet.macroEnabled.12',
    'application/vnd.ms-excel.sheet.binary.macroEnabled.12',
    'text/csv', 'application/csv', 'application/x-csv',
    
    // Office - PowerPoint
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint.presentation.macroEnabled.12',
    'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
    'application/vnd.oasis.opendocument.presentation',
    
    // Media - Audio
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/aac', 
    'audio/webm', 'audio/flac', 'audio/x-ms-wma',
    
    // Media - Video
    'video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-ms-wmv', 
    'video/webm', 'video/x-flv', 'video/mpeg', 'video/3gpp',
    
    // Generic binary - for Office files that might be incorrectly identified
    'application/octet-stream'
  ];
  
  if (allowedExtensions.includes(ext) || allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    console.log(`Rejecting file: ${file.originalname} (type: ${file.mimetype}, ext: ${ext})`);
    cb(new Error(`An unknown file format not allowed: ${ext}`), false);
  }
};

// Export the configured multer middleware
const uploadLocal = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024 // 25MB limit
  }
});

// Utility function to get file URL from local file
const getFileUrl = (req, filename) => {
  const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/documents/${filename}`;
};

module.exports = {
  uploadLocal,
  getFileUrl
};
