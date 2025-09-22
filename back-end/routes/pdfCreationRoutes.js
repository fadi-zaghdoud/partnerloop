const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../controllers/authController');

// Import the controller object
const pdfCreationController = require('../controllers/pdfCreationController');

// Configure multer for image uploads
const filesDir = path.join(__dirname, '../uploads/files');
if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir, { recursive: true });

const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, filesDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

// Only allow image file types
const imageUpload = multer({
  storage: imageStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for PDF creation'), false);
    }
  }
});

/**
 * @route   GET /api/v1/pdf/test
 * @desc    Test PDF creation controller
 * @access  Public
 */
router.get('/test', pdfCreationController.testPdfController);

/**
 * @route   POST /api/v1/pdf/test-scanner
 * @desc    Test document scanner with a single image
 * @access  Private
 * @body    {string} mode - Optional processing mode: 'document', 'text', or 'photo'
 * @body    {file} image - The image file to process (multipart/form-data)
 */
router.post('/test-scanner', protect, imageUpload.single('image'), pdfCreationController.testDocumentScanner);

/**
 * @route   POST /api/v1/pdf/create-from-images
 * @desc    Create a PDF from multiple images
 * @access  Private
 */
router.post('/create-from-images', protect, pdfCreationController.createPdfFromImages);

/**
 * @route   POST /api/v1/pdf/save-to-project
 * @desc    Save a generated PDF to a project's documents
 * @access  Private
 */
router.post('/save-to-project', protect, pdfCreationController.savePdfToProject);

/**
 * @route   POST /api/v1/pdf/create-from-uploaded-images
 * @desc    Create a document-like PDF from images with edge detection and perspective correction
 * @access  Private
 * @body    {string} title - Optional title for the PDF
 * @body    {string} processingMode - Optional processing mode: 'document' (B&W), 'text' (grayscale), or 'photo' (color)
 * @body    {file[]} images - The image files to convert (multipart/form-data)
 * @details Detects document edges and corrects perspective before conversion to PDF
 */
router.post('/create-from-uploaded-images', protect, imageUpload.array('images', 10), pdfCreationController.createPdfFromUploadedImages);

/**
 * @route   POST /api/v1/pdf/create-searchable-pdf
 * @desc    Create a true digital document that looks like it was created on a computer
 * @access  Private
 * @body    {string} title - Optional title for the PDF
 * @body    {string} documentStyle - Optional document style ('standard' or 'formal')
 * @body    {file[]} images - The document images to scan and convert (multipart/form-data)
 * @details Extracts text with OCR and creates a clean PDF with white background and properly formatted text
 *          Document will appear as if it was typed directly on a computer, not scanned
 */
router.post('/create-searchable-pdf', protect, imageUpload.array('images', 10), pdfCreationController.createSearchablePdfWithOCR);

/**
 * @route   POST /api/v1/pdf/create-exam-document
 * @desc    Create a professionally formatted exam document from images
 * @access  Private
 * @body    {string} title - Optional title for the PDF
 * @body    {string} examTitle - Optional exam title to show in the header
 * @body    {string} theme - Optional theme for document styling ('modern' or 'classic', default: 'modern')
 * @body    {file[]} images - The exam images to scan and convert (multipart/form-data)
 * @details Creates a clean, professionally formatted exam document with proper question
 *          and answer formatting, numbered items, and a consistent exam-like appearance
 *          that looks like it was created directly on a computer, not scanned
 */
router.post('/create-exam-document', protect, imageUpload.array('images', 10), pdfCreationController.createExamDocument);

module.exports = router;
