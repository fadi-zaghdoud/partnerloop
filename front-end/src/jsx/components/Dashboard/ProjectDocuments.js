import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, Row, Col, Tabs, Tab, Button, Modal, Form, Alert, Spinner, Badge, InputGroup, Dropdown } from 'react-bootstrap';
import { BASE_URL } from '../../../config';
import axios from 'axios';
import swal from 'sweetalert';
import './ProjectDocuments.css';
import './DocumentSummary.css';
import { useSelector } from 'react-redux';
import DocumentViewer from './DocumentViewer';
import ImageToPdfConverter from './ImageToPdfConverter';
import DocumentScanner from './DocumentScanner';
import { useDropzone } from 'react-dropzone';
import DocumentTags from '../Documents/DocumentTags';
import RelatedDocuments from '../Documents/RelatedDocuments';
import DocumentOrganizer from '../Documents/DocumentOrganizer';

// Icons for different document types
import { 
  FaImage, FaVideo, FaFilePdf, FaFileWord, FaFileExcel, 
  FaFilePowerpoint, FaFileAudio, FaFile, FaUpload, FaTrashAlt, 
  FaDownload, FaEye, FaInfoCircle, FaCloudUploadAlt, FaObjectGroup,
  FaQrcode, FaScan, FaMagic, FaFolder, FaFolderOpen, FaSearch,
  FaFilter, FaSort, FaCalendarAlt, FaUser, FaTag, FaTimes, FaSortAmountDown,
  FaSortAmountUp, FaFileAlt, FaCheckSquare, FaClock
} from 'react-icons/fa';

const DocumentTypeIcons = {
  IMAGE: <FaImage className="doc-icon" />,
  VIDEO: <FaVideo className="doc-icon" />,
  PDF: <FaFilePdf className="doc-icon" />,
  WORD: <FaFileWord className="doc-icon" />,
  EXCEL: <FaFileExcel className="doc-icon" />,
  POWERPOINT: <FaFilePowerpoint className="doc-icon" />,
  AUDIO: <FaFileAudio className="doc-icon" />,
  OTHER: <FaFile className="doc-icon" />
};

const ProjectDocuments = ({ project, currentUser }) => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileDescription, setFileDescription] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [showDocumentViewer, setShowDocumentViewer] = useState(false);
  const [documentToView, setDocumentToView] = useState(null);
  const [showImageToPdfModal, setShowImageToPdfModal] = useState(false);
  const [showDocumentScannerModal, setShowDocumentScannerModal] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [analyzingDocument, setAnalyzingDocument] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState(null);
  
  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    documentTypes: [],
    dateRange: { start: null, end: null },
    sizeRange: { min: null, max: null },
    uploaders: [],
    tags: [],
    withSummary: false
  });
  const [sortConfig, setSortConfig] = useState({
    field: 'createdAt',
    direction: 'desc'
  });
  
  const { auth } = useSelector(state => state.auth);

  const fileInputRef = useRef(null);

  // Check user permissions
  const isAdmin = currentUser?.userType === 'ADMIN';
  const isInternal = currentUser?.userType === 'INTERNAL';
  const isProjectCreator = currentUser?._id === project?.createdBy;
  const isProjectMember = project?.members?.some(member => member._id === currentUser?._id);
  
  // Can upload if admin, internal, or project member
  const canUpload = isAdmin || isInternal || isProjectMember;
  
  // Can delete if admin or (internal and document uploader)
  const canDelete = (doc) => {
    if (isAdmin) return true;
    if (isInternal && doc.uploadedBy._id === currentUser?._id) return true;
    if (isProjectCreator) return true;
    return false;
  };

  // Add effect for document body class when dragging files
  useEffect(() => {
    const handleDragOver = (event) => {
      event.preventDefault();
      document.body.classList.add('drag-active');
    };
    
    const handleDragLeave = (event) => {
      if (!event.relatedTarget || document.body.contains(event.relatedTarget)) {
        document.body.classList.remove('drag-active');
      }
    };
    
    const handleDrop = () => {
      document.body.classList.remove('drag-active');
    };
    
    // Add global drag handlers
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    
    // Clean up
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
      document.body.classList.remove('drag-active');
    };
  }, []);

  // Reset file error when modal is closed
  useEffect(() => {
    if (!showUploadModal) {
      setFileError(null);
    }
  }, [showUploadModal]);

  // Load documents
  const fetchDocuments = async () => {
    if (!project?._id) return;
    
    setLoading(true);
    setError(null);
    
    // Fix the URL by ensuring we don't duplicate /api/v1/
    const apiUrl = BASE_URL.includes('/api/v1') 
      ? `${BASE_URL}/documents/project/${project._id}`
      : `${BASE_URL}/api/v1/documents/project/${project._id}`;
    
    try {
      console.log(`Fetching documents from: ${apiUrl}`);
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
        const docs = response.data.data.documents || [];
        console.log('Documents loaded successfully:', docs);
        
        // Check if documents have aiFolder property
        const foldersFound = docs.filter(doc => doc.aiFolder).length;
        console.log(`Documents with AI folder assignments: ${foldersFound} of ${docs.length}`);
        
        // Log each folder assignment for debugging
        if (foldersFound > 0) {
          const folderMap = {};
          docs.forEach(doc => {
            if (doc.aiFolder) {
              folderMap[doc.aiFolder] = folderMap[doc.aiFolder] || [];
              folderMap[doc.aiFolder].push({
                id: doc._id,
                name: doc.originalName,
                type: doc.documentType
              });
            }
          });
          console.log('AI Folder assignments:', folderMap);
        }
        
        // Check document types
        const docTypes = {};
        docs.forEach(doc => {
          const type = doc.documentType || 'undefined';
          docTypes[type] = (docTypes[type] || 0) + 1;
        });
        console.log('Document types from API:', docTypes);
        
        setDocuments(docs);
      }
    } catch (err) {
      console.error('Error fetching documents:', err);
      // More detailed error logging
      console.error('Error details:', {
        message: err.message,
        endpoint: BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/documents/project/${project._id}`
          : `${BASE_URL}/api/v1/documents/project/${project._id}`,
        status: err.response?.status,
        statusText: err.response?.statusText,
        responseData: err.response?.data
      });
      setError(`Failed to load project documents: ${err.response?.status} ${err.response?.statusText}`);
    } finally {
      setLoading(false);
    }
  };
  
  // Load documents on component mount or when project changes
  useEffect(() => {
    if (project?._id) {
      fetchDocuments();
    }
  }, [project?._id]);

  // Advanced search and filter function
  const filterAndSortDocuments = () => {
    return documents.filter(doc => {
      // 1. Apply folder filter if selected
      if (selectedFolder) {
        // Special handling for "Unorganized" folder
        if (selectedFolder === 'Unorganized') {
          // Only include documents with no folder assignment
          if (doc.aiFolder) {
            return false;
          }
        } else {
          // Case insensitive comparison and handle undefined/null values
          const docFolder = (doc.aiFolder || "").toLowerCase();
          const targetFolder = selectedFolder.toLowerCase();
          
          if (docFolder !== targetFolder) {
            return false;
          }
        }
      }
      
      // 2. Apply document type filter from tabs
      if (activeTab !== 'all' && 
          (!doc.documentType || doc.documentType.toLowerCase() !== activeTab.toLowerCase())) {
        return false;
      }
      
      // 3. Apply search query if present
      if (searchQuery && searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase().trim();
        const docName = (doc.originalName || '').toLowerCase();
        const docDescription = (doc.description || '').toLowerCase();
        const docFolder = (doc.aiFolder || '').toLowerCase();
        const docTags = doc.tags && doc.tags.length ? 
          doc.tags.map(tag => typeof tag === 'object' ? tag.name.toLowerCase() : tag.toLowerCase()) : 
          [];
        const docSummary = (doc.summary || '').toLowerCase();
        
        // Search in multiple fields
        const searchMatches = 
          docName.includes(query) || 
          docDescription.includes(query) || 
          docFolder.includes(query) || 
          docTags.some(tag => tag.includes(query)) ||
          docSummary.includes(query);
          
        if (!searchMatches) {
          return false;
        }
      }
      
      // 4. Apply advanced filters if enabled
      if (showFilters) {
        // Filter by document types
        if (filters.documentTypes.length > 0 && 
            !filters.documentTypes.includes(doc.documentType)) {
          return false;
        }
        
        // Filter by date range
        if (filters.dateRange.start && 
            new Date(doc.createdAt) < new Date(filters.dateRange.start)) {
          return false;
        }
        
        if (filters.dateRange.end && 
            new Date(doc.createdAt) > new Date(filters.dateRange.end)) {
          return false;
        }
        
        // Filter by size range
        if (filters.sizeRange.min && doc.size < filters.sizeRange.min) {
          return false;
        }
        
        if (filters.sizeRange.max && doc.size > filters.sizeRange.max) {
          return false;
        }
        
        // Filter by uploaders
        if (filters.uploaders.length > 0 && 
            !filters.uploaders.includes(doc.uploadedBy?._id)) {
          return false;
        }
        
        // Filter by tags
        if (filters.tags.length > 0) {
          const docTagIds = doc.tags ? 
            doc.tags.map(tag => typeof tag === 'object' ? tag._id : tag) : 
            [];
            
          if (!filters.tags.some(tagId => docTagIds.includes(tagId))) {
            return false;
          }
        }
        
        // Filter by having summary
        if (filters.withSummary && !doc.summary) {
          return false;
        }
      }
      
      // Document passed all filters
      return true;
    }).sort((a, b) => {
      // Apply sorting
      const { field, direction } = sortConfig;
      const multiplier = direction === 'asc' ? 1 : -1;
      
      // Handle different field types
      switch(field) {
        case 'name':
          return multiplier * (a.originalName || '').localeCompare(b.originalName || '');
        case 'size':
          return multiplier * (a.size - b.size);
        case 'type':
          return multiplier * (a.documentType || '').localeCompare(b.documentType || '');
        case 'uploader':
          const aName = `${a.uploadedBy?.firstName || ''} ${a.uploadedBy?.lastName || ''}`;
          const bName = `${b.uploadedBy?.firstName || ''} ${b.uploadedBy?.lastName || ''}`;
          return multiplier * aName.localeCompare(bName);
        case 'createdAt':
        default:
          return multiplier * (new Date(a.createdAt) - new Date(b.createdAt));
      }
    });
  };
  
  // Generate filtered and sorted documents
  const filteredDocuments = filterAndSortDocuments();
  
  // Debug logging for document filtering
  useEffect(() => {
    if (documents.length > 0) {
      console.log(`Total documents: ${documents.length}`);
      console.log(`Current activeTab: ${activeTab}`);
      console.log(`Selected folder: ${selectedFolder || 'None'}`);
      console.log(`Filtered documents: ${filteredDocuments.length}`);
      
      // Log document types for debugging
      const docTypes = {};
      documents.forEach(doc => {
        const type = doc.documentType || 'undefined';
        docTypes[type] = (docTypes[type] || 0) + 1;
      });
      console.log('Document types:', docTypes);
      
      // Log folder info for debugging
      const folderCounts = {};
      documents.forEach(doc => {
        const folder = doc.aiFolder || 'No Folder';
        folderCounts[folder] = (folderCounts[folder] || 0) + 1;
      });
      console.log('Document folders:', folderCounts);
    }
  }, [documents, activeTab, selectedFolder, filteredDocuments.length]);

  // Maximum file size in bytes (20MB)
  const MAX_FILE_SIZE = 20 * 1024 * 1024;
  const [fileError, setFileError] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Handle file drop
  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles && acceptedFiles[0]) {
      const file = acceptedFiles[0];
      
      // Check file size
      if (file.size > MAX_FILE_SIZE) {
        setFileError(`File size exceeds the 20MB limit. Selected file is ${formatFileSize(file.size)}`);
        setSelectedFile(null);
      } else {
        setFileError(null);
        setSelectedFile(file);
      }
    }
  }, []);

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    isDragAccept,
    isDragReject
  } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: MAX_FILE_SIZE,
    onDropRejected: (rejections) => {
      if (rejections[0]?.errors[0]?.code === 'file-too-large') {
        setFileError(`File size exceeds the 20MB limit. Selected file is ${formatFileSize(rejections[0].file.size)}`);
      } else {
        setFileError('File upload rejected. Please try again with a valid file.');
      }
    }
  });

  // Legacy file input handler for backward compatibility
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Check file size
      if (file.size > MAX_FILE_SIZE) {
        setFileError(`File size exceeds the 20MB limit. Selected file is ${formatFileSize(file.size)}`);
        setSelectedFile(null);
      } else {
        setFileError(null);
        setSelectedFile(file);
      }
    }
  };

  // Handle file upload
  const handleUpload = async (e) => {
    e.preventDefault();
    
    if (!selectedFile) {
      return swal('Error', 'Please select a file to upload', 'error');
    }
    
    if (selectedFile.size > MAX_FILE_SIZE) {
      return swal('Error', 'File size exceeds the 20MB limit', 'error');
    }
    
    setUploadingFile(true);
    setUploadProgress(0);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('projectId', project._id);
    formData.append('description', fileDescription);
    
    try {
      // Fix the URL by ensuring we don't duplicate /api/v1/
      const apiUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/documents/upload`
        : `${BASE_URL}/api/v1/documents/upload`;
      
      console.log('Uploading document to:', apiUrl);
      console.log('Project ID:', project._id);
      
      const response = await axios.post(
        apiUrl,
        formData,
        {
          headers: { 
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${auth.token}`
          },
          withCredentials: true,
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percentCompleted);
          }
        }
      );
      
      console.log('Upload response:', response.data);
      
      if (response.data.status === 'success') {
        setDocuments([...documents, response.data.data.document]);
        setSelectedFile(null);
        setFileDescription('');
        setShowUploadModal(false);
        setFileError(null);
        swal('Success', 'Document uploaded successfully', 'success');
        
        // Reload documents
        try {
          // Fix the URL by ensuring we don't duplicate /api/v1/
          const apiUrl = BASE_URL.includes('/api/v1') 
            ? `${BASE_URL}/documents/project/${project._id}`
            : `${BASE_URL}/api/v1/documents/project/${project._id}`;
            
          const docsResponse = await axios.get(
            apiUrl,
            { 
              headers: { 
                Authorization: `Bearer ${auth.token}` 
              },
              withCredentials: true 
            }
          );
          
          if (docsResponse.data.status === 'success') {
            setDocuments(docsResponse.data.data.documents || []);
          }
        } catch (fetchErr) {
          console.log('Error refreshing documents:', fetchErr);
          // Continue with uploaded document in state
        }
      }
    } catch (err) {
      console.error('Error uploading document:', err);
      const errorDetails = {
        message: err.message,
        status: err.response?.status,
        data: err.response?.data
      };
      console.error('Error details:', errorDetails);
      swal('Error', err.response?.data?.error || 'Failed to upload document', 'error');
    } finally {
      setUploadingFile(false);
      setUploadProgress(0);
    }
  };

  // Handle document deletion
  const handleDeleteDocument = async (documentId) => {
    try {
      const willDelete = await swal({
        title: 'Are you sure?',
        text: 'Once deleted, you will not be able to recover this document!',
        icon: 'warning',
        buttons: true,
        dangerMode: true,
      });
      
      if (willDelete) {
        // Fix the URL by ensuring we don't duplicate /api/v1/
        const apiUrl = BASE_URL.includes('/api/v1') 
          ? `${BASE_URL}/documents/project/${project._id}/document/${documentId}`
          : `${BASE_URL}/api/v1/documents/project/${project._id}/document/${documentId}`;
          
        await axios.delete(
          apiUrl,
          { 
            headers: { 
              Authorization: `Bearer ${auth.token}` 
            },
            withCredentials: true 
          }
        );
        
        setDocuments(documents.filter(doc => doc._id !== documentId));
        swal('Document has been deleted', {
          icon: 'success',
        });
      }
    } catch (err) {
      console.error('Error deleting document:', err);
      swal('Error', err.response?.data?.error || 'Failed to delete document', 'error');
    }
  };

  // View document details
  const handleViewDocument = async (document) => {
    try {
      // Fix the URL by ensuring we don't duplicate /api/v1/
      const apiUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/documents/project/${project._id}/document/${document._id}`
        : `${BASE_URL}/api/v1/documents/project/${project._id}/document/${document._id}`;
        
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
        setSelectedDocument(response.data.data.document);
        setShowDocumentModal(true);
      }
    } catch (err) {
      console.error('Error fetching document details:', err);
      swal('Error', err.response?.data?.error || 'Failed to load document details', 'error');
    }
  };
  
  // Refresh document details after updates
  const refreshDocumentDetails = async (documentId) => {
    if (!documentId || !project?._id) return;
    
    try {
      // Fix the URL by ensuring we don't duplicate /api/v1/
      const apiUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/documents/project/${project._id}/document/${documentId}`
        : `${BASE_URL}/api/v1/documents/project/${project._id}/document/${documentId}`;
        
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
        setSelectedDocument(response.data.data.document);
      }
    } catch (err) {
      console.error('Error refreshing document details:', err);
    }
  };

  // Format date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Format file size
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };
  
  // Function to highlight search terms in text
  const highlightSearchTerm = (text, searchTerm) => {
    if (!searchTerm || !text) return text;
    
    const regex = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  };
  
  // Function to safely render text with highlights
  const renderWithHighlights = (text, searchTerm) => {
    if (!searchTerm || !text) return text;
    
    const highlighted = highlightSearchTerm(text, searchTerm);
    return <span dangerouslySetInnerHTML={{ __html: highlighted }} />;
  };
  
  // Handle document analysis and tagging
  const handleAnalyzeDocument = async (documentId) => {
    try {
      setAnalyzingDocument(true);
      
      // Show initial notification
      swal({
        title: 'Analyzing document...',
        text: 'AI is analyzing and tagging your document content. This may take a minute.',
        icon: 'info',
        buttons: false,
        closeOnClickOutside: false,
        closeOnEsc: false
      });
      
      // Fix the URL by ensuring we don't duplicate /api/v1/
      const apiUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/documents/analyze/${documentId}`
        : `${BASE_URL}/api/v1/documents/analyze/${documentId}`;
      
      console.log('Requesting document analysis at:', apiUrl);
        
      const response = await axios.post(
        apiUrl,
        {},
        { 
          headers: { 
            Authorization: `Bearer ${auth.token}` 
          },
          withCredentials: true,
          timeout: 120000 // Increase timeout to 120 seconds for large documents
        }
      );
      
      // Close the "analyzing" notification
      swal.close();
      
      if (response.data.status === 'success') {
        // Update the selected document with new tags and AI categories
        setSelectedDocument({
          ...selectedDocument,
          tags: response.data.data.tags,
          aiCategories: response.data.data.aiCategories
        });
        
        swal('Success', 'Document has been analyzed and tagged successfully', 'success');
      } else {
        throw new Error('Failed to analyze document');
      }
    } catch (error) {
      console.error('Error analyzing document:', error);
      swal('Error', 'Failed to analyze the document. Please try again later.', 'error');
    } finally {
      setAnalyzingDocument(false);
    }
  };

  // Handle document summary generation
  const handleGenerateSummary = async (documentId) => {
    try {
      setGeneratingSummary(true);
      
      // Show initial notification
      swal({
        title: 'Analyzing document...',
        text: 'This may take a minute or two depending on document size.',
        icon: 'info',
        buttons: false,
        closeOnClickOutside: false,
        closeOnEsc: false
      });
      
      // Fix the URL by ensuring we don't duplicate /api/v1/
      const apiUrl = BASE_URL.includes('/api/v1') 
        ? `${BASE_URL}/documents/generate-summary/${documentId}`
        : `${BASE_URL}/api/v1/documents/generate-summary/${documentId}`;
      
      console.log('Requesting document summary at:', apiUrl);
        
      const response = await axios.post(
        apiUrl,
        {},
        { 
          headers: { 
            Authorization: `Bearer ${auth.token}` 
          },
          withCredentials: true,
          timeout: 120000 // Increase timeout to 120 seconds for large documents
        }
      );
      
      // Close the "analyzing" notification
      swal.close();
      
      if (response.data.status === 'success') {
        // Check if the summary contains an error message
        if (response.data.data.summary && response.data.data.summary.includes('Failed to generate summary')) {
          console.warn('Summary generation had issues:', response.data.data.summary);
          swal('Warning', 'Document was analyzed but with limited results. You may want to try again later.', 'warning');
        } else {
          swal('Success', 'Document summary generated successfully', 'success');
        }
        
        // Update the document in our state with new summary and tags
        if (selectedDocument?._id === documentId) {
          setSelectedDocument({
            ...selectedDocument,
            summary: response.data.data.summary,
            tags: response.data.data.tags || selectedDocument.tags,
            aiCategories: response.data.data.aiCategories || selectedDocument.aiCategories
          });
        }
        
        // Refresh the document to get the latest data including the new summary
        await refreshDocumentDetails(documentId);
      } else {
        throw new Error(response.data.error || 'Failed to generate summary');
      }
    } catch (err) {
      // Close the "analyzing" notification if it's still open
      swal.close();
      
      console.error('Error generating document summary:', err);
      console.log('Full error object:', JSON.stringify(err, null, 2));
      
      // Handle different error scenarios
      if (err.code === 'ECONNABORTED') {
        swal('Request Timeout', 'The document summarization process took too long. The document may be too large or complex to process.', 'error');
      } else if (err.response?.status === 400) {
        swal('Unsupported Format', err.response.data?.error || 'This document type is not supported for summarization.', 'error');
      } else if (err.response?.status === 403) {
        swal('Permission Denied', 'You don\'t have permission to generate a summary for this document.', 'error');
      } else if (err.response?.status === 404) {
        swal('Not Found', err.response?.data?.error || 'Document or resource not found.', 'error');
      } else {
        // Generic error handling with more detail
        const errorMessage = err.response?.data?.error || 
                             err.response?.data?.details ||
                             err.message || 
                             'Unknown error occurred';
        
        swal('Error', `Failed to generate document summary: ${errorMessage}`, 'error');
      }
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Extract unique folder names from documents
  const folderList = React.useMemo(() => {
    const folders = {};
    documents.forEach(doc => {
      if (doc.aiFolder) {
        folders[doc.aiFolder] = folders[doc.aiFolder] || {
          name: doc.aiFolder,
          count: 0,
          types: {}
        };
        folders[doc.aiFolder].count++;
        folders[doc.aiFolder].types[doc.documentType] = (folders[doc.aiFolder].types[doc.documentType] || 0) + 1;
      }
    });
    
    // Convert to array and sort alphabetically
    return Object.values(folders).sort((a, b) => a.name.localeCompare(b.name));
  }, [documents]);
  
  // Count documents that don't have folders
  const unorganizedCount = React.useMemo(() => {
    return documents.filter(doc => !doc.aiFolder).length;
  }, [documents]);

  if (loading) {
    return (
      <Card className="mb-4">
        <Card.Header>
          <h4 className="card-title">Project Documents</h4>
        </Card.Header>
        <Card.Body className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-3">Loading documents...</p>
        </Card.Body>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="mb-4">
        <Card.Header>
          <h4 className="card-title">Project Documents</h4>
        </Card.Header>
        <Card.Body>
          <Alert variant="danger">
            {error}
            <div className="mt-3">
              <small className="text-muted">
                The documents API endpoint might not be set up correctly. Make sure your backend is running 
                and the document routes are properly registered.
              </small>
            </div>
            {canUpload && (
              <div className="mt-3">
                <Button 
                  variant="success" 
                  size="sm" 
                  onClick={() => {
                    console.log('Opening upload modal with project ID:', project?._id);
                    setShowUploadModal(true);
                  }}
                >
                  <FaUpload className="me-1" /> Try to Upload Document
                </Button>
              </div>
            )}
          </Alert>
        </Card.Body>
      </Card>
    );
  }

  // Empty state when no documents and no errors
  if (!loading && !error && documents.length === 0) {
    return (
      <Card className="mb-4">
        <Card.Header className="d-flex justify-content-between align-items-center">
          <h4 className="card-title mb-0">Project Documents</h4>
          {canUpload && (
            <Button 
              variant="success" 
              size="sm" 
              onClick={() => setShowUploadModal(true)}
            >
              <FaUpload className="me-1" /> Upload Document
            </Button>
          )}
        </Card.Header>
        <Card.Body className="text-center py-5">
          <div className="empty-state">
            <FaFile size={60} className="text-muted mb-3" />
            <h5>No Documents Yet</h5>
            <p className="text-muted">This project doesn't have any documents yet.</p>
            {canUpload && (
              <Button 
                variant="primary" 
                onClick={() => setShowUploadModal(true)}
              >
                <FaUpload className="me-2" /> Upload Your First Document
              </Button>
            )}
          </div>
        </Card.Body>
        
        {/* Upload Modal for Empty State - Using the same modal code as above for consistency */}
        <Modal show={showUploadModal} onHide={() => {
          if (!uploadingFile) {
            setShowUploadModal(false);
            setFileError(null);
            setSelectedFile(null);
          }
        }}>
          <Modal.Header closeButton>
            <Modal.Title>Upload Document</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form onSubmit={handleUpload}>
              <div className="mb-3">
                <div 
                  {...getRootProps()} 
                  className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
                >
                  <input {...getInputProps()} />
                  
                  {selectedFile ? (
                    <div className="selected-file">
                      <FaFile className="me-2" size={30} />
                      <div>
                        <strong>{selectedFile.name}</strong>
                        <div><small>{formatFileSize(selectedFile.size)}</small></div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <FaCloudUploadAlt size={40} className="mb-3" />
                      <h5>Drag & Drop a file here</h5>
                      <p>or click to browse files</p>
                      <small className="text-muted d-block">Maximum file size: 20MB</small>
                      <small className="text-muted d-block">
                        Supported files: Images, Videos, PDF, Word, Excel, PowerPoint, Audio
                      </small>
                    </div>
                  )}
                </div>
                
                {fileError && (
                  <Alert variant="danger" className="mt-2">
                    {fileError}
                  </Alert>
                )}
                
                {/* Legacy file input for backwards compatibility */}
                <div className="text-center mt-3">
                  <small className="text-muted">Or select using the traditional file input:</small>
                  <Form.Control 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="mt-2"
                    size="sm"
                  />
                </div>
              </div>

              <Form.Group className="mb-3 mt-4">
                <Form.Label>Description (Optional)</Form.Label>
                <Form.Control 
                  as="textarea" 
                  rows={3}
                  value={fileDescription}
                  onChange={(e) => setFileDescription(e.target.value)}
                  placeholder="Enter a brief description of this document"
                />
              </Form.Group>
              
              {uploadingFile && (
                <div className="upload-progress mb-3">
                  <div className="d-flex justify-content-between mb-1">
                    <small>Uploading...</small>
                    <small>{uploadProgress}%</small>
                  </div>
                  <div className="progress">
                    <div 
                      className="progress-bar progress-bar-striped progress-bar-animated" 
                      role="progressbar" 
                      style={{width: `${uploadProgress}%`}} 
                      aria-valuenow={uploadProgress} 
                      aria-valuemin="0" 
                      aria-valuemax="100"
                    ></div>
                  </div>
                </div>
              )}
              
              <div className="d-flex justify-content-end">
                <Button 
                  variant="secondary" 
                  className="me-2" 
                  onClick={() => {
                    if (!uploadingFile) {
                      setShowUploadModal(false);
                      setFileError(null);
                      setSelectedFile(null);
                    }
                  }}
                  disabled={uploadingFile}
                >
                  Cancel
                </Button>
                <Button 
                  variant="primary" 
                  type="submit"
                  disabled={!selectedFile || uploadingFile || fileError}
                >
                  {uploadingFile ? (
                    <>
                      <Spinner
                        as="span"
                        animation="border"
                        size="sm"
                        role="status"
                        aria-hidden="true"
                        className="me-2"
                      />
                      Uploading...
                    </>
                  ) : (
                    'Upload'
                  )}
                </Button>
              </div>
            </Form>
          </Modal.Body>
        </Modal>
      </Card>
    );
  }

  return (
    <Card className="mb-4">
      <Card.Header className="d-flex justify-content-between align-items-center">
        <h4 className="card-title mb-0">
          Project Documents
          {selectedFolder && (
            <Badge bg="info" className="ms-2 folder-badge">
              Folder: {selectedFolder} <span className="close-btn" onClick={() => setSelectedFolder(null)}>×</span>
            </Badge>
          )}
        </h4>
        {canUpload && (
          <div>
            <Button 
              variant="primary" 
              size="sm" 
              onClick={() => setShowImageToPdfModal(true)}
              className="me-2"
              title="Convert multiple images to a single PDF"
            >
              <FaObjectGroup className="me-1" /> Images to PDF
            </Button>
            <Button 
              variant="info" 
              size="sm" 
              onClick={() => setShowDocumentScannerModal(true)}
              className="me-2"
              title="Create professional digital documents from scanned images"
            >
              <FaMagic className="me-1" /> Document Scanner
            </Button>
            {/* AI Document Organizer */}
            {documents.length > 0 && (
              <DocumentOrganizer
                projectId={project._id}
                token={auth.token}
                onFolderSelect={(folderName) => {
                  console.log(`Folder selected in parent component: ${folderName}`);
                  
                  // If a folder is selected (not null)
                  if (folderName) {
                    // Show a brief "loading" state
                    setLoading(true);
                    
                    // Set the selected folder in state
                    setSelectedFolder(folderName);
                    
                    // Log the folder selection
                    console.log(`Setting active folder filter to: ${folderName}`);
                    
                    // Refresh documents to ensure we get the latest folder assignments
                    setTimeout(() => {
                      fetchDocuments();
                    }, 500);
                  } else {
                    // If folderName is null, clear the filter
                    setSelectedFolder(null);
                  }
                }}
                onOrganizationComplete={() => {
                  console.log('Organization complete, refreshing documents...');
                  
                  // Show a loading state while we wait for DB updates
                  setLoading(true);
                  
                  // Add a more substantial delay to ensure database updates are complete
                  // Wait 2 seconds for database updates to complete
                  setTimeout(() => {
                    console.log('Fetching documents after organization');
                    fetchDocuments();
                  }, 2000);
                }}
              />
            )}
            <Button 
              variant="success" 
              size="sm" 
              onClick={() => setShowUploadModal(true)}
              className="ms-2"
            >
              <FaUpload className="me-1" /> Upload Document
            </Button>
          </div>
        )}
      </Card.Header>
      
      {/* Add Search and Filter Bar */}
      <div className="search-filter-bar p-3 border-bottom">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">
            <FaSearch className="me-2" />
            Search & Filter
          </h5>
          <div>
            <Button 
              variant={showFilters ? "primary" : "outline-secondary"} 
              size="sm" 
              onClick={() => setShowFilters(!showFilters)}
              className="ms-2"
            >
              <FaFilter className="me-2" />
              {showFilters ? 'Hide Filters' : 'Show Filters'}
            </Button>
            <Dropdown className="d-inline-block ms-2">
              <Dropdown.Toggle variant="outline-secondary" size="sm" id="dropdown-sort">
                <FaSort className="me-2" />
                Sort: {sortConfig.field} {sortConfig.direction === 'asc' ? '↑' : '↓'}
              </Dropdown.Toggle>
              <Dropdown.Menu>
                <Dropdown.Header>Sort by</Dropdown.Header>
                <Dropdown.Item 
                  onClick={() => setSortConfig({ field: 'createdAt', direction: sortConfig.field === 'createdAt' && sortConfig.direction === 'desc' ? 'asc' : 'desc' })}
                  active={sortConfig.field === 'createdAt'}
                >
                  <FaClock className="me-2" />
                  Date {sortConfig.field === 'createdAt' && (sortConfig.direction === 'desc' ? <FaSortAmountDown className="ms-2" /> : <FaSortAmountUp className="ms-2" />)}
                </Dropdown.Item>
                <Dropdown.Item 
                  onClick={() => setSortConfig({ field: 'name', direction: sortConfig.field === 'name' && sortConfig.direction === 'desc' ? 'asc' : 'desc' })}
                  active={sortConfig.field === 'name'}
                >
                  <FaFileAlt className="me-2" />
                  Name {sortConfig.field === 'name' && (sortConfig.direction === 'desc' ? <FaSortAmountDown className="ms-2" /> : <FaSortAmountUp className="ms-2" />)}
                </Dropdown.Item>
                <Dropdown.Item 
                  onClick={() => setSortConfig({ field: 'size', direction: sortConfig.field === 'size' && sortConfig.direction === 'desc' ? 'asc' : 'desc' })}
                  active={sortConfig.field === 'size'}
                >
                  <FaFileAlt className="me-2" />
                  Size {sortConfig.field === 'size' && (sortConfig.direction === 'desc' ? <FaSortAmountDown className="ms-2" /> : <FaSortAmountUp className="ms-2" />)}
                </Dropdown.Item>
                <Dropdown.Item 
                  onClick={() => setSortConfig({ field: 'type', direction: sortConfig.field === 'type' && sortConfig.direction === 'desc' ? 'asc' : 'desc' })}
                  active={sortConfig.field === 'type'}
                >
                  <FaFileAlt className="me-2" />
                  Type {sortConfig.field === 'type' && (sortConfig.direction === 'desc' ? <FaSortAmountDown className="ms-2" /> : <FaSortAmountUp className="ms-2" />)}
                </Dropdown.Item>
                <Dropdown.Item 
                  onClick={() => setSortConfig({ field: 'uploader', direction: sortConfig.field === 'uploader' && sortConfig.direction === 'desc' ? 'asc' : 'desc' })}
                  active={sortConfig.field === 'uploader'}
                >
                  <FaUser className="me-2" />
                  Uploader {sortConfig.field === 'uploader' && (sortConfig.direction === 'desc' ? <FaSortAmountDown className="ms-2" /> : <FaSortAmountUp className="ms-2" />)}
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </div>
        </div>
        
        <InputGroup>
          <Form.Control
            placeholder="Search documents by name, tags, folders or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <Button 
              variant="outline-secondary" 
              onClick={() => setSearchQuery('')}
            >
              <FaTimes />
            </Button>
          )}
          <Button variant="primary">
            <FaSearch /> Search
          </Button>
        </InputGroup>
        
        {/* Search results info */}
        {searchQuery && (
          <div className="mt-2 d-flex align-items-center">
            <Badge bg="warning" text="dark" className="me-2">
              <FaSearch className="me-1" /> {searchQuery}
            </Badge>
            <small className="text-muted">
              Found {filteredDocuments.length} {filteredDocuments.length === 1 ? 'document' : 'documents'} matching your search
            </small>
          </div>
        )}
        
        {showFilters && (
          <div className="advanced-filters mt-3">
            <Card className="border-light bg-light">
              <Card.Body>
                <Row>
                  <Col md={6} lg={3} className="mb-3">
                    <Form.Group>
                      <Form.Label><FaFileAlt className="me-2" />Document Type</Form.Label>
                      <Form.Select
                        multiple
                        value={filters.documentTypes}
                        onChange={(e) => {
                          const selected = Array.from(e.target.selectedOptions).map(opt => opt.value);
                          setFilters({...filters, documentTypes: selected});
                        }}
                        className="form-select-sm"
                      >
                        <option value="IMAGE">Images</option>
                        <option value="VIDEO">Videos</option>
                        <option value="PDF">PDFs</option>
                        <option value="WORD">Word Documents</option>
                        <option value="EXCEL">Excel Files</option>
                        <option value="POWERPOINT">PowerPoint Files</option>
                        <option value="AUDIO">Audio Files</option>
                        <option value="OTHER">Other Types</option>
                      </Form.Select>
                      <small className="text-muted">Hold Ctrl/Cmd to select multiple</small>
                    </Form.Group>
                  </Col>
                  <Col md={6} lg={3} className="mb-3">
                    <Form.Group>
                      <Form.Label><FaCalendarAlt className="me-2" />Date Range</Form.Label>
                      <div className="d-flex">
                        <Form.Control
                          type="date"
                          placeholder="From"
                          value={filters.dateRange.start || ''}
                          onChange={(e) => setFilters({
                            ...filters, 
                            dateRange: {...filters.dateRange, start: e.target.value || null}
                          })}
                          className="form-control-sm me-2"
                        />
                        <Form.Control
                          type="date"
                          placeholder="To"
                          value={filters.dateRange.end || ''}
                          onChange={(e) => setFilters({
                            ...filters, 
                            dateRange: {...filters.dateRange, end: e.target.value || null}
                          })}
                          className="form-control-sm"
                        />
                      </div>
                    </Form.Group>
                  </Col>
                  <Col md={6} lg={3} className="mb-3">
                    <Form.Group>
                      <Form.Label><FaUser className="me-2" />Uploader</Form.Label>
                      <Form.Select
                        multiple
                        value={filters.uploaders}
                        onChange={(e) => {
                          const selected = Array.from(e.target.selectedOptions).map(opt => opt.value);
                          setFilters({...filters, uploaders: selected});
                        }}
                        className="form-select-sm"
                      >
                        {/* Extract unique uploaders from documents */}
                        {Array.from(new Set(documents.map(doc => 
                          doc.uploadedBy && JSON.stringify({
                            id: doc.uploadedBy._id,
                            name: `${doc.uploadedBy.firstName} ${doc.uploadedBy.lastName}`
                          })
                        ).filter(Boolean)))
                        .map(uploaderJson => {
                          const uploader = JSON.parse(uploaderJson);
                          return (
                            <option key={uploader.id} value={uploader.id}>
                              {uploader.name}
                            </option>
                          );
                        })}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6} lg={3} className="mb-3">
                    <Form.Group>
                      <Form.Label><FaCheckSquare className="me-2" />Other Filters</Form.Label>
                      <Form.Check 
                        type="checkbox"
                        id="with-summary-filter"
                        label="Has AI Summary"
                        checked={filters.withSummary}
                        onChange={(e) => setFilters({...filters, withSummary: e.target.checked})}
                      />
                    </Form.Group>
                  </Col>
                </Row>
                
                <div className="d-flex justify-content-end mt-2">
                  <Button 
                    variant="outline-secondary" 
                    size="sm" 
                    className="me-2"
                    onClick={() => setFilters({
                      documentTypes: [],
                      dateRange: { start: null, end: null },
                      sizeRange: { min: null, max: null },
                      uploaders: [],
                      tags: [],
                      withSummary: false
                    })}
                  >
                    Reset Filters
                  </Button>
                </div>
              </Card.Body>
            </Card>
          </div>
        )}
        
        {/* Results count */}
        <div className="mt-3 d-flex justify-content-between align-items-center">
          <span className="text-muted">
            {filteredDocuments.length} {filteredDocuments.length === 1 ? 'document' : 'documents'} found
            {(searchQuery || showFilters) && ' matching your criteria'}
          </span>
          
          {(searchQuery || 
            filters.documentTypes.length || 
            filters.dateRange.start || 
            filters.dateRange.end || 
            filters.uploaders.length || 
            filters.tags.length || 
            filters.withSummary) && (
            <Button 
              variant="outline-danger" 
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setFilters({
                  documentTypes: [],
                  dateRange: { start: null, end: null },
                  sizeRange: { min: null, max: null },
                  uploaders: [],
                  tags: [],
                  withSummary: false
                });
              }}
            >
              <FaTimes className="me-2" />
              Clear All Filters
            </Button>
          )}
        </div>
      </div>
      
      {/* Add Folder Navigation */}
      {(folderList.length > 0 || unorganizedCount > 0) && (
        <div className="folder-navigation p-3 border-bottom">
          <h5 className="mb-3">
            <FaFolderOpen className="me-2" />
            Document Folders
            {selectedFolder && (
              <Button 
                variant="link" 
                size="sm" 
                className="ms-2 text-decoration-none" 
                onClick={() => setSelectedFolder(null)}
                title="Clear folder filter"
              >
                (Clear Filter)
              </Button>
            )}
          </h5>
          <div className="d-flex flex-wrap folder-list">
            <Button
              variant={selectedFolder === null ? 'primary' : 'light'}
              className="m-1 folder-btn"
              onClick={() => setSelectedFolder(null)}
            >
              <FaFolder className="me-2" /> All Documents <Badge bg="secondary">{documents.length}</Badge>
            </Button>
            
            {unorganizedCount > 0 && (
              <Button
                variant={selectedFolder === 'Unorganized' ? 'primary' : 'light'}
                className="m-1 folder-btn"
                onClick={() => setSelectedFolder('Unorganized')}
              >
                <FaFolder className="me-2" /> Unorganized <Badge bg="secondary">{unorganizedCount}</Badge>
              </Button>
            )}
            
            {folderList.map((folder, index) => (
              <Button 
                key={index}
                variant={selectedFolder === folder.name ? 'primary' : 'light'}
                className="m-1 folder-btn"
                onClick={() => setSelectedFolder(folder.name)}
              >
                <FaFolder className="me-2" /> {folder.name} <Badge bg="secondary">{folder.count}</Badge>
              </Button>
            ))}
          </div>
        </div>
      )}
      
      <Card.Body>
        <Tabs
          activeKey={activeTab}
          onSelect={(key) => setActiveTab(key)}
          className="mb-4 document-tabs"
        >
          <Tab eventKey="all" title="All Documents">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaFile size={40} className="text-muted mb-3" />
                {searchQuery || showFilters ? (
                  <div>
                    <p className="text-muted">No documents found matching your search criteria</p>
                    <div className="mt-3">
                      <Button 
                        variant="outline-danger" 
                        size="md"
                        className="clear-search-btn"
                        onClick={() => {
                          setSearchQuery('');
                          setFilters({
                            documentTypes: [],
                            dateRange: { start: null, end: null },
                            sizeRange: { min: null, max: null },
                            uploaders: [],
                            tags: [],
                            withSummary: false
                          });
                        }}
                      >
                        <FaTimes className="me-2" /> Clear Search & Filters
                      </Button>
                    </div>
                  </div>
                ) : selectedFolder ? (
                  <div>
                    <p className="text-muted">No documents found in folder "{selectedFolder}"</p>
                    <div className="mt-3">
                      <Button 
                        variant="outline-primary" 
                        size="md"
                        className="clear-folder-btn"
                        onClick={() => setSelectedFolder(null)}
                      >
                        <FaTimes className="me-2" /> Clear Folder Filter
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted">No documents found</p>
                )}
              </div>
            )}
          </Tab>
          <Tab eventKey="image" title="Images">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaImage size={40} className="text-muted mb-3" />
                <p className="text-muted">No images found</p>
              </div>
            )}
          </Tab>
          <Tab eventKey="video" title="Videos">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaVideo size={40} className="text-muted mb-3" />
                <p className="text-muted">No videos found</p>
              </div>
            )}
          </Tab>
          <Tab eventKey="excel" title="Excel">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaFileExcel size={40} className="text-muted mb-3" />
                <p className="text-muted">No Excel files found</p>
              </div>
            )}
          </Tab>
          <Tab eventKey="pdf" title="PDFs">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaFilePdf size={40} className="text-muted mb-3" />
                <p className="text-muted">No PDF files found</p>
              </div>
            )}
          </Tab>
          <Tab eventKey="word" title="Word">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaFileWord size={40} className="text-muted mb-3" />
                <p className="text-muted">No Word documents found</p>
              </div>
            )}
          </Tab>
          <Tab eventKey="powerpoint" title="PowerPoint">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaFilePowerpoint size={40} className="text-muted mb-3" />
                <p className="text-muted">No PowerPoint presentations found</p>
              </div>
            )}
          </Tab>
          <Tab eventKey="audio" title="Audio">
            {filteredDocuments.length === 0 && (
              <div className="text-center py-4">
                <FaFileAudio size={40} className="text-muted mb-3" />
                <p className="text-muted">No audio files found</p>
              </div>
            )}
          </Tab>
        </Tabs>

        {filteredDocuments.length > 0 && (
          <Row className="document-grid">
            {filteredDocuments.map(doc => (
              <Col key={doc._id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                <div className="document-card">
                  <div className="document-icon">
                    {DocumentTypeIcons[doc.documentType] || DocumentTypeIcons.OTHER}
                  </div>
                  <div className="document-info">
                    <h5 className="document-title" title={doc.originalName}>
                      {searchQuery 
                        ? renderWithHighlights(doc.originalName.length > 20 
                            ? doc.originalName.substring(0, 20) + '...' 
                            : doc.originalName, searchQuery)
                        : (doc.originalName.length > 20 
                            ? doc.originalName.substring(0, 20) + '...' 
                            : doc.originalName)
                      }
                    </h5>
                    <div className="document-meta">
                      <small>Uploaded by: {searchQuery 
                        ? renderWithHighlights(`${doc.uploadedBy?.firstName} ${doc.uploadedBy?.lastName}`, searchQuery) 
                        : `${doc.uploadedBy?.firstName} ${doc.uploadedBy?.lastName}`}
                      </small>
                      <small>Size: {formatFileSize(doc.size)}</small>
                      <small>Date: {formatDate(doc.createdAt)}</small>
                      {doc.aiFolder && (
                        <div className="folder-badge-container mt-1">
                          <Badge bg="success" className="me-2">
                            <FaFolder className="me-1" /> 
                            {searchQuery 
                              ? renderWithHighlights(doc.aiFolder, searchQuery)
                              : doc.aiFolder}
                          </Badge>
                        </div>
                      )}
                      <small>
                        <Badge bg="info" className="me-2">
                          <FaEye className="me-1" /> 
                          {doc.previews ? doc.previews.length : 0} views
                        </Badge>
                      </small>
                    </div>
                  </div>
                  <div className="document-actions">
                    <Button 
                      variant="outline-info" 
                      size="sm" 
                      className="me-2"
                      onClick={() => handleViewDocument(doc)}
                      title="View document details"
                    >
                      <FaInfoCircle />
                    </Button>
                    <Button 
                      variant="outline-primary" 
                      size="sm" 
                      onClick={() => {
                        setDocumentToView(doc);
                        setShowDocumentViewer(true);
                      }}
                      title="Preview document"
                      className="me-2"
                    >
                      <FaEye />
                    </Button>
                    <Button 
                      variant="outline-success" 
                      size="sm" 
                      onClick={() => {
                        // Create download URL with correct parameters
                        let downloadUrl = doc.url;
                        if (doc.url.includes('cloudinary.com')) {
                          // Extract the base URL without any parameters
                          const baseUrl = doc.url.split('?')[0];
                          
                          // Add special handling for PDF and image downloads
                          if (doc.documentType === 'PDF') {
                            downloadUrl = `${baseUrl}?fl_attachment=true&dl=1&filename=${encodeURIComponent(doc.originalName)}`;
                          } else if (doc.documentType === 'IMAGE') {
                            downloadUrl = `${baseUrl}?fl_attachment=true&dl=1&filename=${encodeURIComponent(doc.originalName)}`;
                          } else {
                            downloadUrl = `${baseUrl}?dl=1`;
                          }
                        }
                        
                        // Create a hidden link and click it
                        const link = document.createElement('a');
                        link.href = downloadUrl;
                        link.download = doc.originalName;
                        link.setAttribute('target', '_blank'); // Some browsers handle downloads better with _blank
                        link.setAttribute('rel', 'noopener noreferrer');
                        
                        // For PDFs and images, add additional attributes to force download
                        if (doc.documentType === 'PDF' || doc.documentType === 'IMAGE') {
                          link.setAttribute('type', 'application/octet-stream');
                        }
                        
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      title="Download document"
                      className="me-2"
                    >
                      <FaDownload />
                    </Button>
                    {canDelete(doc) && (
                      <Button 
                        variant="outline-danger" 
                        size="sm"
                        onClick={() => handleDeleteDocument(doc._id)}
                        title="Delete document"
                      >
                        <FaTrashAlt />
                      </Button>
                    )}
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        )}
      </Card.Body>

      {/* Upload Modal */}
      <Modal show={showUploadModal} onHide={() => {
        if (!uploadingFile) {
          setShowUploadModal(false);
          setFileError(null);
          setSelectedFile(null);
        }
      }}>
        <Modal.Header closeButton>
          <Modal.Title>Upload Document</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleUpload}>
            <div className="mb-3">
              <div 
                {...getRootProps()} 
                className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
              >
                <input {...getInputProps()} />
                
                {selectedFile ? (
                  <div className="selected-file">
                    <FaFile className="me-2" size={30} />
                    <div>
                      <strong>{selectedFile.name}</strong>
                      <div><small>{formatFileSize(selectedFile.size)}</small></div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <FaCloudUploadAlt size={40} className="mb-3" />
                    <h5>Drag & Drop a file here</h5>
                    <p>or click to browse files</p>
                    <small className="text-muted d-block">Maximum file size: 20MB</small>
                    <small className="text-muted d-block">
                      Supported files: Images, Videos, PDF, Word, Excel, PowerPoint, Audio
                    </small>
                  </div>
                )}
              </div>
              
              {fileError && (
                <Alert variant="danger" className="mt-2">
                  {fileError}
                </Alert>
              )}
              
              {/* Legacy file input for backwards compatibility */}
              <div className="text-center mt-3">
                <small className="text-muted">Or select using the traditional file input:</small>
                <Form.Control 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="mt-2"
                  size="sm"
                />
              </div>
            </div>

            <Form.Group className="mb-3 mt-4">
              <Form.Label>Description (Optional)</Form.Label>
              <Form.Control 
                as="textarea" 
                rows={3}
                value={fileDescription}
                onChange={(e) => setFileDescription(e.target.value)}
                placeholder="Enter a brief description of this document"
              />
            </Form.Group>
            
            {uploadingFile && (
              <div className="upload-progress mb-3">
                <div className="d-flex justify-content-between mb-1">
                  <small>Uploading...</small>
                  <small>{uploadProgress}%</small>
                </div>
                <div className="progress">
                  <div 
                    className="progress-bar progress-bar-striped progress-bar-animated" 
                    role="progressbar" 
                    style={{width: `${uploadProgress}%`}} 
                    aria-valuenow={uploadProgress} 
                    aria-valuemin="0" 
                    aria-valuemax="100"
                  ></div>
                </div>
              </div>
            )}
            
            <div className="d-flex justify-content-end">
              <Button 
                variant="secondary" 
                className="me-2" 
                onClick={() => {
                  if (!uploadingFile) {
                    setShowUploadModal(false);
                    setFileError(null);
                    setSelectedFile(null);
                  }
                }}
                disabled={uploadingFile}
              >
                Cancel
              </Button>
              <Button 
                variant="primary" 
                type="submit"
                disabled={!selectedFile || uploadingFile || fileError}
              >
                {uploadingFile ? (
                  <>
                    <Spinner
                      as="span"
                      animation="border"
                      size="sm"
                      role="status"
                      aria-hidden="true"
                      className="me-2"
                    />
                    Uploading...
                  </>
                ) : (
                  'Upload'
                )}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      {/* Document Details Modal */}
      <Modal 
        show={showDocumentModal} 
        onHide={() => setShowDocumentModal(false)}
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>Document Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedDocument && (
            <>
              <Row>
                <Col md={3} className="text-center mb-4">
                  <div className="document-preview">
                    {selectedDocument.documentType === 'IMAGE' ? (
                      <img 
                        src={selectedDocument.url} 
                        alt={selectedDocument.originalName} 
                        className="img-fluid rounded"
                        style={{ maxHeight: '200px' }}
                      />
                    ) : (
                      <div className="preview-icon">
                        {DocumentTypeIcons[selectedDocument.documentType] || DocumentTypeIcons.OTHER}
                      </div>
                    )}
                  </div>
                </Col>
                <Col md={9}>
                  <h4>{selectedDocument.originalName}</h4>
                  <p className="text-muted">
                    {selectedDocument.description || 'No description provided'}
                  </p>
                  
                  <div className="document-details">
                    <p><strong>Type:</strong> {selectedDocument.documentType}</p>
                    <p><strong>Size:</strong> {formatFileSize(selectedDocument.size)}</p>
                    <p><strong>Uploaded by:</strong> {selectedDocument.uploadedBy?.firstName} {selectedDocument.uploadedBy?.lastName}</p>
                    <p><strong>Upload Date:</strong> {formatDate(selectedDocument.createdAt)}</p>
                  </div>

                  <div className="document-actions mt-3">
                    <Button 
                      variant="primary" 
                      onClick={() => {
                        setDocumentToView(selectedDocument);
                        setShowDocumentViewer(true);
                      }}
                      className="me-2"
                    >
                      <FaEye className="me-2" /> Preview
                    </Button>
                    <Button 
                      variant="success" 
                      onClick={() => {
                        // Create download URL with correct parameters
                        let downloadUrl = selectedDocument.url;
                        if (selectedDocument.url.includes('cloudinary.com')) {
                          // Extract the base URL without any parameters
                          const baseUrl = selectedDocument.url.split('?')[0];
                          
                          // Add special handling for PDF and image downloads
                          if (selectedDocument.documentType === 'PDF') {
                            downloadUrl = `${baseUrl}?fl_attachment=true&dl=1&filename=${encodeURIComponent(selectedDocument.originalName)}`;
                          } else if (selectedDocument.documentType === 'IMAGE') {
                            downloadUrl = `${baseUrl}?fl_attachment=true&dl=1&filename=${encodeURIComponent(selectedDocument.originalName)}`;
                          } else {
                            downloadUrl = `${baseUrl}?dl=1`;
                          }
                        }
                        
                        console.log(`Initiating download for ${selectedDocument.originalName} with URL: ${downloadUrl}`);
                        
                        // Create a hidden link with appropriate attributes for file download
                        const link = document.createElement('a');
                        link.href = downloadUrl;
                        link.download = selectedDocument.originalName;
                        link.setAttribute('target', '_blank'); // Some browsers handle downloads better with _blank
                        link.setAttribute('rel', 'noopener noreferrer');
                        
                        // For PDFs and images, add additional attributes to force download
                        if (selectedDocument.documentType === 'PDF' || selectedDocument.documentType === 'IMAGE') {
                          link.setAttribute('type', 'application/octet-stream');
                        }
                        
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                    >
                      <FaDownload className="me-2" /> Download
                    </Button>
                  </div>
                </Col>
              </Row>
              
              {/* Document Tags Section */}
              <DocumentTags 
                document={selectedDocument}
                onAnalyze={() => handleAnalyzeDocument(selectedDocument._id)}
                isLoading={analyzingDocument}
              />

              <div className="mt-4">
                <h5 className="d-flex justify-content-between align-items-center">
                  AI-Generated Summary
                  {selectedDocument.documentType === 'PDF' || 
                   selectedDocument.documentType === 'WORD' || 
                   selectedDocument.documentType === 'EXCEL' || 
                   selectedDocument.documentType === 'POWERPOINT' ? (
                    <Button 
                      variant="outline-primary" 
                      size="sm"
                      onClick={() => handleGenerateSummary(selectedDocument._id)}
                      disabled={generatingSummary}
                      className={`generate-summary-btn ${generatingSummary ? 'loading' : ''}`}
                    >
                      {generatingSummary ? '' : (selectedDocument.summary ? 'Regenerate Summary' : 'Generate Summary')}
                    </Button>
                  ) : null}
                </h5>
                
                {selectedDocument.summary ? (
                  <Card className="bg-light">
                    <Card.Body>
                      {/* Parse the formatted summary with markdown */}
                      <div className="document-summary">
                        {selectedDocument.summary.split('\n').map((line, index) => {
                          // Display headings
                          if (line.startsWith('##')) {
                            return <h6 key={index} className="mt-3 mb-2">{line.replace('##', '').trim()}</h6>;
                          }
                          // Display bullet points
                          else if (line.trim().startsWith('*') || line.trim().startsWith('-')) {
                            return (
                              <div key={index} className="d-flex mb-2">
                                <div className="bullet-point">•</div>
                                <div>{line.replace(/^[*-]\s*/, '')}</div>
                              </div>
                            );
                          } 
                          // Display regular paragraphs
                          else if (line.trim()) {
                            return <p key={index} className="mb-2">{line}</p>;
                          }
                          // Handle empty lines
                          return <div key={index} className="my-1"></div>;
                        })}
                      </div>
                      
                      <div className="text-end mt-3">
                        <small className="text-muted">
                          Generated using Google Gemini AI
                        </small>
                      </div>
                    </Card.Body>
                  </Card>
                ) : (
                  <Card className="bg-light">
                    <Card.Body className="text-center py-4">
                      {generatingSummary ? (
                        <>
                          <Spinner animation="border" variant="primary" />
                          <p className="mt-3">Analyzing document...</p>
                        </>
                      ) : (
                        <>
                          <p className="mb-3">No summary available for this document.</p>
                          {(selectedDocument.documentType === 'PDF' || 
                            selectedDocument.documentType === 'WORD' || 
                            selectedDocument.documentType === 'EXCEL' || 
                            selectedDocument.documentType === 'POWERPOINT') && (
                            <p className="text-muted small">
                              Click "Generate Summary" to create an AI-powered summary of this document.
                            </p>
                          )}
                        </>
                      )}
                    </Card.Body>
                  </Card>
                )}
              </div>

              {/* Related Documents Section */}
              <div className="mt-4">
                {selectedDocument.tags && selectedDocument.tags.length > 0 && (
                  <RelatedDocuments 
                    documentId={selectedDocument._id}
                    projectId={project._id} 
                    onViewDocument={(doc) => {
                      setSelectedDocument(doc);
                      // Don't close the current modal, just update it with the new document
                      refreshDocumentDetails(doc._id);
                    }}
                  />
                )}
              </div>

              {selectedDocument.previews && selectedDocument.previews.length > 0 && (
                <div className="mt-4">
                  <h5>View History</h5>
                  <div className="table-responsive">
                    <table className="table table-sm table-striped">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Viewed On</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedDocument.previews.map((preview, index) => (
                          <tr key={index}>
                            <td>
                              {preview.user?.firstName} {preview.user?.lastName}
                              {preview.user?.userType === 'ADMIN' && (
                                <Badge bg="danger" className="ms-2">Admin</Badge>
                              )}
                              {preview.user?.userType === 'INTERNAL' && (
                                <Badge bg="primary" className="ms-2">Internal</Badge>
                              )}
                              {preview.user?.userType === 'EXTERNAL' && (
                                <Badge bg="secondary" className="ms-2">External</Badge>
                              )}
                            </td>
                            <td>{formatDate(preview.timestamp)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDocumentModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
      
      {/* Document Viewer Modal */}
      <DocumentViewer 
        show={showDocumentViewer}
        onHide={() => setShowDocumentViewer(false)}
        document={documentToView}
      />
      
      {/* Image to PDF Converter Modal */}
      <ImageToPdfConverter
        show={showImageToPdfModal}
        onHide={() => setShowImageToPdfModal(false)}
        project={project}
        refreshDocuments={fetchDocuments}
      />
      
      {/* Document Scanner Modal */}
      <DocumentScanner
        show={showDocumentScannerModal}
        onHide={() => setShowDocumentScannerModal(false)}
        project={project}
        refreshDocuments={fetchDocuments}
      />
    </Card>
  );
};

export default ProjectDocuments;
