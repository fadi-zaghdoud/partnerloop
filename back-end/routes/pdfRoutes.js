const express = require('express');
const router = express.Router();
const pdfCreationController = require('../controllers/pdfCreationController');
const { checkAuth } = require('../middleware/authMiddleware');

// Test route for PDF controller
router.get('/test', pdfCreationController.testPdfController);

// Create a PDF from images
router.post('/create-from-images', checkAuth, pdfCreationController.createPdfFromImages);

// Save PDF to project
router.post('/save-to-project', checkAuth, pdfCreationController.savePdfToProject);

module.exports = router;
