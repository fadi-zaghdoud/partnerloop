import React, { useState } from 'react';
import { Button, Card, Modal, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import { BASE_URL } from '../../../config';
import { FaMagic, FaFolderOpen, FaFolder } from 'react-icons/fa';
import './DocumentOrganizer.css';

/**
 * DocumentOrganizer Component
 * Provides an AI-powered organization feature that groups documents into logical folders
 */
const DocumentOrganizer = ({ projectId, token, onFolderSelect, onOrganizationComplete }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [folderStructure, setFolderStructure] = useState(null);
  const [showOrganizeModal, setShowOrganizeModal] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState(null);

  // Trigger the AI organization of documents
  const organizeDocuments = async (e) => {
    // Prevent default form submission behavior that might cause page reload
    if (e) e.preventDefault();
    
    setLoading(true);
    setError(null);
    
    try {
      // Fix the URL by ensuring we don't duplicate /api/v1/
      const apiUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/documents/project/${projectId}/organize-ai`
        : `${BASE_URL}/api/v1/documents/project/${projectId}/organize-ai`;
      
      console.log(`Organizing documents for project ID: ${projectId}`);
      
      const response = await axios.post(
        apiUrl,
        {},
        { 
          headers: { 
            Authorization: `Bearer ${token}` 
          },
          withCredentials: true 
        }
      );
      
      if (response.data.status === 'success') {
        console.log('Organization success - Raw response:', response.data);
        
        // Ensure folders exist in the response
        if (!response.data.data?.folders || response.data.data.folders.length === 0) {
          console.warn('No folders returned in the organization response');
          setError('No folders could be created from your documents. Try uploading more diverse documents.');
        } else {
          const folders = response.data.data.folders;
          console.log('Organization results received:', folders);
          console.log('Number of folders:', folders.length);
          
          // Log each folder for debugging
          folders.forEach((folder, index) => {
            console.log(`Folder ${index+1}: ${folder.name}, Documents: ${folder.documentIds?.length || 0}`);
          });
          
          setFolderStructure(folders);
          
          // Force the modal to stay open and console log debug info
          setTimeout(() => {
            console.log('Opening modal, folder structure state:', folders);
            setShowOrganizeModal(true);
            console.log('Modal should be open now, state:', { showModal: true, folderCount: folders.length });
          }, 100);
        }
        
        // Call the onOrganizationComplete callback to refresh documents
        if (onOrganizationComplete) {
          console.log('Calling onOrganizationComplete to refresh documents');
          onOrganizationComplete();
        }
      } else {
        setError('Failed to organize documents');
        console.error('API returned error status:', response.data);
      }
    } catch (err) {
      console.error('Error organizing documents:', err);
      setError(err.response?.data?.error || 'Failed to organize documents');
    } finally {
      setLoading(false);
    }
  };

  // Handle folder selection
  const handleFolderSelect = (folderName) => {
    console.log(`Selecting folder: ${folderName}`);
    setSelectedFolder(folderName);
    
    // Don't close the modal automatically - let the user decide when to close it
    // This prevents the instant page reload issue
    
    // We don't call onFolderSelect here - we'll call it only when "Apply Selection" is clicked
    // This ensures the modal stays open until the user explicitly applies the selection
  };

  // Prevent modal from closing automatically
  const handleModalClose = (e) => {
    // If we're loading, prevent closing the modal
    if (loading) return;
    
    // If we have folders and the modal is being closed without a selection,
    // ask the user if they're sure
    if (folderStructure && folderStructure.length > 0 && !selectedFolder) {
      if (window.confirm('Close without selecting a folder?')) {
        setShowOrganizeModal(false);
      }
    } else {
      setShowOrganizeModal(false);
    }
  };

  return (
    <>
      <Button 
        variant="outline-primary" 
        className="document-organizer-btn"
        onClick={(e) => {
          e.preventDefault(); // Prevent default button behavior
          e.stopPropagation(); // Stop event propagation
          organizeDocuments(e);
        }}
        disabled={loading}
      >
        <FaMagic className="me-2" />
        {loading ? (
          <>
            <Spinner animation="border" size="sm" className="me-2" />
            Organizing...
          </>
        ) : (
          'AI Organize'
        )}
      </Button>
      
      {/* Add a second button to browse folders if already organized */}
      {!loading && !showOrganizeModal && (
        <Button 
          variant="outline-success" 
          className="document-organizer-btn"
          onClick={(e) => {
            e.preventDefault(); 
            e.stopPropagation();
            setShowOrganizeModal(true);
          }}
        >
          <FaFolder className="me-2" /> Browse Folders
        </Button>
      )}

      {/* Organization Results Modal */}
      <Modal
        show={showOrganizeModal}
        onHide={handleModalClose}
        backdrop={loading ? 'static' : true}
        keyboard={!loading}
        size="lg"
        aria-labelledby="contained-modal-title-vcenter"
        centered
        className="document-organizer-modal"
      >
        <Modal.Header closeButton={!loading}>
          <Modal.Title id="contained-modal-title-vcenter">
            <FaFolderOpen className="me-2" /> AI Document Organization
          </Modal.Title>
          {loading && (
            <Spinner animation="border" size="sm" className="ms-2" />
          )}
        </Modal.Header>
        <Modal.Body>
          {loading && (
            <div className="text-center py-4">
              <Spinner animation="border" />
              <p className="mt-2">Analyzing and organizing your documents...</p>
            </div>
          )}
          
          {error && (
            <Alert variant="danger">{error}</Alert>
          )}
          
          {!loading && folderStructure && (
            <div className="folder-structure">
              {folderStructure.length > 0 ? (
                <>
                  <p className="mb-3">
                    Our AI has organized your documents into the following logical folders:
                  </p>
                  
                  <div className="folders-container">
                    {folderStructure.map((folder, index) => (
                      <Card 
                        key={index} 
                        className={`folder-card ${selectedFolder === folder.name ? 'selected' : ''}`}
                        onClick={() => handleFolderSelect(folder.name)}
                      >
                        <Card.Body>
                          <div className="d-flex justify-content-between">
                            <div className="folder-icon">
                              <FaFolder size={30} />
                            </div>
                            {selectedFolder === folder.name && (
                              <span className="badge bg-primary rounded-circle">✓</span>
                            )}
                          </div>
                          <h5>{folder.name}</h5>
                          <p className="folder-description">{folder.description}</p>
                          <div className="folder-stats">
                            <span>{folder.documentIds?.length || 0} document{folder.documentIds?.length !== 1 ? 's' : ''}</span>
                          </div>
                        </Card.Body>
                      </Card>
                    ))}
                  </div>
                  
                  <div className="mt-4">
                    <Alert variant="info">
                      <div className="d-flex align-items-center">
                        <div className="me-3">ℹ️</div>
                        <div>
                          <strong>How to use:</strong>
                          <ol className="mb-0 mt-1">
                            <li>Click on a folder to select it</li>
                            <li>Click "Apply Selection" to view documents in that folder</li>
                            <li>Or click "Close" to cancel</li>
                          </ol>
                        </div>
                      </div>
                    </Alert>
                  </div>
                </>
              ) : (
                <Alert variant="info">No logical folder structure could be created with the current documents.</Alert>
              )}
            </div>
          )}
          
          {!loading && !folderStructure && !error && (
            <p>Click the "AI Organize" button to organize your documents into logical folders.</p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button 
            variant="primary" 
            onClick={(e) => {
              // Prevent any default behavior
              e.preventDefault();
              e.stopPropagation();
              
              console.log(`Applying folder selection: ${selectedFolder}`);
              
              // Only close the modal if a folder is selected
              if (selectedFolder) {
                // Call onFolderSelect to update the parent component
                if (onFolderSelect) {
                  onFolderSelect(selectedFolder);
                }
                
                // Show a success message
                alert(`Folder filter applied: ${selectedFolder}`);
                
                // Close the modal
                setShowOrganizeModal(false);
              }
            }}
            disabled={!selectedFolder || loading}
          >
            Apply Selection
          </Button>
          <Button 
            variant="secondary" 
            onClick={handleModalClose}
            disabled={loading}
          >
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default DocumentOrganizer;
