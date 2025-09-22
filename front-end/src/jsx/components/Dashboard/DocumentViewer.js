import React, { useState, useEffect } from 'react';
import { Modal, Button, Spinner } from 'react-bootstrap';
import { 
  FaDownload, FaFilePdf, FaFileWord, FaFileExcel, 
  FaFilePowerpoint, FaImage, FaVideo, FaFileAudio, FaFile 
} from 'react-icons/fa';
import './DocumentViewer.css';

const DocumentViewer = ({ show, onHide, document: fileDocument }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Universal download helper function for all document types - simplified for reliability
  const handleDocumentDownload = (e) => {
    if (e) e.preventDefault();
    if (!fileDocument?.url) return;
    
    // Set loading state
    setLoading(true);
    
    // Ensure the filename has the correct extension
    let filename = fileDocument?.originalName || 'document';
    if (fileDocument?.documentType === 'PDF' && !filename.toLowerCase().endsWith('.pdf')) {
      filename += '.pdf';
    }
    
    // Create direct download URL with proper parameters
    let downloadUrl = fileDocument.url;
    
    // Special handling for Cloudinary URLs
    if (fileDocument.url.includes('cloudinary.com')) {
      // Extract the base URL without any existing parameters
      const baseUrl = fileDocument.url.split('?')[0];
      
      // Create a download URL with specific parameters for forced download
      if (fileDocument.documentType === 'PDF' || fileDocument.documentType === 'IMAGE') {
        // Special treatment for PDFs and images to force download using Cloudinary parameters
        downloadUrl = `${baseUrl}?fl_attachment=true&dl=1`;
        
        // Add filename parameter for proper naming in download prompt
        downloadUrl += `&filename=${encodeURIComponent(filename)}`;
      } else {
        // For other documents, just add the dl parameter
        downloadUrl = `${baseUrl}?dl=1`;
      }
    } else {
      // For non-Cloudinary URLs
      const hasParams = downloadUrl.includes('?');
      downloadUrl = `${downloadUrl}${hasParams ? '&' : '?'}dl=1`;
    }
    
    console.log(`Initiating download for ${filename} with URL:`, downloadUrl);
    
    // Create a direct download link and trigger it
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.setAttribute('download', filename); // Force download attribute
    link.setAttribute('type', 'application/octet-stream'); // Suggest binary download
    link.style.display = 'none';
    
    // For PDFs and images, add additional attributes to force download
    if (fileDocument.documentType === 'PDF' || fileDocument.documentType === 'IMAGE') {
      link.setAttribute('target', '_blank'); // Some browsers handle certain file types better with _blank
      link.setAttribute('rel', 'noopener noreferrer');
    }
    
    // Append to DOM, click, and remove
    document.body.appendChild(link);
    link.click();
    
    // Clean up the link after a short delay to ensure download starts
    setTimeout(() => {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      setLoading(false);
    }, 1000);
  };

  useEffect(() => {
    // Reset loading state when document changes
    if (show && fileDocument) {
      setLoading(true);
      setError(null);
    }
  }, [fileDocument, show]);

  // Determine document type to render appropriate viewer
  const renderDocumentViewer = () => {
    if (!fileDocument) return null;
    
    const { documentType, url, originalName } = fileDocument;
    
    // Handle loading state
    const handleLoad = () => setLoading(false);
    const handleError = () => {
      setLoading(false);
      setError('Failed to load document preview.');
    };

    switch (documentType) {
      case 'IMAGE':
        return (
          <div className="image-viewer">
            <img 
              src={url} 
              alt={originalName} 
              className="img-fluid" 
              onLoad={handleLoad}
              onError={handleError}
            />
          </div>
        );
        
      case 'VIDEO':
        return (
          <div className="video-viewer">
            <video 
              controls 
              className="w-100"
              onLoadedData={handleLoad}
              onError={handleError}
            >
              <source src={url} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          </div>
        );
        
      case 'AUDIO':
        return (
          <div className="audio-viewer text-center">
            <div className="audio-icon">
              <FaFileAudio size={100} className="text-primary mb-3" />
            </div>
            <h5>{originalName}</h5>
            <audio 
              controls 
              className="w-100 mt-3"
              onLoadedData={handleLoad}
              onError={handleError}
            >
              <source src={url} />
              Your browser does not support the audio tag.
            </audio>
          </div>
        );
        
      case 'PDF':
        // Use Google Docs viewer for PDFs, just like Office documents
        const pdfViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true&pdf=true&hl=en&size=100`;
        return (
          <div className="office-viewer">
            <iframe
              src={pdfViewerUrl}
              title={originalName}
              width="100%"
              height="500px"
              frameBorder="0"
              onLoad={handleLoad}
              onError={handleError}
            ></iframe>
          </div>
        );
        
      case 'WORD':
      case 'EXCEL':
      case 'POWERPOINT':
        // Use Office Online viewer for Office documents
        const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;
        return (
          <div className="office-viewer">
            <iframe
              src={officeViewerUrl}
              title={originalName}
              width="100%"
              height="500px"
              frameBorder="0"
              onLoad={handleLoad}
              onError={handleError}
            ></iframe>
          </div>
        );
        
      default:
        // For other document types, show an icon and download prompt
        setLoading(false);
        return (
          <div className="generic-document-viewer text-center py-5">
            <FaFile size={100} className="text-secondary mb-4" />
            <h5>{originalName}</h5>
            <p className="text-muted">Preview not available for this file type.</p>
            <Button 
              variant="primary" 
              onClick={handleDocumentDownload}
            >
              <FaDownload className="me-2" /> Download File
            </Button>
          </div>
        );
    }
  };

  // Determine the appropriate icon based on document type
  const getDocumentIcon = () => {
    if (!fileDocument) return <FaFile />;
    
    switch (fileDocument.documentType) {
      case 'PDF': return <FaFilePdf />;
      case 'WORD': return <FaFileWord />;
      case 'EXCEL': return <FaFileExcel />;
      case 'POWERPOINT': return <FaFilePowerpoint />;
      case 'IMAGE': return <FaImage />;
      case 'VIDEO': return <FaVideo />;
      case 'AUDIO': return <FaFileAudio />;
      default: return <FaFile />;
    }
  };

  return (
    <Modal
      show={show}
      onHide={() => {}}
      size="lg"
      centered
      backdrop="static"
      keyboard={false}
      className="document-viewer-modal"
    >
      <Modal.Header>
        <Modal.Title className="d-flex align-items-center">
          <span className="document-icon me-2">
            {getDocumentIcon()}
          </span>
          {fileDocument?.originalName || 'Document Viewer'}
        </Modal.Title>
        <Button 
          className="btn-close" 
          onClick={onHide}
        />
      </Modal.Header>
      <Modal.Body className="p-0">
        {loading && (
          <div className="text-center py-5">
            <Spinner animation="border" variant="primary" />
            <p className="mt-3">Loading document preview...</p>
          </div>
        )}
        
        {error && (
          <div className="text-center py-5">
            <div className="text-danger mb-3">
              <i className="fas fa-exclamation-triangle fa-3x"></i>
            </div>
            <h5 className="text-danger">Preview Error</h5>
            <p>{error}</p>
            <Button 
              variant="primary" 
              onClick={handleDocumentDownload}
            >
              <FaDownload className="me-2" /> Download Instead
            </Button>
          </div>
        )}
        
        <div className={loading ? 'd-none' : ''}>
          {renderDocumentViewer()}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button 
          variant="success" 
          onClick={handleDocumentDownload}
        >
          <FaDownload className="me-2" /> Download
        </Button>
        <Button variant="secondary" onClick={onHide}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default DocumentViewer;
