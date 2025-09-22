const mongoose = require('mongoose');

const documentTypeEnum = ['IMAGE', 'VIDEO', 'EXCEL', 'PDF', 'WORD', 'POWERPOINT', 'AUDIO', 'OTHER'];

const projectDocumentSchema = new mongoose.Schema({
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project reference is required']
  },
  filename: {
    type: String,
    required: [true, 'Filename is required']
  },
  originalName: {
    type: String,
    required: [true, 'Original filename is required']
  },
  documentType: {
    type: String,
    enum: documentTypeEnum,
    required: [true, 'Document type is required']
  },
  mimeType: {
    type: String,
    required: [true, 'MIME type is required']
  },
  size: {
    type: Number,
    required: [true, 'File size is required']
  },
  cloudinaryId: {
    type: String,
    // Not required now as we support local files too
  },
  url: {
    type: String,
    required: [true, 'Document URL is required']
  },
  thumbnailUrl: {
    type: String,
    default: null
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Uploader information is required']
  },
  previews: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  summary: {
    type: String,
    default: null
  },
  description: {
    type: String,
    default: ''
  },
  isLocalFile: {
    type: Boolean,
    default: false
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  tags: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tag'
  }],
  aiCategories: {
    documentType: {
      type: String,
      default: null
    },
    topics: [String],
    entities: [String],
    keywords: [String]
  },
  aiFolder: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Method to determine documentType from mimeType and filename
projectDocumentSchema.statics.determineDocumentType = function(mimeType, filename) {
  console.log(`Determining document type for: ${filename} (${mimeType})`);
  
  // Office MIME types mapping
  const officeMimeTypes = {
    // Word
    'application/msword': 'WORD',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'WORD',
    'application/vnd.ms-word.document.macroEnabled.12': 'WORD',
    'application/rtf': 'WORD',
    'application/x-rtf': 'WORD',
    'text/rtf': 'WORD',
    
    // Excel
    'application/vnd.ms-excel': 'EXCEL',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'EXCEL',
    'application/vnd.ms-excel.sheet.macroEnabled.12': 'EXCEL',
    'application/vnd.ms-excel.sheet.binary.macroEnabled.12': 'EXCEL',
    'text/csv': 'EXCEL',
    'application/csv': 'EXCEL',
    'application/x-csv': 'EXCEL',
    
    // PowerPoint
    'application/vnd.ms-powerpoint': 'POWERPOINT',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'POWERPOINT',
    'application/vnd.ms-powerpoint.presentation.macroEnabled.12': 'POWERPOINT',
    'application/vnd.openxmlformats-officedocument.presentationml.slideshow': 'POWERPOINT',
    
    // PDF
    'application/pdf': 'PDF',
    'application/x-pdf': 'PDF',
  };
  
  // Get file extension (normalized to lowercase)
  const extension = filename.split('.').pop().toLowerCase();
  console.log(`File extension: ${extension}`);
  
  // Comprehensive extension mapping
  const extensionMap = {
    // Images
    'jpg': 'IMAGE', 'jpeg': 'IMAGE', 'png': 'IMAGE', 'gif': 'IMAGE', 'svg': 'IMAGE',
    'bmp': 'IMAGE', 'webp': 'IMAGE', 'tiff': 'IMAGE', 'tif': 'IMAGE', 'ico': 'IMAGE',
    
    // Videos
    'mp4': 'VIDEO', 'mov': 'VIDEO', 'avi': 'VIDEO', 'wmv': 'VIDEO', 'mkv': 'VIDEO',
    'webm': 'VIDEO', 'flv': 'VIDEO', 'mpeg': 'VIDEO', 'mpg': 'VIDEO', 'm4v': 'VIDEO',
    '3gp': 'VIDEO',
    
    // Audio
    'mp3': 'AUDIO', 'wav': 'AUDIO', 'ogg': 'AUDIO', 'm4a': 'AUDIO', 'wma': 'AUDIO',
    'flac': 'AUDIO', 'aac': 'AUDIO', 'opus': 'AUDIO',
    
    // Office - Excel
    'xls': 'EXCEL', 'xlsx': 'EXCEL', 'xlsm': 'EXCEL', 'xlsb': 'EXCEL', 'csv': 'EXCEL',
    'xlt': 'EXCEL', 'xltx': 'EXCEL', 'xltm': 'EXCEL', 'xlw': 'EXCEL',
    
    // Office - Word
    'doc': 'WORD', 'docx': 'WORD', 'docm': 'WORD', 'dot': 'WORD', 'dotx': 'WORD',
    'dotm': 'WORD', 'rtf': 'WORD', 'odt': 'WORD',
    
    // Office - PowerPoint
    'ppt': 'POWERPOINT', 'pptx': 'POWERPOINT', 'pptm': 'POWERPOINT', 'pps': 'POWERPOINT',
    'ppsx': 'POWERPOINT', 'ppsm': 'POWERPOINT', 'pot': 'POWERPOINT', 'potx': 'POWERPOINT',
    'potm': 'POWERPOINT', 'odp': 'POWERPOINT',
    
    // PDF
    'pdf': 'PDF'
  };
  
  // 1. Check by MIME type prefix for media files
  if (mimeType) {
    if (mimeType.startsWith('image/')) {
      return 'IMAGE';
    }
    if (mimeType.startsWith('video/')) {
      return 'VIDEO';
    }
    if (mimeType.startsWith('audio/')) {
      return 'AUDIO';
    }
  }
  
  // 2. Check for known office MIME types
  if (mimeType && officeMimeTypes[mimeType]) {
    console.log(`Identified by office MIME type: ${officeMimeTypes[mimeType]}`);
    return officeMimeTypes[mimeType];
  }
  
  // 3. Check by file extension
  if (extension && extensionMap[extension]) {
    console.log(`Identified by extension: ${extensionMap[extension]}`);
    return extensionMap[extension];
  }

  // 4. Special cases for problematic files - checking extension within filename
  if (filename) {
    const lowerFilename = filename.toLowerCase();
    
    // Check for Excel files
    if (lowerFilename.includes('.xls') || lowerFilename.includes('.xlsx') || 
        lowerFilename.includes('.csv') || lowerFilename.includes('.xlsm')) {
      console.log('Identified as Excel by filename pattern');
      return 'EXCEL';
    }
    
    // Check for Word files
    if (lowerFilename.includes('.doc') || lowerFilename.includes('.docx') || 
        lowerFilename.includes('.rtf') || lowerFilename.includes('.docm')) {
      console.log('Identified as Word by filename pattern');
      return 'WORD';
    }
    
    // Check for PowerPoint files
    if (lowerFilename.includes('.ppt') || lowerFilename.includes('.pptx') || 
        lowerFilename.includes('.pps') || lowerFilename.includes('.pptm')) {
      console.log('Identified as PowerPoint by filename pattern');
      return 'POWERPOINT';
    }
  }
  
  // 5. Last resort, check for application/octet-stream with extension
  if (mimeType === 'application/octet-stream' && extension) {
    if (extensionMap[extension]) {
      console.log(`Identified octet-stream by extension: ${extensionMap[extension]}`);
      return extensionMap[extension];
    }
  }
  
  console.log(`Could not determine document type, defaulting to OTHER`);
  return 'OTHER';
};

// Add document preview record
projectDocumentSchema.methods.addPreview = async function(userId) {
  if (!this.previews.some(preview => preview.user.toString() === userId.toString())) {
    this.previews.push({ user: userId });
  } else {
    // Update the timestamp for an existing preview
    const previewIndex = this.previews.findIndex(
      preview => preview.user.toString() === userId.toString()
    );
    if (previewIndex !== -1) {
      this.previews[previewIndex].timestamp = Date.now();
    }
  }
  return this.save();
};

module.exports = mongoose.model('ProjectDocument', projectDocumentSchema);
