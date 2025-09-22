const express = require('express');
const router = express.Router();
const { proxyDownload } = require('../controllers/downloadController');

// Route to proxy file downloads from Cloudinary or other sources
router.get('/proxy', proxyDownload);

module.exports = router;
