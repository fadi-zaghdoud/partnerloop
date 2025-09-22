const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');
const path = require('path');

// Configure Cloudinary
console.log('Configuring Cloudinary with:', {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'cloud_name missing',
  api_key: process.env.CLOUDINARY_API_KEY ? 'API key present' : 'API key missing',
  api_secret: process.env.CLOUDINARY_API_SECRET ? 'API secret present' : 'API secret missing'
});

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Set up storage for project documents
const projectDocumentStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: (req, file) => {
    // Choose resource type based on file type
    let resourceType = 'auto';
    
    // Get file extension and original filename without extension
    const originalExt = path.extname(file.originalname);
    const ext = originalExt.toLowerCase().replace('.', '');
    const filenameWithoutExt = path.basename(file.originalname, originalExt);
    
    // For Office files and PDFs, use appropriate resource types
    const officeExtensions = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'rtf'];
    if (officeExtensions.includes(ext)) {
      resourceType = 'raw';
      console.log(`Using 'raw' resource type for Office document: ${file.originalname}`);
    } else if (ext === 'pdf') {
      // FIX: PDFs must be uploaded as 'raw' to avoid access control blocking
      resourceType = 'raw';
      console.log(`Using 'raw' resource type for PDF: ${file.originalname}`);
    }
    
    console.log(`File upload to Cloudinary - Type: ${file.mimetype}, Resource Type: ${resourceType}, Extension: ${ext}, Filename: ${file.originalname}`);
    
    // Create a unique filename WITH the extension to preserve file type
    const timestamp = Date.now();
    const randomStr = Math.round(Math.random() * 1e9);
    const uniqueFilename = `${filenameWithoutExt}_${timestamp}_${randomStr}${originalExt}`;
    
    // Return configuration with explicit file extension preserved
    return {
      folder: 'project-documents',
      resource_type: resourceType,
      public_id: uniqueFilename,
      format: ext,
      use_filename: true,
      unique_filename: true
    };
  }
});

// Create custom file filter for documents
const fileFilter = (req, file, cb) => {
  // Log file information for debugging
  console.log('Document Upload - File Information:');
  console.log('Original name:', file.originalname);
  console.log('Mime type:', file.mimetype);
  
  // Get file extension
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  
  // List of allowed file extensions
  const allowedExtensions = [
    // Images
    'jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 
    
    // Documents
    'pdf', 
    
    // Office formats - Word
    'doc', 'docx', 'docm', 'rtf', 'dot', 'dotx', 'dotm', 'odt',
    
    // Office formats - Excel
    'xls', 'xlsx', 'xlsm', 'xlsb', 'csv', 'xlt', 'xltx', 'xltm', 'ods',
    
    // Office formats - PowerPoint
    'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'ppsm', 'pot', 'potx', 'potm', 'odp',
    
    // Media - Audio
    'mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma',
    
    // Media - Video
    'mp4', 'mov', 'avi', 'wmv', 'webm', 'flv', 'mpeg', 'mpg', 'm4v'
  ];
  
  // List of allowed mime types
  const allowedMimeTypes = [
    // Images
    'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml', 'image/webp',
    
    // Documents
    'application/pdf', 'application/x-pdf',
    
    // Office - Word
    'application/msword', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-word.document.macroEnabled.12',
    'application/rtf', 'text/rtf',
    'application/vnd.oasis.opendocument.text',
    
    // Office - Excel
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel.sheet.macroEnabled.12',
    'application/vnd.ms-excel.sheet.binary.macroEnabled.12',
    'text/csv', 'application/csv', 'application/x-csv',
    'application/vnd.oasis.opendocument.spreadsheet',
    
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
  
  // Always accept if the extension is allowed (based on filename)
  if (allowedExtensions.includes(ext)) {
    console.log(`Accepting file based on extension: ${ext}`);
    cb(null, true);
    return;
  }
  
  // Accept if the MIME type is allowed
  if (allowedMimeTypes.includes(file.mimetype)) {
    console.log(`Accepting file based on MIME type: ${file.mimetype}`);
    cb(null, true);
    return;
  }
  
  // Additional check for Office documents with octet-stream MIME type
  if (file.mimetype === 'application/octet-stream') {
    const officeExtensions = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'];
    if (officeExtensions.includes(ext)) {
      console.log(`Accepting Office document with octet-stream MIME type: ${file.originalname}`);
      cb(null, true);
      return;
    }
  }
  
  // Reject if none of the checks passed
  console.log(`Rejecting file: ${file.originalname} (type: ${file.mimetype}, ext: ${ext})`);
  cb(new Error(`File format not allowed: ${ext}. Only document, image and media files are permitted.`), false);
};

const uploadProjectDocument = multer({ 
  storage: projectDocumentStorage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024 // 25MB limit
  }
});

// Helper function to generate a signed URL with access rights
const getSecurePublicUrl = (publicId, format, options = {}) => {
  const defaultOptions = {
    resource_type: format === 'pdf' ? 'raw' : 'auto',
    type: 'upload',
    secure: true,
    format: format,
    sign_url: true, // Sign the URL for authenticated access
  };
  
  const mergedOptions = { ...defaultOptions, ...options };
  return cloudinary.url(publicId, mergedOptions);
};

// Function to generate a signed download URL for PDFs that might be blocked
const getSignedPdfUrl = (cloudinaryUrl) => {
  try {
    // Extract the public ID from the URL
    let publicId;
    let resourceType = 'image'; // Default to image resource type
    
    // Check if it's an image or raw URL
    if (cloudinaryUrl.includes('/image/upload/')) {
      const matches = cloudinaryUrl.match(/\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.pdf)?$/);
      if (matches && matches[1]) {
        publicId = matches[1];
      }
    } else if (cloudinaryUrl.includes('/raw/upload/')) {
      const matches = cloudinaryUrl.match(/\/raw\/upload\/(?:v\d+\/)?(.+?)(?:\.pdf)?$/);
      if (matches && matches[1]) {
        publicId = matches[1];
        resourceType = 'raw';
      }
    }
    
    if (!publicId) {
      console.error("Could not extract public ID from URL:", cloudinaryUrl);
      return cloudinaryUrl; // Return original URL if extraction fails
    }
    
    // Generate signed URL with a 1-hour expiration
    const timestamp = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
    
    // Create signature using Cloudinary SDK
    const signature = cloudinary.utils.api_sign_request({
      public_id: publicId,
      timestamp: timestamp,
      resource_type: resourceType
    }, process.env.CLOUDINARY_API_SECRET);
    
    // Build the signed URL manually
    const baseUrl = cloudinaryUrl.split('?')[0]; // Remove any existing query params
    const signedUrl = `${baseUrl}?api_key=${process.env.CLOUDINARY_API_KEY}&timestamp=${timestamp}&signature=${signature}&fl_attachment=true`;
    
    console.log("Generated signed URL for PDF:", signedUrl);
    return signedUrl;
  } catch (error) {
    console.error("Error generating signed PDF URL:", error);
    return cloudinaryUrl; // Return original URL if generation fails
  }
};

// Function to create a direct access URL for PDF files
const createPdfAccessUrl = (cloudinaryUrl, filename) => {
  try {
    // Extract cloud name from URL
    const cloudNameMatch = cloudinaryUrl.match(/res\.cloudinary\.com\/([^/]+)\//);
    const cloudName = cloudNameMatch ? cloudNameMatch[1] : process.env.CLOUDINARY_CLOUD_NAME;
    
    // Create a timestamp and signature
    const timestamp = Math.floor(Date.now() / 1000);
    
    // Extract the path part of the URL (everything after upload/)
    let resourcePath = '';
    let resourceType = 'image';
    
    if (cloudinaryUrl.includes('/image/upload/')) {
      const matches = cloudinaryUrl.match(/\/image\/upload\/(.+?)$/);
      if (matches && matches[1]) {
        resourcePath = matches[1];
      }
    } else if (cloudinaryUrl.includes('/raw/upload/')) {
      const matches = cloudinaryUrl.match(/\/raw\/upload\/(.+?)$/);
      if (matches && matches[1]) {
        resourcePath = matches[1];
        resourceType = 'raw';
      }
    }
    
    if (!resourcePath) {
      // If we can't parse the URL, add direct download parameters
      const baseUrl = cloudinaryUrl.split('?')[0];
      return `${baseUrl}?fl_attachment=true&dl=1${filename ? '&filename=' + encodeURIComponent(filename) : ''}`;
    }
    
    // Build parameters for signing
    const params = {
      timestamp,
      resource_type: resourceType,
      type: 'upload',
      // Add forced download parameters
      fl_attachment: true
    };
    
    // Generate signature
    const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);
    
    // Construct the URL with download parameters
    // Note: Using fl_attachment=true AND dl=1 for maximum download compatibility
    const downloadUrl = `https://res.cloudinary.com/${cloudName}/${resourceType}/upload/${resourcePath}?api_key=${process.env.CLOUDINARY_API_KEY}&timestamp=${timestamp}&signature=${signature}&fl_attachment=true&dl=1`;
    
    if (filename) {
      return `${downloadUrl}&filename=${encodeURIComponent(filename)}`;
    }
    
    return downloadUrl;
  } catch (error) {
    console.error("Error creating PDF access URL:", error);
    // Fallback: Add direct download parameters to the original URL
    const baseUrl = cloudinaryUrl.split('?')[0];
    return `${baseUrl}?fl_attachment=true&dl=1${filename ? '&filename=' + encodeURIComponent(filename) : ''}`;
  }
};

module.exports = {
  cloudinary,
  uploadProjectDocument,
  getSecurePublicUrl,
  getSignedPdfUrl,
  createPdfAccessUrl
};
