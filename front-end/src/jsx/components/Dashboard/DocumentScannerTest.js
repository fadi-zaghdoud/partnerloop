import React, { useState, useEffect } from 'react';
import { Card, Button, Container, Row, Col, Alert } from 'react-bootstrap';
import { FaCamera, FaMagic, FaFilePdf } from 'react-icons/fa';
import PageTitle from '../../layouts/PageTitle';
import DocumentScanner from './DocumentScanner';
import axios from 'axios';
import { BASE_URL } from '../../../config';
import { useSelector } from 'react-redux';
import './DocumentScanner.css';

/**
 * Component to test the Document Scanner functionality
 */
const DocumentScannerTest = () => {
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scanResults, setScanResults] = useState([]);
  
  const { auth } = useSelector(state => state.auth);
  
  // Fetch a project to use for testing (could be any project)
  useEffect(() => {
    const fetchProject = async () => {
      try {
        setLoading(true);
        const response = await axios.get(
          `${BASE_URL}/api/v1/projects?limit=1`,
          {
            headers: {
              'Authorization': `Bearer ${auth.token}`
            }
          }
        );
        
        if (response.data.results && response.data.results.length > 0) {
          setProject(response.data.results[0]);
        } else {
          // Create a temporary project object if none exists
          setProject({
            _id: 'test-project',
            name: 'Test Project',
            description: 'This is a test project for document scanner'
          });
        }
        
        setError(null);
      } catch (err) {
        console.error('Error fetching projects:', err);
        setError('Failed to load project. Creating a test project instead.');
        
        // Create a temporary project object
        setProject({
          _id: 'test-project',
          name: 'Test Project',
          description: 'This is a test project for document scanner'
        });
      } finally {
        setLoading(false);
      }
    };
    
    fetchProject();
  }, [auth.token]);
  
  // Function to refresh documents after scanning
  const refreshDocuments = async () => {
    try {
      if (!project || project._id === 'test-project') return;
      
      const response = await axios.get(
        `${BASE_URL}/api/v1/documents/project/${project._id}`,
        {
          headers: {
            'Authorization': `Bearer ${auth.token}`
          }
        }
      );
      
      if (response.data.success && response.data.documents) {
        setScanResults(response.data.documents);
      }
    } catch (err) {
      console.error('Error fetching documents:', err);
    }
  };
  
  return (
    <>
      <PageTitle activeMenu="Document Scanner Test" motherMenu="Dashboard" />
      
      <div className="h-80">
        <Container>
          <Row>
            <Col lg={12}>
              <Card>
                <Card.Header>
                  <Card.Title>Test Document Scanner</Card.Title>
                </Card.Header>
                <Card.Body>
                  {error && (
                    <Alert variant="warning" className="mb-4">
                      {error}
                    </Alert>
                  )}
                  
                  <div className="text-center mb-5">
                    <div className="display-4 text-primary mb-4">
                      <FaMagic size={64} />
                    </div>
                    <h2 className="mb-4">Document Scanner Test</h2>
                    <p className="lead mb-4">
                      Test our advanced document scanning technology that can transform
                      your photos into professional-looking documents.
                    </p>
                    
                    <Button
                      size="lg"
                      variant="primary"
                      className="mt-3"
                      onClick={() => setShowScannerModal(true)}
                      disabled={loading}
                    >
                      <FaCamera className="me-2" /> Launch Document Scanner
                    </Button>
                  </div>
                  
                  <hr className="my-5" />
                  
                  {scanResults.length > 0 && (
                    <div className="scan-results mt-5">
                      <h4 className="mb-4">Scan Results</h4>
                      
                      <Row>
                        {scanResults.map((doc, index) => (
                          <Col md={4} key={doc._id || index} className="mb-4">
                            <Card className="h-100">
                              <Card.Body className="d-flex flex-column">
                                <div className="text-center mb-3">
                                  <FaFilePdf className="text-danger" size={48} />
                                </div>
                                <Card.Title>{doc.filename}</Card.Title>
                                <Card.Text className="text-muted mb-4">
                                  {doc.description || 'Scanned document'}
                                </Card.Text>
                                <div className="mt-auto text-center">
                                  <Button
                                    variant="outline-primary"
                                    href={doc.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    View Document
                                  </Button>
                                </div>
                              </Card.Body>
                            </Card>
                          </Col>
                        ))}
                      </Row>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </div>
      
      {/* Document Scanner Modal */}
      {project && (
        <DocumentScanner
          show={showScannerModal}
          onHide={() => setShowScannerModal(false)}
          project={project}
          refreshDocuments={refreshDocuments}
        />
      )}
    </>
  );
};

export default DocumentScannerTest;
