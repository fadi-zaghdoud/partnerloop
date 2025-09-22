const express = require('express');
const router = express.Router();
const pdfAccessController = require('../controllers/pdfAccessController');
const { checkAuth } = require('../middleware/authMiddleware');

// Route to get signed PDF URL for blocked Cloudinary PDFs
router.post('/signed-url', checkAuth, pdfAccessController.getSignedPdfUrl);

module.exports = router;
