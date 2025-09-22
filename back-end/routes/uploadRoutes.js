const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Message = require('../models/Message');
const Document = require('../models/Document');
const Conversation = require('../models/Conversation');
const { cloudinary, uploadProjectDocument } = require('../config/cloudinary');

const router = express.Router();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '..', 'uploads', 'files');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Local storage configuration for non-Cloudinary files
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Function to determine if file should go to Cloudinary
const shouldUseCloudinary = (file) => {
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  
  // File types that should go to Cloudinary
  const cloudinaryExtensions = [
    // Images
    'jpg', 'jpeg', 'png', 'gif', 'svg', 'webp',
    // Videos
    'mp4', 'mov', 'avi', 'wmv', 'webm', 'flv', 'mpeg', 'mpg', 'm4v',
    // Audio
    'mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma',
    // Documents
    'pdf',
    // Office - Word
    'doc', 'docx',
    // Office - Excel  
    'xls', 'xlsx',
    // Office - PowerPoint
    'ppt', 'pptx',
    // CSV files
    'csv'
  ];
  return cloudinaryExtensions.includes(ext);
};

// Custom multer configuration
const upload = multer({
  storage: multer.memoryStorage(), // Use memory storage to decide later
  limits: {
    fileSize: 25 * 1024 * 1024 // 25MB limit
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    
    // File types that should go to Cloudinary
    const allowedExtensions = [
      // Images
      'jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'jfif',
      // Videos
      'mp4', 'mov', 'avi', 'wmv', 'webm', 'flv', 'mpeg', 'mpg', 'm4v',
      // Audio
      'mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma',
      // Documents
      'pdf',
      // Office - Word
      'doc', 'docx',
      // Office - Excel  
      'xls', 'xlsx',
      // Office - PowerPoint
      'ppt', 'pptx',
      // CSV files
      'csv'
    ];
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      console.log(`Rejecting file: ${file.originalname}, Extension: ${ext}`);
      cb(new Error(`Unsupported file type: ${ext}`), false);
    }
  }
});

router.post('/file', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    const { conversationId, senderId } = req.body;

    if (!file) return res.status(400).json({ status: 'error', message: 'No file uploaded' });
    if (!conversationId || !senderId) return res.status(400).json({ status: 'error', message: 'conversationId and senderId required' });

    let fileUrl;
    let cloudinaryId = null;

    // Determine if file should use Cloudinary
    if (shouldUseCloudinary(file)) {
      console.log(`Uploading ${file.originalname} to Cloudinary...`);
      const uploadResult = await new Promise((resolve, reject) => {
        const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
        const filenameWithoutExt = path.basename(file.originalname, path.extname(file.originalname));
        // Determine resource type
        let resourceType = 'auto';
        const officeExtensions = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'];
        const audioExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma'];
        if (officeExtensions.includes(ext) || ext === 'pdf' || ext === 'csv') {
          resourceType = 'raw';
        } else if (audioExtensions.includes(ext)) {
          resourceType = 'video'; // Cloudinary treats audio as 'video' resource type
        }
        // Create unique filename with extension preserved
        const timestamp = Date.now();
        const randomStr = Math.round(Math.random() * 1e9);
        const uniqueFilename = `${filenameWithoutExt}_${timestamp}_${randomStr}.${ext}`;
        cloudinary.uploader.upload_stream(
          {
            folder: 'chat-files',
            resource_type: resourceType,
            public_id: uniqueFilename,
            use_filename: true,
            unique_filename: false // Set to false to use our exact filename
          },
          (error, result) => {
            if (error) {
              console.error('Cloudinary upload error:', error);
              reject(error);
            } else {
              console.log('Cloudinary upload success:', result.secure_url);
              resolve(result);
            }
          }
        ).end(file.buffer);
      });
      fileUrl = uploadResult.secure_url;
      cloudinaryId = uploadResult.public_id;
    } else {
      console.log(`Uploading ${file.originalname} to local storage...`);
      
      // Save to local storage
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const filename = file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname);
      const filepath = path.join(uploadsDir, filename);
      
      fs.writeFileSync(filepath, file.buffer);
      fileUrl = `${req.protocol}://${req.get('host')}/uploads/files/${filename}`;
    }

    // Create Document entry
    const document = new Document({
      filename: cloudinaryId || path.basename(fileUrl),
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      path: cloudinaryId ? fileUrl : `/uploads/files/${path.basename(fileUrl)}`,
      url: fileUrl,
      cloudinaryId: cloudinaryId,
      uploadedBy: senderId,
      message: null
    });
    await document.save();

    // Create Message referencing Document
    const message = new Message({
      conversation: conversationId,
      sender: senderId,
      type: 'FILE',
      content: `📎 ${file.originalname}`,
      attachments: [document._id]
    });
    await message.save();

    // Link Document to Message
    document.message = message._id;
    await document.save();

    // Update conversation last activity
    await Conversation.findByIdAndUpdate(conversationId, { lastActivity: new Date() });

    // Build attachment info for frontend
    const attachmentsInfo = [{
      url: document.url,
      mimetype: document.mimeType,
      filename: document.originalName
    }];

    const messageResponse = message.toObject();
    messageResponse.attachments = attachmentsInfo;

    console.log(`File uploaded successfully: ${file.originalname} -> ${fileUrl}`);

    res.status(200).json({
      status: 'success',
      message: 'File uploaded and linked to conversation',
      data: {
        message: messageResponse,
        document
      }
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});

module.exports = router;
