const axios = require('axios');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const pipeline = promisify(require('stream').pipeline);

// Helper function to download files from Cloudinary or other sources
exports.proxyDownload = async (req, res) => {
  try {
    const { url } = req.query;
    const originalName = req.query.filename || 'download';
    
    if (!url) {
      return res.status(400).json({ 
        status: 'error',
        error: 'URL parameter is required' 
      });
    }

    // Log the download attempt
    console.log(`Proxy download request for URL: ${url}`);
    console.log(`Original filename: ${originalName}`);

    try {
      // Make request to get the file with proper headers to prevent 401 errors
      const response = await axios({
        method: 'GET',
        url: url,
        responseType: 'stream',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36',
          'Accept': '*/*',
          'Accept-Encoding': 'gzip, deflate, br'
        }
      });

      // Set appropriate content disposition and type
      const contentType = response.headers['content-type'] || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${originalName}"`);
      
      // Pipe the response to the client
      await pipeline(response.data, res);

      console.log('File successfully proxied to client');
    } catch (error) {
      console.error('Error downloading file from source:', error.message);
      
      // If axios request fails, try to redirect to the original URL
      if (error.response && error.response.status) {
        console.log(`Source returned status code: ${error.response.status}`);
      }
      
      return res.status(500).json({ 
        status: 'error',
        error: 'Failed to download file from source',
        details: error.message
      });
    }
  } catch (error) {
    console.error('Download proxy error:', error);
    res.status(500).json({ 
      status: 'error',
      error: 'Internal server error',
      details: error.message 
    });
  }
};
