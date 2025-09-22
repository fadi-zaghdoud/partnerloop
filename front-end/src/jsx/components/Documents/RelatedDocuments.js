import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Spinner, Alert, Button } from 'react-bootstrap';
import axios from 'axios';
import { BASE_URL } from '../../../config';
import { useSelector } from 'react-redux';
import { FaFileAlt, FaFileImage, FaFilePdf, FaFileWord, FaFileExcel, 
  FaFilePowerpoint, FaFileAudio, FaFileVideo, FaFile, FaExternalLinkAlt } from 'react-icons/fa';
import './RelatedDocuments.css';

// Document type icons mapping
const DocumentTypeIcons = {
  IMAGE: <FaFileImage className="doc-icon" />,
  PDF: <FaFilePdf className="doc-icon" />,
  WORD: <FaFileWord className="doc-icon" />,
  EXCEL: <FaFileExcel className="doc-icon" />,
  POWERPOINT: <FaFilePowerpoint className="doc-icon" />,
  VIDEO: <FaFileVideo className="doc-icon" />,
  AUDIO: <FaFileAudio className="doc-icon" />,
  OTHER: <FaFile className="doc-icon" />
};

// Format file size
const formatFileSize = (bytes) => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

// Format date
const formatDate = (dateString) => {
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  return new Date(dateString).toLocaleDateString(undefined, options);
};

const RelatedDocuments = ({ documentId, projectId, onViewDocument }) => {
  const [relatedDocs, setRelatedDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { auth } = useSelector(state => state.auth);

  useEffect(() => {
    const fetchRelatedDocuments = async () => {
      if (!documentId) {
        setLoading(false);
        return;
      }
      
      try {
        setLoading(true);
        setError(null);
        
        console.log(`Fetching related documents for document ID: ${documentId}`);
        
        // Fix the URL by ensuring we don't duplicate /api/v1/
        const apiUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/documents/related/${documentId}?limit=4`
          : `${BASE_URL}/api/v1/documents/related/${documentId}?limit=4`;
        
        console.log(`API URL for related documents: ${apiUrl}`);
        
        const response = await axios.get(
          apiUrl,
          { 
            headers: { 
              Authorization: `Bearer ${auth.token}` 
            },
            withCredentials: true
          }
        );
        
        if (response.data.status === 'success') {
          console.log(`Found ${response.data.data.relatedDocuments.length} related documents`);
          setRelatedDocs(response.data.data.relatedDocuments);
        } else {
          throw new Error(response.data.error || 'Failed to fetch related documents');
        }
      } catch (err) {
        console.error('Error fetching related documents:', err);
        console.error('Error details:', {
          message: err.message,
          status: err.response?.status,
          data: err.response?.data
        });
        setError('Failed to load related documents');
      } finally {
        setLoading(false);
      }
    };
    
    fetchRelatedDocuments();
  }, [documentId, auth.token]);
  
  // Don't show component if there are no related documents and not loading
  if (!loading && relatedDocs.length === 0 && !error) {
    return null;
  }

  return (
    <Card className="mt-4 related-docs-card">
      <Card.Header>
        <h5 className="mb-0">Related Documents</h5>
      </Card.Header>
      <Card.Body>
        {loading ? (
          <div className="text-center py-3">
            <Spinner animation="border" size="sm" variant="primary" />
            <p className="mb-0 mt-2">Finding related documents...</p>
          </div>
        ) : error ? (
          <Alert variant="danger">{error}</Alert>
        ) : relatedDocs.length === 0 ? (
          <p className="text-muted text-center mb-0">No related documents found</p>
        ) : (
          <Row>
            {relatedDocs.map(doc => (
              <Col md={6} lg={3} key={doc._id} className="mb-3">
                <div className="related-doc-card" onClick={() => onViewDocument(doc)}>
                  <div className="doc-icon-wrapper">
                    {DocumentTypeIcons[doc.documentType] || DocumentTypeIcons.OTHER}
                  </div>
                  <div className="doc-info">
                    <h6 className="doc-title">{doc.originalName}</h6>
                    <div className="doc-meta">
                      <span className="doc-type">{doc.documentType}</span>
                      <span className="doc-size">{formatFileSize(doc.size)}</span>
                    </div>
                    <div className="doc-date">
                      Uploaded {formatDate(doc.createdAt)}
                    </div>
                    
                    {/* Show shared tags */}
                    {doc.tags && doc.tags.length > 0 && (
                      <div className="shared-tags">
                        <span className="shared-tag-label">Shared tags:</span>
                        <div className="tags-wrapper">
                          {doc.tags.slice(0, 3).map(tag => (
                            <span key={tag._id} className={`tag-chip tag-${tag.category}`}>
                              {tag.name}
                            </span>
                          ))}
                          {doc.tags.length > 3 && (
                            <span className="more-tags">+{doc.tags.length - 3}</span>
                          )}
                        </div>
                      </div>
                    )}
                    
                    <Button 
                      variant="link" 
                      size="sm" 
                      className="view-doc-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewDocument(doc);
                      }}
                    >
                      <FaExternalLinkAlt /> View
                    </Button>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        )}
      </Card.Body>
    </Card>
  );
};

export default RelatedDocuments;
