import React, { useState, useRef } from 'react';
import { Modal, Button, Form, Alert, Spinner, Row, Col, Image } from 'react-bootstrap';
import { FaFilePdf, FaFileImage, FaTrash, FaUpload, FaCrop, FaEdit, FaMagic } from 'react-icons/fa';
import axios from 'axios';
import { BASE_URL } from '../../../config';
import { useSelector } from 'react-redux';
import swal from 'sweetalert';
import ImageEditor from './ImageEditor';

// FastAPI backend URL for document scanning
const DOCUMENT_SCANNER_API = 'http://localhost:8000';

/**
 * A component that allows users to scan documents using the advanced
 * Python-based document scanner API to create digital-looking PDFs
 */
const DocumentScanner = ({ show, onHide, project, refreshDocuments }) => {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [processingMode, setProcessingMode] = useState('document'); // document, text, or photo
  const [outputType, setOutputType] = useState('digital'); // digital or scan
  const [editingFile, setEditingFile] = useState(null); // Currently being edited file
  const [editingFileIndex, setEditingFileIndex] = useState(null); // Index of the file being edited
  const [showEditor, setShowEditor] = useState(false); // Controls visibility of the editor
  const [processedImages, setProcessedImages] = useState([]); // Store processed images from FastAPI
  const [processingFile, setProcessingFile] = useState(null); // Currently processing file
  const [showProcessedPreview, setShowProcessedPreview] = useState(false); // Show processed images preview
  
  const fileInputRef = useRef(null);
  const { auth } = useSelector(state => state.auth);
  
  // Handle file selection
  const handleFileSelect = (e) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      // Check if they're images
      const validFiles = filesArray.filter(file => file.type.startsWith('image/'));
      
      if (validFiles.length !== filesArray.length) {
        setError('Only image files are allowed');
        return;
      }
      
      // Add selected files
      setSelectedFiles([...selectedFiles, ...validFiles]);
      setError(null);
      
      // Auto-process files with Python scanner
      validFiles.forEach(file => processFileWithPythonScanner(file));
    }
  };
  
  // Process file with Python FastAPI scanner
  const processFileWithPythonScanner = async (file) => {
    try {
      setProcessingFile(file.name);
      const formData = new FormData();
      formData.append('file', file);
      
      // Call Python scanner API
      const response = await axios.post(`${DOCUMENT_SCANNER_API}/scan/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      if (response.data.success) {
        // Use new API fields: processed_image_base64, debug_image_base64, and fallback to Cloudinary URLs
        setProcessedImages(prev => [...prev, {
          originalFile: file,
          processedImage: response.data.processed_image_base64
            ? `data:image/jpeg;base64,${response.data.processed_image_base64}`
            : response.data.processed_image_url || '',
          debugImage: response.data.debug_image_base64
            ? `data:image/jpeg;base64,${response.data.debug_image_base64}`
            : response.data.debug_image_url || '',
          id: response.data.id
        }]);
      } else {
        console.error('Error processing image:', response.data.error);
        setError(`Error processing ${file.name}: ${response.data.error}`);
      }
    } catch (err) {
      console.error('Error calling Python scanner API:', err);
      setError(`Error processing ${file.name}. Is the Python API running?`);
    } finally {
      setProcessingFile(null);
    }
  };
  
  // Handle file removal
  const handleRemoveFile = (index) => {
    const newFiles = [...selectedFiles];
    newFiles.splice(index, 1);
    setSelectedFiles(newFiles);
    
    // Also remove processed image if exists
    const newProcessedImages = [...processedImages];
    const matchingProcessedIndex = newProcessedImages.findIndex(
      img => img.originalFile.name === selectedFiles[index].name
    );
    if (matchingProcessedIndex !== -1) {
      newProcessedImages.splice(matchingProcessedIndex, 1);
      setProcessedImages(newProcessedImages);
    }
  };
  
  // Clear all selected files
  const handleClearFiles = () => {
    setSelectedFiles([]);
    setProcessedImages([]);
  };
  
  // Start editing a file (crop & rotate)
  const handleEditFile = (file, index) => {
    setEditingFile(file);
    setEditingFileIndex(index);
    setShowEditor(true);
  };
  
  // Save edited file
  const handleSaveEditedFile = (editedFile) => {
    const newFiles = [...selectedFiles];
    newFiles[editingFileIndex] = editedFile;
    setSelectedFiles(newFiles);
    setShowEditor(false);
    setEditingFile(null);
    setEditingFileIndex(null);
  };
  
  // Cancel editing
  const handleCancelEdit = () => {
    setShowEditor(false);
    setEditingFile(null);
    setEditingFileIndex(null);
  };
  
  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (selectedFiles.length === 0) {
      setError('Please select at least one image file');
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      // Create FormData with the processed images instead of original files
      const formData = new FormData();
      
      // Use processed images if available, otherwise use originals
      for (const file of selectedFiles) {
        const processedImageData = processedImages.find(img => img.originalFile.name === file.name);
        
        if (processedImageData) {
          // Convert base64 to blob
          const base64Response = await fetch(processedImageData.processedImage);
          const blob = await base64Response.blob();
          
          // Create a file from the blob with original filename but processed content
          const processedFile = new File(
            [blob], 
            file.name.replace(/\.[^/.]+$/, "") + "_processed.jpg",
            { type: "image/jpeg" }
          );
          
          formData.append('images', processedFile);
        } else {
          // Use original file if processing failed or not completed
          formData.append('images', file);
        }
      }
      
      // Add other form fields
      formData.append('title', title || `Digital Document ${new Date().toLocaleDateString()}`);
      formData.append('processingMode', processingMode);
      formData.append('usedPythonScanner', 'true'); // Flag to indicate Python scanner was used
      
      // Determine which API endpoint to use based on the selected output type
      let apiUrl;
      
      if (outputType === 'digital') {
        // Use the digital document API that creates a new PDF from scratch
        apiUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/pdf/create-searchable-pdf`
          : `${BASE_URL}/api/v1/pdf/create-searchable-pdf`;
      } else if (outputType === 'exam') {
        // Use the exam document API for exam formatting
        apiUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/pdf/create-exam-document`
          : `${BASE_URL}/api/v1/pdf/create-exam-document`;
      } else {
        // Use the enhanced scan API
        apiUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/pdf/create-from-uploaded-images`
          : `${BASE_URL}/api/v1/pdf/create-from-uploaded-images`;
      }
      
      // Make the API request
      const response = await axios.post(apiUrl, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${auth.token}`
        },
        withCredentials: true
      });
      
      if (response.data.success) {
        // PDF created successfully, now save it to the project
        const document = response.data.document;
        
        const savePdfUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/pdf/save-to-project`
          : `${BASE_URL}/api/v1/pdf/save-to-project`;
        
        const saveResponse = await axios.post(savePdfUrl, {
          projectId: project._id,
          document: document
        }, {
          headers: {
            'Authorization': `Bearer ${auth.token}`,
            'Content-Type': 'application/json'
          },
          withCredentials: true
        });
        
        if (saveResponse.data.success) {
          // Show success message
          swal('Success', 'Document processed with Python scanner and saved successfully!', 'success');
          
          // Reset the form
          setSelectedFiles([]);
          setProcessedImages([]);
          setTitle('');
          
          // Close the modal and refresh documents
          onHide();
          if (refreshDocuments) refreshDocuments();
        }
      }
    } catch (err) {
      console.error('Error creating document:', err);
      setError(err.response?.data?.message || 'Failed to create document');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Modal 
      show={show} 
      onHide={!loading && onHide} 
      size="lg" 
      backdrop="static"
      keyboard={!loading}
      className="document-scanner-modal"
    >
      <Modal.Header closeButton={!loading}>
        <Modal.Title>
          <FaFilePdf className="me-2 text-danger" />
          Document Scanner
        </Modal.Title>
      </Modal.Header>
      
      <Modal.Body>
        {showEditor && editingFile ? (
          <ImageEditor 
            imageUrl={editingFile}
            onSave={handleSaveEditedFile}
            onCancel={handleCancelEdit}
          />
        ) : (
          <Form onSubmit={handleSubmit}>
            {error && (
              <Alert variant="danger" dismissible onClose={() => setError(null)}>
                {error}
              </Alert>
            )}
          
          <Form.Group className="mb-4">
            <Form.Label>Document Title</Form.Label>
            <Form.Control
              type="text"
              placeholder="Enter document title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={loading}
            />
            <Form.Text className="text-muted">
              This will be used as the PDF filename.
            </Form.Text>
          </Form.Group>
          
          <Form.Group className="mb-4">
            <Form.Label>Output Type</Form.Label>
            <div>
              <Form.Check
                type="radio"
                id="digital-document"
                name="outputType"
                label="Digital Document (looks like created on a computer)"
                checked={outputType === 'digital'}
                onChange={() => setOutputType('digital')}
                disabled={loading}
                className="mb-2"
              />
              <Form.Check
                type="radio"
                id="exam-document"
                name="outputType"
                label="Exam Document (specialized for exam papers)"
                checked={outputType === 'exam'}
                onChange={() => setOutputType('exam')}
                disabled={loading}
                className="mb-2"
              />
              <Form.Check
                type="radio"
                id="enhanced-scan"
                name="outputType"
                label="Enhanced Scan (keeps original look but improved)"
                checked={outputType === 'scan'}
                onChange={() => setOutputType('scan')}
                disabled={loading}
              />
            </div>
            <Form.Text className="text-muted">
              <strong>Recommended:</strong> "Enhanced Scan" works best for most documents and photos. 
              Use "Digital Document" only for typed text that needs OCR. The scanner now automatically removes backgrounds and centers documents.
            </Form.Text>
          </Form.Group>
          
          <Form.Group className="mb-4">
            <Form.Label>Processing Mode</Form.Label>
            <Form.Select
              value={processingMode}
              onChange={(e) => setProcessingMode(e.target.value)}
              disabled={loading}
            >
              <option value="document">Document (optimized for text)</option>
              <option value="text">Text (grayscale with better contrast)</option>
              <option value="photo">Photo (color preservation)</option>
            </Form.Select>
            <Form.Text className="text-muted">
              Determines how images are processed before OCR and PDF creation. All modes now include automatic background removal and document centering for better results.
            </Form.Text>
          </Form.Group>
          
          <div className="file-upload-section mb-4">
            <div className="upload-area p-4 bg-light rounded text-center">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*"
                multiple
                className="d-none"
                disabled={loading}
              />
              
              <FaFileImage size={40} className="text-primary mb-3" />
              <h5>Upload Document Images</h5>
              <p className="text-muted">Click to select files or drag and drop</p>
              
              <Button
                variant="outline-primary"
                onClick={() => fileInputRef.current.click()}
                disabled={loading}
              >
                <FaUpload className="me-2" />
                Select Files
              </Button>
            </div>
          </div>
          
          {selectedFiles.length > 0 && (
            <div className="selected-files-section mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="m-0">Selected Files ({selectedFiles.length})</h5>
                <div>
                  <Button
                    variant={showProcessedPreview ? "primary" : "outline-primary"}
                    size="sm"
                    className="me-2"
                    onClick={() => setShowProcessedPreview(!showProcessedPreview)}
                    disabled={processedImages.length === 0}
                  >
                    <FaMagic className="me-1" /> 
                    {showProcessedPreview ? "Hide Processed" : "Show Processed"}
                  </Button>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    onClick={handleClearFiles}
                    disabled={loading}
                  >
                    Clear All
                  </Button>
                </div>
              </div>
              
              <div className="selected-files-list">
                {selectedFiles.map((file, index) => {
                  // Find corresponding processed image if available
                  const processedImage = processedImages.find(img => img.originalFile.name === file.name);
                  const isProcessed = !!processedImage;
                  const isCurrentlyProcessing = processingFile === file.name;
                  
                  return (
                    <div key={index} className={`selected-file-item p-2 mb-3 rounded d-flex ${isProcessed ? 'bg-light-success' : 'bg-light'}`}>
                      <div className="file-preview me-3">
                        {showProcessedPreview && isProcessed ? (
                          <Image 
                            src={processedImage.processedImage} 
                            thumbnail 
                            style={{ maxHeight: '80px', maxWidth: '80px' }} 
                          />
                        ) : (
                          <FaFileImage className="text-primary" size={30} />
                        )}
                      </div>
                      <div className="file-info flex-grow-1">
                        <div className="file-name text-truncate">{file.name}</div>
                        <small className="text-muted">
                          {(file.size / 1024).toFixed(2)} KB
                        </small>
                        {isCurrentlyProcessing && (
                          <div className="mt-1">
                            <Spinner size="sm" animation="border" className="me-1" />
                            <small>Processing with Python scanner...</small>
                          </div>
                        )}
                        {isProcessed && (
                          <div className="mt-1 text-success">
                            <small>✓ Processed with Python scanner</small>
                          </div>
                        )}
                      </div>
                      <div className="file-actions d-flex">
                        {isProcessed && (
                          <Button
                            variant="link"
                            className="text-success p-0 me-3"
                            onClick={() => window.open(processedImage.processedImage, '_blank')}
                            title="View processed image"
                          >
                            <FaMagic />
                          </Button>
                        )}
                        <Button
                          variant="link"
                          className="text-primary p-0 me-3"
                          onClick={() => handleEditFile(file, index)}
                          disabled={loading || isCurrentlyProcessing}
                          title="Edit image (rotate & crop)"
                        >
                          <FaCrop />
                        </Button>
                        <Button
                          variant="link"
                          className="text-danger p-0"
                          onClick={() => handleRemoveFile(index)}
                          disabled={loading || isCurrentlyProcessing}
                          title="Remove file"
                        >
                          <FaTrash />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {/* Add section to show before/after comparison */}
              {showProcessedPreview && processedImages.length > 0 && (
                <div className="before-after-preview mt-4">
                  <h5 className="mb-3">Before/After Comparison</h5>
                  <Row className="g-3">
                    {processedImages.map((img, index) => (
                      <Col lg={6} key={index} className="mb-3">
                        <div className="comparison-card border rounded p-3">
                          <h6>{img.originalFile.name}</h6>
                          <Row>
                            <Col sm={6}>
                              <div className="text-center mb-2">
                                <small className="text-muted">Original</small>
                              </div>
                              <div className="image-preview bg-light p-2 rounded">
                                {/* Show original image */}
                                <Image 
                                  src={img.debugImage} 
                                  fluid 
                                  className="border"
                                />
                              </div>
                            </Col>
                            <Col sm={6}>
                              <div className="text-center mb-2">
                                <small className="text-muted">Processed</small>
                              </div>
                              <div className="image-preview bg-light p-2 rounded">
                                {/* Show processed image */}
                                <Image 
                                  src={img.processedImage} 
                                  fluid 
                                  className="border"
                                />
                              </div>
                            </Col>
                          </Row>
                        </div>
                      </Col>
                    ))}
                  </Row>
                </div>
              )}
            </div>
          )}
        </Form>
        )}
      </Modal.Body>
      
      <Modal.Footer>
        {!showEditor && (
          <>
            <div className="text-start me-auto">
              <small className="text-muted">
                <FaMagic className="me-1" />
                Using Python-powered document scanner
              </small>
            </div>
            <Button 
              variant="secondary" 
              onClick={onHide} 
              disabled={loading}
            >
              Cancel
            </Button>
            <Button 
              variant="success" 
              onClick={handleSubmit} 
              disabled={loading || selectedFiles.length === 0}
            >
              {loading ? (
                <>
                  <Spinner 
                    as="span" 
                    animation="border" 
                    size="sm" 
                    role="status" 
                    aria-hidden="true" 
                    className="me-2" 
                  />
                  Processing...
                </>
              ) : (
                <>
                  <FaFilePdf className="me-2" />
                  Create Document with Python Scanner
                </>
              )}
            </Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  );
};

export default DocumentScanner;
