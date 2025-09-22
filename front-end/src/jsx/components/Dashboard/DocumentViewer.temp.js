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
  // Add state for PDF viewer type at component level
  // Options: 'cloudinary', 'google', 'pdfjs', 'direct'
  const [pdfViewerType, setPdfViewerType] = useState('cloudinary');
  
  // Universal download helper function for all document types
  const handleDocumentDownload = (e) => {
    if (e) e.preventDefault();
    if (!fileDocument?.url) return;
    
    setLoading(true);
    
    // Ensure the filename has the correct extension
    let filename = fileDocument?.originalName || 'document';
    if (fileDocument?.documentType === 'PDF' && !filename.toLowerCase().endsWith('.pdf')) {
      filename += '.pdf';
    }
    
    // Create a hidden iframe to trigger the download
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);
    
    // Set up load and error handlers
    iframe.onload = () => {
      setTimeout(() => {
        document.body.removeChild(iframe);
        setLoading(false);
      }, 1000);
    };
    
    iframe.onerror = () => {
      document.body.removeChild(iframe);
      
      // Fallback: Try direct anchor with download attribute
      const link = document.createElement('a');
      link.href = fileDocument.url.includes('cloudinary.com') ? 
        `${fileDocument.url}?dl=1` : // Add Cloudinary download parameter
        fileDocument.url;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setLoading(false);
    };
    
    // Create a document in the iframe that forces download
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Downloading...</title>
        <meta http-equiv="refresh" content="0;url=${fileDocument.url.includes('cloudinary.com') ? 
          `${fileDocument.url}?dl=1&filename=${encodeURIComponent(filename)}` : 
          fileDocument.url}">
        <meta http-equiv="Content-Disposition" content="attachment; filename=${encodeURIComponent(filename)}">
      </head>
      <body>Downloading...</body>
      </html>
    `);
    doc.close();
    
    // Set a timeout to hide the loading state if something goes wrong
    setTimeout(() => {
      if (loading) {
        setLoading(false);
      }
    }, 3000);
  };

  useEffect(() => {
    // Reset loading state when document changes
    if (show && fileDocument) {
      setLoading(true);
      setError(null);
      
      // For Cloudinary PDFs, use Cloudinary viewer by default (most reliable)
      if (fileDocument.url && fileDocument.url.includes('cloudinary.com') && 
          fileDocument.url.toLowerCase().endsWith('.pdf')) {
        setPdfViewerType('cloudinary');
      } else {
        // For non-Cloudinary PDFs, use Google Docs viewer
        setPdfViewerType('google');
      }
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
        // Get the file ID from Cloudinary URL
        const getCloudinaryPublicId = (cloudinaryUrl) => {
          try {
            // For URLs like: https://res.cloudinary.com/dqfkgxjru/image/upload/v1755203356/project-documents/gzq3jgupe1pelpxc7lnz.pdf
            const matches = cloudinaryUrl.match(/\/v\d+\/(.+?)\.pdf$/);
            if (matches && matches[1]) {
              return matches[1]; // Returns "project-documents/gzq3jgupe1pelpxc7lnz"
            }
            return null;
          } catch (err) {
            console.error("Error extracting Cloudinary ID:", err);
            return null;
          }
        };
        
        // Extract Cloudinary public ID if possible
        const cloudinaryId = getCloudinaryPublicId(url);
        
        // Special approach for Cloudinary PDFs
        const cloudinaryOptions = {
          // Use Cloudinary's PDF transformation for viewing
          viewerUrl: cloudinaryId ? 
            `https://res.cloudinary.com/dqfkgxjru/image/upload/w_800,h_1200,c_limit,pg_1/${cloudinaryId}.jpg` : null,
            
          // Full PDF URL with fl_attachment parameter for forcing download
          downloadUrl: url.includes('cloudinary.com') ? 
            `${url.split('?')[0]}?fl_attachment=true` : url,
            
          // Multiple page preview URLs
          multiPagePreview: cloudinaryId ? [
            `https://res.cloudinary.com/dqfkgxjru/image/upload/w_800,h_1200,c_limit,pg_1/${cloudinaryId}.jpg`,
            `https://res.cloudinary.com/dqfkgxjru/image/upload/w_800,h_1200,c_limit,pg_2/${cloudinaryId}.jpg`,
            `https://res.cloudinary.com/dqfkgxjru/image/upload/w_800,h_1200,c_limit,pg_3/${cloudinaryId}.jpg`
          ] : []
        };
        
        // For Direct viewing, add an HTTP-only proxy if using HTTPS
        const directViewUrl = url.startsWith('https:') ? 
          `${url.split('?')[0]}?_nocache=${new Date().getTime()}` : 
          url;
        
        // Use more reliable PDF viewing options with better Cloudinary integration
        const pdfViewerOptions = {
          // Google Docs viewer with specific type & size parameters
          google: `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true&pdf=true&hl=en&size=100`,
          
          // PDF.js viewer hosted by Mozilla - use public CDN version which has better cross-origin support
          pdfjs: `https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(url)}&disableStream=true&disableAutoFetch=true`,
          
          // Direct URL with caching disabled & content disposition header
          direct: directViewUrl,
          
          // Special Cloudinary option - converts first page to image (most reliable for Cloudinary PDFs)
          cloudinary: cloudinaryOptions.viewerUrl
        };
        
        // Use Cloudinary viewer by default for Cloudinary PDFs, Google Docs for others
        const currentViewerUrl = 
          pdfViewerType === 'cloudinary' && pdfViewerOptions.cloudinary ? pdfViewerOptions.cloudinary :
          pdfViewerType === 'pdfjs' ? pdfViewerOptions.pdfjs : 
          pdfViewerType === 'google' ? pdfViewerOptions.google : 
          pdfViewerOptions.direct;
        
        // Show direct download button and the viewer
        return (
          <div className="pdf-viewer">
            <div className="text-center mb-3">
              <Button 
                variant="primary" 
                onClick={handleDocumentDownload}
                className="me-2 btn-download-highlight"
              >
                <FaDownload className="me-2" /> Download PDF
              </Button>
              <Button 
                variant="outline-secondary" 
                onClick={() => {
                  // For opening PDFs, make sure we're using a direct URL without the fl_attachment
                  // This ensures it opens in the browser's PDF viewer
                  const viewUrl = url.includes('cloudinary.com') ? 
                    `${url.split('?')[0]}?_=${new Date().getTime()}` : url;
                  window.open(viewUrl, '_blank');
                }}
                className="me-2"
              >
                Open in New Tab
              </Button>
              
              {/* Viewer selector removed since only Cloudinary view works reliably */}
              <div className="text-center mt-3">
                <small className="text-muted">
                  PDF preview is displayed as images for better compatibility.
                </small>
              </div>
            </div>
            
            <div className="pdf-container">
              {pdfViewerType === 'cloudinary' && pdfViewerOptions.cloudinary ? (
                // For Cloudinary viewer, show multiple pages of the PDF as images
                <div className="cloudinary-pdf-preview">
                  {/* First page (always show) */}
                  <img 
                    src={cloudinaryOptions.multiPagePreview[0]} 
                    alt={`${originalName} - Page 1`}
                    className="img-fluid mb-4" 
                    onLoad={handleLoad}
                    onError={() => {
                      console.error('Cloudinary preview loading error');
                      setLoading(false);
                      // If Cloudinary preview fails, try Google Docs viewer
                      setPdfViewerType('google');
                    }}
                  />
                  
                  {/* Additional pages if available */}
                  {cloudinaryOptions.multiPagePreview.slice(1).map((pageUrl, index) => (
                    <img 
                      key={`page-${index + 2}`}
                      src={pageUrl} 
                      alt={`${originalName} - Page ${index + 2}`}
                      className="img-fluid mb-4" 
                      onLoad={() => console.log(`Page ${index + 2} loaded`)}
                      onError={() => console.log(`Page ${index + 2} failed to load - may not exist`)}
                    />
                  ))}
                  
                  <div className="text-center mt-3 mb-4">
                    <small className="text-muted">
                      This is a limited preview. For the complete document, please download the PDF.
                    </small>
                  </div>
                </div>
              ) : (
                // For other viewers, use iframe
                <div className="iframe-container">
                  <iframe
                    src={currentViewerUrl}
                    title={originalName}
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    onLoad={handleLoad}
                    onError={() => {
                      console.error('PDF iframe loading error');
                      setLoading(false);
                      // If current viewer fails, try another one
                      if (pdfViewerType === 'pdfjs') {
                        setPdfViewerType('google');
                      } else if (pdfViewerType === 'google') {
                        setPdfViewerType('direct');
                      } else if (pdfViewerType === 'direct') {
                        setPdfViewerType('cloudinary');
                      }
                    }}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
                    referrerPolicy="no-referrer"
                    importance="high"
                    loading="eager"
                  ></iframe>
                  
                  {/* Add fallback message if iframe doesn't load correctly */}
                  <div className="iframe-fallback">
                    <div className="fallback-content">
                      <h5>Viewer Not Loading?</h5>
                      <p>Try another viewer option or download the PDF.</p>
                      <div className="d-flex justify-content-center mt-3">
                        <Button 
                          variant="primary" 
                          size="sm" 
                          onClick={handleDocumentDownload} 
                          className="me-2"
                        >
                          <FaDownload className="me-1" /> Download
                        </Button>
                        <Button 
                          variant="outline-secondary" 
                          size="sm"
                          onClick={() => setPdfViewerType('cloudinary')}
                        >
                          Preview Images
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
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
