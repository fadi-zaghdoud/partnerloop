const ProjectDocument = require('../models/ProjectDocument');
const Project = require('../models/Projects');
const Tag = require('../models/Tag');
const { cloudinary } = require('../config/cloudinary');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const xlsx = require('xlsx');
const documentTaggingService = require('../services/documentTaggingService');
const documentOrganizationService = require('../services/documentOrganizationService');

// Helper function to extract text from documents
const extractTextFromDocument = async (fileUrl, mimeType, filename = '') => {
  try {
    console.log(`Attempting to extract text from ${filename} (${mimeType})`);
    
    // First, try to download the file to a temporary location
    const tempDir = path.join(__dirname, '../temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    const tempFilePath = path.join(tempDir, `temp_${Date.now()}_${path.basename(filename)}`);
    
    const response = await axios({
      method: 'get',
      url: fileUrl,
      responseType: 'arraybuffer'
    });
    
    fs.writeFileSync(tempFilePath, response.data);
    console.log(`Downloaded file to ${tempFilePath}`);
    
    // Extract text based on file type
    let extractedText = '';
    const extension = filename.split('.').pop().toLowerCase();
    
    if (mimeType.includes('pdf') || extension === 'pdf') {
      // PDF extraction
      const dataBuffer = fs.readFileSync(tempFilePath);
      const pdfData = await pdfParse(dataBuffer);
      extractedText = pdfData.text;
      console.log(`Extracted ${extractedText.length} characters from PDF`);
    } 
    else if (mimeType.includes('word') || ['doc', 'docx'].includes(extension)) {
      // Word extraction
      const dataBuffer = fs.readFileSync(tempFilePath);
      const result = await mammoth.extractRawText({ buffer: dataBuffer });
      extractedText = result.value;
      console.log(`Extracted ${extractedText.length} characters from Word document`);
    }
    else if (mimeType.includes('excel') || ['xls', 'xlsx', 'csv'].includes(extension)) {
      // Excel extraction
      const workbook = xlsx.readFile(tempFilePath);
      let text = '';
      workbook.SheetNames.forEach(sheet => {
        const worksheet = workbook.Sheets[sheet];
        const sheetData = xlsx.utils.sheet_to_csv(worksheet);
        text += `Sheet: ${sheet}\n${sheetData}\n\n`;
      });
      extractedText = text;
      console.log(`Extracted ${extractedText.length} characters from Excel`);
    }
    else if (extension === 'csv') {
      // CSV extraction
      extractedText = fs.readFileSync(tempFilePath, 'utf8');
      console.log(`Extracted ${extractedText.length} characters from CSV`);
    }
    else if (mimeType.includes('presentation') || ['ppt', 'pptx'].includes(extension)) {
      // For PowerPoint, we have limited extraction capabilities
      extractedText = `This is a PowerPoint presentation named "${filename}". Please analyze the presentation structure and slides.`;
      console.log(`Limited text extraction for PowerPoint`);
    }
    
    // Clean up the temp file
    fs.unlinkSync(tempFilePath);
    
    if (!extractedText || extractedText.length < 10) {
      console.log(`Failed to extract meaningful text from ${filename}`);
      return null;
    }
    
    return extractedText;
  } catch (error) {
    console.error(`Error extracting text from document:`, error);
    return null;
  }
};

// Helper function to get document summary with key points using Gemini API
const generateDocumentSummary = async (fileUrl, mimeType, filename = '', providedExtractedText = null) => {
  try {
    // Define document types we can summarize
    const summarizableTypes = [
      // PDFs
      'application/pdf',
      // Text documents
      'text/plain', 'text/markdown', 'text/html',
      // Word documents
      'application/msword', 
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      // Excel files
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv',
      // PowerPoint
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ];
    
    // Check file extension for additional context
    const extension = filename.split('.').pop().toLowerCase();
    const officeExtensions = ['doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'pdf'];
    
    // Skip summary for non-summarizable documents
    if (!summarizableTypes.includes(mimeType) && !officeExtensions.includes(extension)) {
      console.log(`Skipping summary for unsupported type: ${mimeType} (${filename})`);
      return null;
    }
    
    // Determine document type for more specific prompt
    let documentTypeDescription = "document";
    if (mimeType.includes('pdf') || extension === 'pdf') {
      documentTypeDescription = "PDF document";
    } else if (mimeType.includes('excel') || ['xls', 'xlsx', 'csv'].includes(extension)) {
      documentTypeDescription = "Excel spreadsheet";
    } else if (mimeType.includes('word') || ['doc', 'docx'].includes(extension)) {
      documentTypeDescription = "Word document";
    } else if (mimeType.includes('presentation') || ['ppt', 'pptx'].includes(extension)) {
      documentTypeDescription = "PowerPoint presentation";
    }
    
    // Use provided text or extract if needed
    let extractedText = providedExtractedText;
    if (!extractedText) {
      extractedText = await extractTextFromDocument(fileUrl, mimeType, filename);
    }
    
    if (!extractedText) {
      console.log(`Could not extract text from ${filename} for summarization`);
      return "Could not extract text from this document for summarization.";
    }
    
    // Limit text length for API request
    const maxChars = 10000; // Gemini has token limits
    const truncatedText = extractedText.length > maxChars 
      ? extractedText.substring(0, maxChars) + "... (content truncated due to length)"
      : extractedText;
    
    // Create a structured prompt with the actual document content
    const prompt = `
    Analyze this ${documentTypeDescription} content and provide:
    
    1. A concise summary (3-5 sentences) of the main content
    2. 3-5 key points or insights from the document
    3. Any important data, figures, or statistics mentioned
    
    Format your response with clear headings and bullet points for the key points.
    Respond in a professional tone.
    
    Document content:
    ${truncatedText}`;
    
    console.log(`Requesting summary for ${documentTypeDescription}: ${filename}`);
    console.log(`Text length for summarization: ${truncatedText.length} characters`);
    
    // Use the same model and format that works in fileController.js
    console.log(`Using Gemini API key: ${process.env.GEMINI_API_KEY.substring(0, 5)}...`);
    const geminiRequestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt
            }
          ]
        }
      ]
    };
    
    const response = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
      geminiRequestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': process.env.GEMINI_API_KEY,
        }
      }
    );
    
    if (response.data && response.data.candidates && response.data.candidates[0] && 
        response.data.candidates[0].content && response.data.candidates[0].content.parts) {
      const summary = response.data.candidates[0].content.parts[0].text;
      console.log(`Generated summary for ${filename}`);
      return summary;
    }
    
    console.log(`Failed to generate summary for ${filename} - No valid response`);
    return `## Document Analysis\n\nUnable to generate a complete analysis for this document.\n\n## Key Points\n* This appears to be a ${documentTypeDescription}\n* Try viewing the document directly for better understanding`;
  } catch (error) {
    console.error('Error generating document summary:', error);
    
    // Log more details if available
    if (error.response) {
      console.error(`Gemini API Error Details - Status: ${error.response.status}, Message: ${JSON.stringify(error.response.data)}`);
    }
    
    return `## Document Analysis Error\n\nCould not generate summary due to technical issues.\n\n## Suggestion\n* Please try again later or view the document directly\n* Error details: ${error.message.substring(0, 200)}`;
  }
};

// Upload a document to a project
exports.uploadProjectDocument = async (req, res) => {
  try {
    // Log the incoming request for debugging
    console.log('Document upload request:');
    console.log('- Body:', req.body);
    console.log('- File:', req.file ? {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
      public_id: req.file.public_id,
      format: req.file.format
    } : 'No file');
    
    if (!req.file) {
      return res.status(400).json({ 
        status: 'error',
        error: 'No file uploaded' 
      });
    }
    
    // Add a fallback for file path if it's not provided by Cloudinary
    if (!req.file.path && req.file.secure_url) {
      req.file.path = req.file.secure_url;
    }
    
    // Check if project exists and user has permission
    const projectId = req.body.projectId;
    if (!projectId) {
      return res.status(400).json({ 
        status: 'error',
        error: 'Project ID is required' 
      });
    }
    
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ 
        status: 'error',
        error: 'Project not found' 
      });
    }
    
    // Check if user has permission to upload documents
    // Admins can always upload
    // For non-admins, check if they are the project creator or a member
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString())) {
      return res.status(403).json({ error: 'You do not have permission to upload documents to this project' });
    }
    
    // Get file details
    const file = req.file;
    let fileUrl, fileId;
    
    // Handle different storage types (Cloudinary vs Local)
    if (req.isLocalUpload) {
      // Local file upload
      fileUrl = `${req.protocol}://${req.get('host')}/uploads/files/${file.filename}`;
      fileId = file.filename;
      console.log('Local file upload:', fileUrl);
    } else {
      // Cloudinary upload - enhanced logging for debugging
      console.log('Cloudinary upload - full file object:', {
        path: file.path,
        filename: file.filename,
        public_id: file.public_id,
        secure_url: file.secure_url,
        format: file.format
      });
      
      // Ensure the file URL includes the right extension for download
      const originalExt = path.extname(file.originalname);
      
      // Use secure_url if available, otherwise fallback to path
      fileUrl = file.secure_url || file.path;
      
      // If this is an Office document, make sure the URL has the right extension
      const officeExtensions = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'rtf'];
      const ext = originalExt.toLowerCase().replace('.', '');
      if (officeExtensions.includes(ext) && !fileUrl.includes(originalExt)) {
        // Ensure the URL has the correct extension for Office documents
        fileUrl = fileUrl.includes('?') 
          ? `${fileUrl.split('?')[0]}${originalExt}?${fileUrl.split('?')[1]}` 
          : `${fileUrl}${originalExt}`;
      }
      
      fileId = file.filename || file.public_id;
      console.log('Cloudinary file upload URL:', fileUrl);
    }
    
    // Determine document type
    const documentType = ProjectDocument.determineDocumentType(file.mimetype, file.originalname);
    
    // Try to generate a document summary with key points
    let summary = null;
    let extractedText = null;
    
    if (process.env.GEMINI_API_KEY) {
      // First extract text - we'll use this for both summary and tagging
      extractedText = await extractTextFromDocument(fileUrl, file.mimetype, file.originalname);
      
      // Generate summary
      summary = await generateDocumentSummary(fileUrl, file.mimetype, file.originalname, extractedText);
    }
    
    // Create document record
    const document = new ProjectDocument({
      project: projectId,
      filename: fileId,
      originalName: file.originalname,
      documentType: documentType,
      mimeType: file.mimetype,
      size: file.size,
      cloudinaryId: req.isLocalUpload ? null : fileId,
      url: fileUrl,
      thumbnailUrl: documentType === 'IMAGE' ? fileUrl : null,
      uploadedBy: req.user._id,
      summary: summary,
      description: req.body.description || '',
      isLocalFile: req.isLocalUpload || false
    });
    
    // Save the document first to get an ID
    await document.save();
    
    // Now that we have a document ID, we can analyze and tag the document
    if (extractedText && process.env.GEMINI_API_KEY) {
      try {
        console.log(`Analyzing document content for tagging: ${file.originalname}`);
        const tagResults = await documentTaggingService.analyzeDocument(document._id, extractedText);
        console.log(`Document tagging complete:`, tagResults);
      } catch (taggingError) {
        console.error('Error during document tagging:', taggingError);
        // We continue even if tagging fails
      }
    }
    
    // Populate uploader information for frontend
    await document.populate('uploadedBy', 'firstName lastName avatar');
    // Populate tags information
    await document.populate('tags');
    
    res.status(201).json({
      status: 'success',
      message: 'Document uploaded successfully',
      data: {
        document
      }
    });
  } catch (error) {
    console.error('Error uploading project document:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      file: req.file ? {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size
      } : 'No file info available'
    });
    
    let errorMessage = 'Failed to upload document';
    let statusCode = 500;
    
    // Check for specific error types
    if (error.name === 'ValidationError') {
      errorMessage = 'Invalid document data provided';
      statusCode = 400;
    } else if (error.name === 'CastError') {
      errorMessage = 'Invalid project ID format';
      statusCode = 400;
    } else if (error.message.includes('file format') || error.message.includes('format not allowed')) {
      errorMessage = 'File format not supported';
      statusCode = 400;
    }
    
    res.status(statusCode).json({ 
      status: 'error',
      error: errorMessage,
      details: error.message,
      timestamp: new Date().toISOString()
    });
  }
};

// Get all documents for a project
exports.getProjectDocuments = async (req, res) => {
  try {
    const projectId = req.params.projectId;
    console.log(`Getting documents for project ID: ${projectId}`);
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      console.log(`Project not found with ID: ${projectId}`);
      return res.status(404).json({ 
        status: 'error',
        error: 'Project not found' 
      });
    }
    
    console.log(`Project found: ${project.title || 'Untitled'}, checking permissions...`);
    
    // Check if user has permission to view project
    // Admin can view all projects
    // For non-admins, check if they are a member, creator, or client
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        (project.clientId && project.clientId.toString() !== req.user._id.toString())) {
      console.log(`Permission denied for user: ${req.user._id}`);
      return res.status(403).json({ 
        status: 'error',
        error: 'You do not have permission to view documents in this project' 
      });
    }
    
    console.log('Permission granted, fetching documents...');
    
    // Get all non-deleted documents for the project
    const documents = await ProjectDocument.find({ 
      project: projectId,
      isDeleted: false
    })
    .populate('uploadedBy', 'firstName lastName avatar userType')
    .populate('tags', 'name category frequency');
    
    console.log(`Found ${documents.length} documents for project ${projectId}`);
    
    res.status(200).json({
      status: 'success',
      results: documents.length,
      data: {
        documents
      }
    });
  } catch (error) {
    console.error('Error getting project documents:', error);
    res.status(500).json({ 
      status: 'error',
      error: 'Internal server error',
      details: error.message 
    });
  }
};

// Get documents by type for a project
exports.getProjectDocumentsByType = async (req, res) => {
  try {
    const { projectId, documentType } = req.params;
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Check if user has permission to view project
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        project.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You do not have permission to view documents in this project' });
    }
    
    // Validate document type
    const validTypes = ['IMAGE', 'VIDEO', 'EXCEL', 'PDF', 'WORD', 'POWERPOINT', 'AUDIO', 'OTHER'];
    if (!validTypes.includes(documentType.toUpperCase())) {
      return res.status(400).json({ error: 'Invalid document type' });
    }
    
    // Get all non-deleted documents of the specified type
    const documents = await ProjectDocument.find({ 
      project: projectId,
      documentType: documentType.toUpperCase(),
      isDeleted: false
    })
    .populate('uploadedBy', 'firstName lastName avatar userType')
    .populate('tags', 'name category frequency');
    
    res.status(200).json({
      status: 'success',
      results: documents.length,
      data: {
        documents
      }
    });
  } catch (error) {
    console.error('Error getting project documents by type:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get a single document
exports.getProjectDocument = async (req, res) => {
  try {
    const { projectId, documentId } = req.params;
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Get the document
    const document = await ProjectDocument.findOne({ 
      _id: documentId,
      project: projectId,
      isDeleted: false
    }).populate('uploadedBy', 'firstName lastName avatar userType')
      .populate('tags', 'name category frequency')
      .populate('previews.user', 'firstName lastName avatar userType');
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    // Check if user has permission to view project
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        project.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You do not have permission to view documents in this project' });
    }
    
    // Record this preview
    await document.addPreview(req.user._id);
    
    res.status(200).json({
      status: 'success',
      data: {
        document
      }
    });
  } catch (error) {
    console.error('Error getting project document:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Delete a document (soft delete)
exports.deleteProjectDocument = async (req, res) => {
  try {
    const { projectId, documentId } = req.params;
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Get the document
    const document = await ProjectDocument.findOne({ 
      _id: documentId,
      project: projectId,
      isDeleted: false
    });
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    // Check permissions
    if (req.user.userType === 'ADMIN') {
      // Admin can delete any document
    } else if (document.uploadedBy.toString() === req.user._id.toString()) {
      // User can delete their own document
    } else if (project.createdBy.toString() === req.user._id.toString()) {
      // Project creator can delete any document
    } else {
      return res.status(403).json({ 
        error: 'You do not have permission to delete this document' 
      });
    }
    
    // Perform soft delete
    document.isDeleted = true;
    await document.save();
    
    res.status(200).json({
      status: 'success',
      message: 'Document deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting project document:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Update document description
exports.updateProjectDocument = async (req, res) => {
  try {
    const { projectId, documentId } = req.params;
    const { description } = req.body;
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Get the document
    const document = await ProjectDocument.findOne({ 
      _id: documentId,
      project: projectId,
      isDeleted: false
    });
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    // Check permissions (only admin, uploader or project creator can update description)
    if (req.user.userType !== 'ADMIN' && 
        document.uploadedBy.toString() !== req.user._id.toString() &&
        project.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        error: 'You do not have permission to update this document' 
      });
    }
    
    // Update description
    document.description = description;
    await document.save();
    
    res.status(200).json({
      status: 'success',
      data: {
        document
      }
    });
  } catch (error) {
    console.error('Error updating project document:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Generate a simple summary if we can't extract content or use Gemini
const generateSimpleSummary = (documentType, documentName, extractedText = null) => {
  let summary = `## Summary
This is a ${documentType} file named "${documentName}".

## Key Points
`;

  // If we have extracted text, try to provide some minimal insights
  if (extractedText && extractedText.length > 0) {
    // Get the first few lines (max 5)
    const lines = extractedText.split('\n').filter(line => line.trim().length > 0).slice(0, 5);
    
    if (lines.length > 0) {
      summary += '* Document contains content related to: ' + lines[0].substring(0, 100) + '\n';
    }
    
    // Add word count
    const wordCount = extractedText.split(/\s+/).filter(word => word.trim().length > 0).length;
    summary += `* Contains approximately ${wordCount} words\n`;
    
    // Add page estimate for documents
    if (documentType === 'PDF document' || documentType === 'Word document') {
      const estimatedPages = Math.max(1, Math.ceil(wordCount / 500)); // ~500 words per page
      summary += `* Estimated length: ${estimatedPages} page(s)\n`;
    }
  } else {
    summary += `* This document was analyzed, but content extraction wasn't possible\n`;
    summary += `* Consider opening the document directly to view its contents\n`;
  }
  
  summary += `* This is a basic analysis as detailed summarization was not available\n\n`;
  
  summary += `## Note
Document summarization works best with text-heavy documents. Images, graphics, and some formatting may not be included in summaries.`;
  
  return summary;
};

// Generate or regenerate document summary with Gemini AI
exports.generateDocumentSummary = async (req, res) => {
  try {
    const { documentId } = req.params;
    
    console.log(`Generating summary for document ID: ${documentId}`);
    
    // Get the document
    const document = await ProjectDocument.findById(documentId);
    if (!document) {
      console.log(`Document not found with ID: ${documentId}`);
      return res.status(404).json({ 
        status: 'error',
        error: 'Document not found' 
      });
    }
    
    console.log(`Found document: ${document.originalName} (${document.documentType})`);
    
    // Check if project exists
    const project = await Project.findById(document.project);
    if (!project) {
      console.log(`Project not found with ID: ${document.project}`);
      return res.status(404).json({ 
        status: 'error',
        error: 'Project not found' 
      });
    }
    
    console.log(`Found project: ${project.title}`);
    
    // Check permissions (only admin, uploader or project creator can generate summary)
    if (req.user.userType !== 'ADMIN' && 
        document.uploadedBy.toString() !== req.user._id.toString() &&
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString())) {
      console.log(`Permission denied for user: ${req.user._id}`);
      return res.status(403).json({ 
        status: 'error',
        error: 'You do not have permission to generate a summary for this document' 
      });
    }
    
    // Check if the document type is supported for summarization
    const supportedTypes = ['PDF', 'WORD', 'EXCEL', 'POWERPOINT'];
    if (!supportedTypes.includes(document.documentType)) {
      console.log(`Unsupported document type: ${document.documentType}`);
      return res.status(400).json({ 
        status: 'error',
        error: `Cannot generate summary for ${document.documentType} files. Only PDF, Word, Excel, and PowerPoint documents are supported.` 
      });
    }
    
    // Check if Gemini API key is available
    if (!process.env.GEMINI_API_KEY) {
      console.log('Missing Gemini API key');
      return res.status(500).json({ 
        status: 'error',
        error: 'Gemini API key is not configured' 
      });
    }
    
    console.log(`Starting summary generation for: ${document.originalName}`);
    console.log(`Document URL: ${document.url}`);
    console.log(`MIME type: ${document.mimeType}`);
    
    // Generate summary
    try {
      // First extract text from the document so we can use it for simple summary if needed
      let extractedText = null;
      try {
        console.log(`Extracting text from document: ${document.originalName}`);
        extractedText = await extractTextFromDocument(document.url, document.mimeType, document.originalName);
      } catch (extractError) {
        console.error('Error extracting text:', extractError);
      }

      // Try to generate an AI summary
      let summary;
      try {
        if (extractedText && extractedText.length > 0) {
          console.log(`Text extraction successful (${extractedText.length} chars), attempting AI summary`);
          summary = await generateDocumentSummary(document.url, document.mimeType, document.originalName, extractedText);
          
          // Also analyze and tag the document while we have the extracted text
          try {
            console.log(`Analyzing document content for tagging: ${document.originalName}`);
            const tagResults = await documentTaggingService.analyzeDocument(document._id, extractedText);
            console.log(`Document tagging complete:`, tagResults);
          } catch (taggingError) {
            console.error('Error during document tagging:', taggingError);
          }
        } else {
          console.log(`No text extracted, using simple summary`);
          summary = generateSimpleSummary(document.documentType, document.originalName, null);
        }
      } catch (aiError) {
        console.error('Error using Gemini API:', aiError);
        // Fallback to simple summary if AI fails
        summary = generateSimpleSummary(document.documentType, document.originalName, extractedText);
        console.log('Generated fallback summary due to AI error');
      }
      
      if (!summary) {
        console.log(`Failed to generate summary - falling back to simple summary`);
        summary = generateSimpleSummary(document.documentType, document.originalName, extractedText);
      }
      
      // Update document with new summary
      document.summary = summary;
      await document.save();
      
      console.log(`Summary generated and saved successfully (${summary.length} characters)`);
      
      // Get the updated document with populated tags
      const updatedDocument = await ProjectDocument.findById(documentId)
        .populate('tags', 'name category frequency');
      
      res.status(200).json({
        status: 'success',
        message: 'Document summary and tags generated successfully',
        data: {
          summary: updatedDocument.summary,
          tags: updatedDocument.tags,
          aiCategories: updatedDocument.aiCategories
        }
      });
    } catch (summaryError) {
      console.error('Error in summary generation process:', summaryError);
      return res.status(500).json({ 
        status: 'error',
        error: `Failed to generate summary: ${summaryError.message}` 
      });
    }
    
  } catch (error) {
    console.error('Error generating document summary:', error);
    res.status(500).json({ 
      status: 'error',
      error: 'Internal server error',
      details: error.message 
    });
  }
};

// Get tags for a project
exports.getProjectTags = async (req, res) => {
  try {
    const { projectId } = req.params;
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Check if user has permission to view project
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        (project.clientId && project.clientId.toString() !== req.user._id.toString())) {
      return res.status(403).json({ error: 'You do not have permission to view tags in this project' });
    }
    
    // Get all tags for this project
    const tags = await Tag.find({ 
      projects: projectId 
    }).sort({ frequency: -1 });
    
    // Group tags by category
    const tagsByCategory = {
      docType: [],
      topic: [],
      entity: [],
      custom: []
    };
    
    tags.forEach(tag => {
      if (tagsByCategory[tag.category]) {
        tagsByCategory[tag.category].push(tag);
      } else {
        tagsByCategory.custom.push(tag);
      }
    });
    
    res.status(200).json({
      status: 'success',
      data: {
        tags: tags,
        tagsByCategory: tagsByCategory,
        totalTags: tags.length
      }
    });
  } catch (error) {
    console.error('Error getting project tags:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Analyze and tag a document
exports.analyzeDocument = async (req, res) => {
  try {
    const { documentId } = req.params;
    
    // Get the document
    const document = await ProjectDocument.findById(documentId);
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    // Check if project exists
    const project = await Project.findById(document.project);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Check permissions
    if (req.user.userType !== 'ADMIN' && 
        document.uploadedBy.toString() !== req.user._id.toString() &&
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString())) {
      return res.status(403).json({ error: 'You do not have permission to analyze this document' });
    }
    
    // Extract text from the document
    const extractedText = await extractTextFromDocument(
      document.url, 
      document.mimeType, 
      document.originalName
    );
    
    if (!extractedText) {
      return res.status(400).json({ 
        error: 'Could not extract text from this document for analysis' 
      });
    }
    
    // Analyze the document with the tagging service
    const analysisResult = await documentTaggingService.analyzeDocument(documentId, extractedText);
    
    if (!analysisResult) {
      return res.status(500).json({ error: 'Failed to analyze document' });
    }
    
    // Get the updated document with populated tags
    const updatedDocument = await ProjectDocument.findById(documentId)
      .populate('tags', 'name category frequency');
    
    res.status(200).json({
      status: 'success',
      message: 'Document analysis complete',
      data: {
        documentId: documentId,
        tags: updatedDocument.tags,
        aiCategories: updatedDocument.aiCategories,
        tagCount: analysisResult.tagCount
      }
    });
  } catch (error) {
    console.error('Error analyzing document:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Organize project documents using AI
exports.organizeDocumentsWithAI = async (req, res) => {
  try {
    const { projectId } = req.params;
    
    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ 
        status: 'error',
        error: 'Project not found' 
      });
    }
    
    // Check permissions - make sure user has access to the project
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString())) {
      return res.status(403).json({ 
        status: 'error',
        error: 'You do not have permission to organize documents in this project' 
      });
    }

    // Check if Gemini API key is available
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        status: 'error',
        error: 'Gemini API key is not configured' 
      });
    }
    
    console.log(`Starting document organization for project: ${projectId}`);

    // Use the document organization service
    const organizationResult = await documentOrganizationService.organizeProjectDocuments(projectId);
    
    console.log('Organization result received from service:', organizationResult);
    
    // Ensure we have a valid folder structure
    if (!organizationResult.folders || !Array.isArray(organizationResult.folders)) {
      console.error('Invalid folder structure returned from organization service');
      return res.status(500).json({
        status: 'error',
        error: 'Failed to organize documents - invalid folder structure',
        details: 'The organization service did not return valid folders'
      });
    }
    
    // Verify folders have been applied to documents by fetching current documents
    const documentsWithFolders = await ProjectDocument.find({
      project: projectId,
      isDeleted: false,
      aiFolder: { $ne: null }
    }).countDocuments();
    
    console.log(`Documents with folders after organization: ${documentsWithFolders}`);
    
    // If no documents have folders, something went wrong
    if (documentsWithFolders === 0 && organizationResult.folders.length > 0) {
      console.warn('Warning: Folders were created but no documents were assigned folders');
    }
    
    console.log(`Returning ${organizationResult.folders.length} folders to client`);
    
    res.status(200).json({
      status: 'success',
      message: organizationResult.message,
      data: {
        folders: organizationResult.folders,
        documentsUpdated: documentsWithFolders
      }
    });
  } catch (error) {
    console.error('Error organizing documents with AI:', error);
    res.status(500).json({ 
      status: 'error',
      error: 'Failed to organize documents',
      message: error.message
    });
  }
};

// Get related documents based on shared tags
exports.getRelatedDocuments = async (req, res) => {
  try {
    const { documentId } = req.params;
    const { limit = 5 } = req.query;
    
    // Get the current document with tags
    const document = await ProjectDocument.findById(documentId)
      .populate('tags');
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    // Check if project exists
    const project = await Project.findById(document.project);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Check permissions
    if (req.user.userType !== 'ADMIN' && 
        project.createdBy.toString() !== req.user._id.toString() &&
        !project.members.some(member => member.toString() === req.user._id.toString()) &&
        (project.clientId && project.clientId.toString() !== req.user._id.toString())) {
      return res.status(403).json({ error: 'You do not have permission to access these documents' });
    }
    
    // If no tags, return empty result
    if (!document.tags || document.tags.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: {
          relatedDocuments: []
        }
      });
    }
    
    // Extract tag IDs
    const tagIds = document.tags.map(tag => tag._id);
    
    // Find documents that share tags with this document
    const relatedDocuments = await ProjectDocument.aggregate([
      // Match documents in the same project with at least one shared tag
      {
        $match: {
          _id: { $ne: document._id }, // Exclude the current document
          project: document.project,
          isDeleted: false,
          tags: { $in: tagIds } // Has at least one tag in common
        }
      },
      // Calculate a score based on number of shared tags
      {
        $addFields: {
          sharedTagsCount: {
            $size: {
              $setIntersection: ["$tags", tagIds]
            }
          }
        }
      },
      // Sort by number of shared tags (descending)
      { $sort: { sharedTagsCount: -1 } },
      // Limit results
      { $limit: parseInt(limit) }
    ]);
    
    // Populate necessary fields
    const populatedRelatedDocs = await ProjectDocument.populate(
      relatedDocuments,
      [
        { path: 'uploadedBy', select: 'firstName lastName avatar' },
        { path: 'tags', select: 'name category' }
      ]
    );
    
    res.status(200).json({
      status: 'success',
      data: {
        relatedDocuments: populatedRelatedDocs
      }
    });
  } catch (error) {
    console.error('Error getting related documents:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
