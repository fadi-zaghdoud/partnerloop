import React, { useState, useRef } from 'react';
import { Card, Button, Form, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import { BASE_URL } from '../../../config';
import { useSelector } from 'react-redux';
import { FaUpload } from 'react-icons/fa';

const DocumentUploadTest = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const { auth } = useSelector(state => state.auth);
  
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setResult(null);
      setError(null);
    }
  };

  const handleTestUpload = async (e) => {
    e.preventDefault();
    
    if (!selectedFile) {
      setError('Please select a file to upload');
      return;
    }
    
    setUploading(true);
    setError(null);
    setResult(null);
    
    const formData = new FormData();
    formData.append('file', selectedFile);
    
    try {
      // Use the debug endpoint that doesn't require authentication
      const response = await axios.post(
        `${BASE_URL}/api/v1/documents/debug/upload-test`,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' }
        }
      );
      
      setResult({
        status: response.data.status,
        message: response.data.message,
        file: response.data.file
      });
      
    } catch (err) {
      console.error('Test upload error:', err);
      setError(`Upload failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleRealUpload = async (e) => {
    e.preventDefault();
    
    if (!selectedFile) {
      setError('Please select a file to upload');
      return;
    }
    
    setUploading(true);
    setError(null);
    setResult(null);
    
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('projectId', '507f1f77bcf86cd799439011'); // Test project ID
    formData.append('description', 'Test upload via debug tool');
    
    try {
      // Use the real document upload endpoint
      const response = await axios.post(
        `${BASE_URL}/api/v1/documents/upload`,
        formData,
        {
          headers: { 
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${auth.token}`
          },
          withCredentials: true
        }
      );
      
      setResult({
        status: 'success',
        message: 'Document uploaded successfully to the real endpoint',
        document: response.data.data.document
      });
      
    } catch (err) {
      console.error('Real upload error:', err);
      setError(`Real upload failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className="mb-4">
      <Card.Header>
        <h4 className="card-title">Document Upload Test Tool</h4>
        <small className="text-muted">Use this tool to test file uploads and identify issues</small>
      </Card.Header>
      <Card.Body>
        <Form>
          <Form.Group className="mb-3">
            <Form.Label>Select File to Test</Form.Label>
            <Form.Control 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileChange}
            />
            <Form.Text className="text-muted">
              Try uploading different file types to test compatibility
            </Form.Text>
          </Form.Group>
          
          {selectedFile && (
            <div className="mb-3">
              <h5>File Information:</h5>
              <p><strong>Name:</strong> {selectedFile.name}</p>
              <p><strong>Type:</strong> {selectedFile.type}</p>
              <p><strong>Size:</strong> {Math.round(selectedFile.size / 1024)} KB</p>
            </div>
          )}
          
          <div className="d-flex gap-2">
            <Button 
              variant="primary" 
              onClick={handleTestUpload}
              disabled={!selectedFile || uploading}
            >
              {uploading ? (
                <>
                  <Spinner as="span" animation="border" size="sm" role="status" className="me-2" />
                  Testing...
                </>
              ) : (
                <>
                  <FaUpload className="me-2" /> Test Upload (Debug Endpoint)
                </>
              )}
            </Button>
            
            <Button 
              variant="success" 
              onClick={handleRealUpload}
              disabled={!selectedFile || uploading}
            >
              {uploading ? (
                <>
                  <Spinner as="span" animation="border" size="sm" role="status" className="me-2" />
                  Uploading...
                </>
              ) : (
                <>
                  <FaUpload className="me-2" /> Test Real Upload
                </>
              )}
            </Button>
          </div>
        </Form>
        
        {error && (
          <Alert variant="danger" className="mt-3">
            <h5>Error:</h5>
            <p>{error}</p>
          </Alert>
        )}
        
        {result && (
          <Alert variant={result.status === 'success' ? 'success' : 'warning'} className="mt-3">
            <h5>Upload Result:</h5>
            <p>{result.message}</p>
            {result.file && (
              <div>
                <h6>File Details:</h6>
                <pre>{JSON.stringify(result.file, null, 2)}</pre>
              </div>
            )}
            {result.document && (
              <div>
                <h6>Document Details:</h6>
                <pre>{JSON.stringify(result.document, null, 2)}</pre>
              </div>
            )}
          </Alert>
        )}
      </Card.Body>
    </Card>
  );
};

export default DocumentUploadTest;
