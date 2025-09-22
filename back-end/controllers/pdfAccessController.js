const { getSignedPdfUrl, createPdfAccessUrl } = require('../config/cloudinary');

/**
 * Generate a signed URL for accessing blocked PDF files in Cloudinary
 * This endpoint provides a direct download URL for PDFs
 */
exports.getSignedPdfUrl = async (req, res) => {
  try {
    const { url, filename } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        message: 'URL parameter is required'
      });
    }
    
    // Check if it's a Cloudinary URL
    if (!url.includes('cloudinary.com')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid URL. Only Cloudinary URLs are supported.'
      });
    }
    
    // Generate signed URL with authentication for direct download
    const signedUrl = createPdfAccessUrl(url, filename);
    
    console.log(`Generated signed PDF download URL: ${signedUrl}`);
    
    return res.status(200).json({
      success: true,
      signedUrl,
      message: 'Signed download URL generated successfully'
    });
  } catch (error) {
    console.error('Error generating signed PDF URL:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while generating signed URL'
    });
  }
};
