import React, { useState, useEffect, useCallback } from 'react';
import { Modal, Button, Form, Alert, Spinner, Card, Row, Col } from 'react-bootstrap';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { BASE_URL } from '../../../config';
import axios from 'axios';
import swal from 'sweetalert';
import { useSelector } from 'react-redux';
import { 
  FaImage, FaFilePdf, FaPlus, FaTrashAlt, 
  FaArrowUp, FaArrowDown, FaFileUpload, FaUpload
} from 'react-icons/fa';
import './ImageToPdfConverter.css';

const ImageToPdfConverter = ({ show, onHide, project, refreshDocuments }) => {
  const [selectedImages, setSelectedImages] = useState([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const { auth } = useSelector(state => state.auth);
  
  // Reset state when modal is opened
  useEffect(() => {
    if (show) {
      setSelectedImages([]);
      setTitle('');
    }
  }, [show]);
  
  // Handle file input change for image uploads
  const handleFileChange = useCallback(async (event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    setUploadLoading(true);
    
    try {
      // Process each file
      const newImages = [];
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        // Verify it's an image
        if (!file.type.startsWith('image/')) {
          continue;
        }
        
        // Create a URL for preview
        const imageUrl = URL.createObjectURL(file);
        
        // Generate unique ID
        const imageId = `local-img-${Date.now()}-${i}`;
        
        newImages.push({
          _id: imageId,
          originalName: file.name,
          url: imageUrl,
          file: file, // Store the actual file object
          isLocal: true
        });
      }
      
      // Add to selected images
      setSelectedImages(prevImages => [...prevImages, ...newImages]);
      
      // Reset the file input
      event.target.value = '';
    } catch (err) {
      console.error('Error processing uploaded images:', err);
      swal('Error', 'Failed to process uploaded images', 'error');
    } finally {
      setUploadLoading(false);
    }
  }, []);
  
  // Function to remove an image from the selection
  const removeImageFromSelection = (imageId) => {
    // Find the image first to handle URL revocation for local images
    const imageToRemove = selectedImages.find(img => img._id === imageId);
    
    // If it's a local image, revoke the object URL to prevent memory leaks
    if (imageToRemove && imageToRemove.isLocal && imageToRemove.url) {
      URL.revokeObjectURL(imageToRemove.url);
    }
    
    setSelectedImages(selectedImages.filter(img => img._id !== imageId));
  };
  
  // Function to handle the reordering of selected images
  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(selectedImages);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setSelectedImages(items);
  };
  
  // Clean up object URLs on unmount or modal close
  useEffect(() => {
    return () => {
      // Revoke all local image URLs when component unmounts
      selectedImages.forEach(image => {
        if (image.isLocal && image.url) {
          URL.revokeObjectURL(image.url);
        }
      });
    };
  }, []);
  
  // Function to create PDF from selected images
  const createPdf = async () => {
    if (selectedImages.length === 0) {
      swal('Error', 'Please select at least one image', 'error');
      return;
    }
    
    try {
      setLoading(true);
      
      const pdfTitle = title.trim() || `Original-Images-to-PDF-${new Date().toISOString().slice(0, 10)}`;
      
      // Create a FormData object to send files
      const formData = new FormData();
      formData.append('title', pdfTitle);
      // Set document type to 'image' to keep original appearance (no document processing)
      formData.append('documentType', 'image'); 
      formData.append('processingMode', 'original');
      
      // Handle local and remote images differently
      for (let i = 0; i < selectedImages.length; i++) {
        const image = selectedImages[i];
        
        if (image.isLocal && image.file) {
          // For local images, append the actual file
          formData.append('images', image.file);
        } else {
          // For remote images (from project), append the URL
          formData.append('imageUrls', image.url);
        }
      }
      
      // Create the PDF using our backend API
      const createPdfUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/pdf/create-from-uploaded-images`
        : `${BASE_URL}/api/v1/pdf/create-from-uploaded-images`;
      
      const createResponse = await axios.post(
        createPdfUrl,
        formData,
        { 
          headers: { 
            Authorization: `Bearer ${auth.token}`,
            'Content-Type': 'multipart/form-data'
          },
          withCredentials: true 
        }
      );
      
      console.log('PDF creation response:', createResponse.data);
      
      if (createResponse.data.success) {
        // PDF created successfully, now save it to the project
        const document = createResponse.data.document;
        
        const savePdfUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/pdf/save-to-project`
          : `${BASE_URL}/api/v1/pdf/save-to-project`;
        
        const saveResponse = await axios.post(
          savePdfUrl,
          {
            projectId: project._id,
            document: document
          },
          { 
            headers: { 
              Authorization: `Bearer ${auth.token}`,
              'Content-Type': 'application/json'
            },
            withCredentials: true 
          }
        );
        
        if (saveResponse.data.success) {
          swal('Success', 'PDF created and saved to project successfully', 'success');
          
          // Reset the form
          setSelectedImages([]);
          setTitle('');
          
          // Close the modal and refresh documents
          onHide();
          if (refreshDocuments) refreshDocuments();
        }
      }
    } catch (err) {
      console.error('Error creating PDF from images:', err);
      swal('Error', err.response?.data?.message || 'Failed to create PDF', 'error');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Modal
      show={show}
      onHide={() => !loading && onHide()}
      size="lg"
      backdrop="static"
      keyboard={!loading}
      className="image-to-pdf-modal"
    >
      <Modal.Header closeButton={!loading}>
        <Modal.Title>
          <FaFilePdf className="me-2 text-danger" />
          Convert Images to PDF
          <div className="text-muted small mt-1">Images will be preserved exactly as they appear on your computer</div>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="mb-4">
          <div className="upload-area p-4 text-center bg-light rounded border border-dashed mb-3">
            <FaUpload size={32} className="text-primary mb-3" />
            <h5>Upload Images from Your Computer</h5>
            <p className="text-muted">Images will appear in the PDF exactly as they look on your computer</p>
            
            <Form.Group controlId="imageUpload">
              <div className="d-grid gap-2 mt-3">
                <label className="btn btn-primary" htmlFor="fileInput">
                  <FaFileUpload className="me-2" />
                  Select Images from Your Computer
                </label>
                <Form.Control
                  type="file"
                  id="fileInput"
                  className="d-none"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  disabled={loading || uploadLoading}
                />
              </div>
              <Form.Text className="text-muted">
                Supported formats: JPG, PNG, GIF, BMP, WEBP
              </Form.Text>
            </Form.Group>
          </div>
          
          <Form.Group className="mb-3">
            <Form.Label>PDF Title</Form.Label>
            <Form.Control
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter a title for your PDF (optional)"
              disabled={loading}
            />
            <Form.Text className="text-muted">
              This title will be used as the PDF filename.
            </Form.Text>
          </Form.Group>
        </div>
        
        <div className="selected-images-section">
          <h5 className="mb-3">Selected Images</h5>
          {uploadLoading && (
            <div className="position-absolute w-100 h-100 bg-white bg-opacity-75 d-flex justify-content-center align-items-center" 
                style={{ top: 0, left: 0, zIndex: 10 }}>
              <Spinner animation="border" variant="primary" />
              <span className="ms-2">Processing images...</span>
            </div>
          )}
          
          {selectedImages.length === 0 ? (
            <div className="text-center p-4 bg-light rounded">
              <FaImage size={40} className="text-muted mb-3" />
              <p className="text-muted">No images selected yet. Upload images using the button above.</p>
            </div>
          ) : (
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="selected-images">
                {(provided) => (
                  <div
                    className="selected-images-list"
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                  >
                    {selectedImages.map((image, index) => (
                      <Draggable key={image._id} draggableId={image._id} index={index}>
                        {(provided) => (
                          <div
                            className="selected-image-item"
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                          >
                            <div className="selected-image-preview">
                              <img src={image.url} alt={image.originalName} />
                              <span className="image-order">{index + 1}</span>
                            </div>
                            <div className="selected-image-info">
                              <div className="selected-image-name">{image.originalName}</div>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => removeImageFromSelection(image._id)}
                                className="remove-image-btn"
                              >
                                <FaTrashAlt />
                              </Button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          )}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <div className="d-flex justify-content-between w-100">
          <div>
            <span className="me-3">
              {selectedImages.length} image{selectedImages.length !== 1 ? 's' : ''} selected
            </span>
            {selectedImages.length > 0 && (
              <Button 
                variant="outline-danger" 
                size="sm"
                onClick={() => {
                  // Revoke all object URLs before clearing
                  selectedImages.forEach(img => {
                    if (img.isLocal && img.url) {
                      URL.revokeObjectURL(img.url);
                    }
                  });
                  setSelectedImages([]);
                }}
                disabled={loading}
              >
                <FaTrashAlt className="me-1" /> Clear All
              </Button>
            )}
          </div>
          <div>
            <Button
              variant="secondary"
              onClick={onHide}
              disabled={loading}
              className="me-2"
            >
              Cancel
            </Button>
            <Button
              variant="success"
              onClick={createPdf}
              disabled={loading || selectedImages.length === 0}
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
                  Creating PDF...
                </>
              ) : (
                <>
                  <FaFilePdf className="me-2" /> Create PDF
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default ImageToPdfConverter;
