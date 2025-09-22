import React, { useState, useEffect } from 'react';
import { 
  Container, 
  Card, 
  Form, 
  Button, 
  Row, 
  Col, 
  Alert, 
  Modal,
  ListGroup,
  Badge,
  InputGroup
} from 'react-bootstrap';
import { 
  FaPlus, 
  FaEdit, 
  FaTrash, 
  FaSave, 
  FaUndo, 
  FaCog,
  FaColumns,
  FaPalette,
  FaList
} from 'react-icons/fa';
import KanbanConfigService from '../services/KanbanConfigService';

const AdminKanbanConfig = () => {
  const [config, setConfig] = useState(null);
  const [columns, setColumns] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingColumn, setEditingColumn] = useState(null);
  const [alert, setAlert] = useState({ show: false, message: '', variant: 'info' });
  const [loading, setLoading] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [currentProject, setCurrentProject] = useState('global');

  // Form state for column editing
  const [columnForm, setColumnForm] = useState({
    id: '',
    title: '',
    color: '#007bff',
    isActive: true
  });

  useEffect(() => {
    loadConfiguration();
    loadTemplates();
  }, [currentProject]);

  const loadConfiguration = async () => {
    try {
      setLoading(true);
      const configData = await KanbanConfigService.getKanbanConfig(currentProject);
      setConfig(configData);
      setColumns(configData?.columns || KanbanConfigService.getDefaultColumns());
      setIsDirty(false);
    } catch (error) {
      showAlert('Error loading configuration', 'danger');
      console.error('Error loading config:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const templatesData = await KanbanConfigService.getColumnTemplates();
      setTemplates(templatesData);
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  };

  const showAlert = (message, variant = 'info') => {
    setAlert({ show: true, message, variant });
    setTimeout(() => setAlert({ show: false, message: '', variant: 'info' }), 5000);
  };

  const handleSaveConfiguration = async () => {
    try {
      const validation = KanbanConfigService.validateColumns(columns);
      if (!validation.isValid) {
        showAlert(validation.error, 'danger');
        return;
      }

      const configData = {
        projectId: currentProject,
        columns: columns,
        isGlobal: currentProject === 'global'
      };

      await KanbanConfigService.saveKanbanConfig(currentProject, configData);
      setIsDirty(false);
      showAlert('Configuration saved successfully!', 'success');
      await loadConfiguration();
    } catch (error) {
      showAlert('Error saving configuration', 'danger');
      console.error('Error saving config:', error);
    }
  };

  const handleResetToDefault = async () => {
    if (window.confirm('Are you sure you want to reset to default configuration? This will lose all custom settings.')) {
      try {
        await KanbanConfigService.deleteKanbanConfig(currentProject, currentProject === 'global');
        showAlert('Configuration reset to default', 'info');
        await loadConfiguration();
      } catch (error) {
        showAlert('Error resetting configuration', 'danger');
        console.error('Error resetting config:', error);
      }
    }
  };

  const handleAddColumn = () => {
    setEditingColumn(null);
    setColumnForm({
      id: '',
      title: '',
      color: '#007bff',
      isActive: true
    });
    setShowModal(true);
  };

  const handleEditColumn = (column, index) => {
    setEditingColumn(index);
    setColumnForm({
      id: column.id,
      title: column.title,
      color: column.color,
      isActive: column.isActive
    });
    setShowModal(true);
  };

  const handleDeleteColumn = (index) => {
    if (columns.length <= 1) {
      showAlert('Cannot delete the last column. At least one column is required.', 'warning');
      return;
    }

    if (window.confirm('Are you sure you want to delete this column?')) {
      const newColumns = columns.filter((_, i) => i !== index);
      setColumns(newColumns);
      setIsDirty(true);
    }
  };

  const handleSaveColumn = () => {
    const validation = validateColumnForm();
    if (!validation.isValid) {
      showAlert(validation.error, 'danger');
      return;
    }

    const newColumn = {
      ...columnForm,
      order: editingColumn !== null ? columns[editingColumn].order : columns.length + 1
    };

    let newColumns;
    if (editingColumn !== null) {
      newColumns = [...columns];
      newColumns[editingColumn] = newColumn;
    } else {
      newColumns = [...columns, newColumn];
    }

    setColumns(newColumns);
    setIsDirty(true);
    setShowModal(false);
    showAlert(`Column ${editingColumn !== null ? 'updated' : 'added'} successfully!`, 'success');
  };

  const validateColumnForm = () => {
    if (!columnForm.id.trim()) {
      return { isValid: false, error: 'Column ID is required' };
    }
    if (!columnForm.title.trim()) {
      return { isValid: false, error: 'Column title is required' };
    }

    // Check for duplicate IDs (excluding current editing column)
    const existingColumn = columns.find((col, index) => 
      col.id === columnForm.id && index !== editingColumn
    );
    if (existingColumn) {
      return { isValid: false, error: 'Column ID already exists' };
    }

    return { isValid: true };
  };

  const handleApplyTemplate = (templateName) => {
    if (!templateName) return;

    const template = templates[templateName];
    if (template) {
      setColumns(template);
      setIsDirty(true);
      setSelectedTemplate(templateName);
      showAlert(`Applied ${templateName} template`, 'success');
    }
  };

  const moveColumn = (fromIndex, toIndex) => {
    const newColumns = [...columns];
    const [movedColumn] = newColumns.splice(fromIndex, 1);
    newColumns.splice(toIndex, 0, movedColumn);
    
    // Update order
    newColumns.forEach((col, index) => {
      col.order = index + 1;
    });

    setColumns(newColumns);
    setIsDirty(true);
  };

  const presetColors = [
    '#6c757d', '#007bff', '#28a745', '#ffc107', 
    '#dc3545', '#17a2b8', '#6f42c1', '#e83e8c',
    '#fd7e14', '#20c997', '#6610f2', '#198754'
  ];

  return (
    <Container fluid className="py-4">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h4 className="mb-0">
                <FaCog className="me-2" />
                Kanban Board Configuration
              </h4>
              <div className="d-flex gap-2">
                <Button 
                  variant="outline-secondary" 
                  size="sm"
                  onClick={handleResetToDefault}
                  disabled={loading}
                >
                  <FaUndo className="me-1" />
                  Reset to Default
                </Button>
                <Button 
                  variant="primary" 
                  size="sm"
                  onClick={handleSaveConfiguration}
                  disabled={loading || !isDirty}
                >
                  <FaSave className="me-1" />
                  Save Configuration
                </Button>
              </div>
            </Card.Header>
            <Card.Body>
              {alert.show && (
                <Alert variant={alert.variant} dismissible onClose={() => setAlert({ show: false, message: '', variant: 'info' })}>
                  {alert.message}
                </Alert>
              )}

              {/* Project Selection */}
              <Row className="mb-4">
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>Configuration Scope</Form.Label>
                    <Form.Select 
                      value={currentProject} 
                      onChange={(e) => setCurrentProject(e.target.value)}
                      disabled={loading}
                    >
                      <option value="global">Global Default</option>
                      <option value="project-specific">Project Specific</option>
                    </Form.Select>
                    <Form.Text className="text-muted">
                      Global settings apply to all projects unless overridden.
                    </Form.Text>
                  </Form.Group>
                </Col>
              </Row>

              {/* Template Selection */}
              <Row className="mb-4">
                <Col md={8}>
                  <Form.Group>
                    <Form.Label>Quick Templates</Form.Label>
                    <InputGroup>
                      <Form.Select 
                        value={selectedTemplate} 
                        onChange={(e) => setSelectedTemplate(e.target.value)}
                        disabled={loading}
                      >
                        <option value="">Select a template...</option>
                        {Object.keys(templates).map(templateName => (
                          <option key={templateName} value={templateName}>
                            {templateName}
                          </option>
                        ))}
                      </Form.Select>
                      <Button 
                        variant="outline-primary"
                        onClick={() => handleApplyTemplate(selectedTemplate)}
                        disabled={!selectedTemplate || loading}
                      >
                        Apply Template
                      </Button>
                    </InputGroup>
                  </Form.Group>
                </Col>
              </Row>

              {/* Columns Configuration */}
              <Row>
                <Col>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5>
                      <FaColumns className="me-2" />
                      Column Configuration
                    </h5>
                    <Button 
                      variant="success" 
                      size="sm"
                      onClick={handleAddColumn}
                      disabled={loading}
                    >
                      <FaPlus className="me-1" />
                      Add Column
                    </Button>
                  </div>

                  {loading ? (
                    <div className="text-center py-4">
                      <div className="spinner-border" role="status">
                        <span className="visually-hidden">Loading...</span>
                      </div>
                    </div>
                  ) : (
                    <ListGroup>
                      {columns.map((column, index) => (
                        <ListGroup.Item 
                          key={column.id}
                          className="d-flex justify-content-between align-items-center"
                        >
                          <div className="d-flex align-items-center">
                            <Badge 
                              style={{ backgroundColor: column.color }}
                              className="me-3"
                            >
                              {index + 1}
                            </Badge>
                            <div>
                              <strong>{column.title}</strong>
                              <br />
                              <small className="text-muted">ID: {column.id}</small>
                            </div>
                          </div>
                          <div className="d-flex gap-2">
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => handleEditColumn(column, index)}
                            >
                              <FaEdit />
                            </Button>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => handleDeleteColumn(index)}
                              disabled={columns.length <= 1}
                            >
                              <FaTrash />
                            </Button>
                          </div>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  )}
                </Col>
              </Row>

              {isDirty && (
                <Alert variant="warning" className="mt-3">
                  <strong>Unsaved Changes:</strong> You have unsaved changes. Click "Save Configuration" to apply them.
                </Alert>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Column Edit Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <FaColumns className="me-2" />
            {editingColumn !== null ? 'Edit Column' : 'Add New Column'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Column ID *</Form.Label>
                  <Form.Control
                    type="text"
                    value={columnForm.id}
                    onChange={(e) => setColumnForm({ ...columnForm, id: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })}
                    placeholder="e.g., TODO, IN_PROGRESS"
                  />
                  <Form.Text className="text-muted">
                    Unique identifier (uppercase letters, numbers, underscores only)
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Column Title *</Form.Label>
                  <Form.Control
                    type="text"
                    value={columnForm.title}
                    onChange={(e) => setColumnForm({ ...columnForm, title: e.target.value })}
                    placeholder="e.g., To-Do List, In Progress"
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>
                    <FaPalette className="me-2" />
                    Column Color
                  </Form.Label>
                  <Form.Control
                    type="color"
                    value={columnForm.color}
                    onChange={(e) => setColumnForm({ ...columnForm, color: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Status</Form.Label>
                  <Form.Check
                    type="switch"
                    id="column-active"
                    label="Active"
                    checked={columnForm.isActive}
                    onChange={(e) => setColumnForm({ ...columnForm, isActive: e.target.checked })}
                  />
                </Form.Group>
              </Col>
            </Row>

            {/* Preset Colors */}
            <Form.Group className="mb-3">
              <Form.Label>Quick Colors</Form.Label>
              <div className="d-flex gap-2 flex-wrap">
                {presetColors.map(color => (
                  <Button
                    key={color}
                    variant="outline-secondary"
                    size="sm"
                    style={{ 
                      backgroundColor: color, 
                      borderColor: color,
                      width: '30px',
                      height: '30px'
                    }}
                    onClick={() => setColumnForm({ ...columnForm, color })}
                  />
                ))}
              </div>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSaveColumn}>
            <FaSave className="me-1" />
            {editingColumn !== null ? 'Update Column' : 'Add Column'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminKanbanConfig;
