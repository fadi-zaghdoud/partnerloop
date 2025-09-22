import React, { useState, useEffect } from 'react';
import { Container, Card, Form, Button, Row, Col, Alert } from 'react-bootstrap';
import { FaSave, FaColumns } from 'react-icons/fa';
import KanbanConfigService from '../services/KanbanConfigService';

const SimpleKanbanConfig = () => {
  const [columnTitles, setColumnTitles] = useState({
    TODO: 'To-Do List',
    IN_PROGRESS: 'In Progress', 
    REVIEW: 'Review',
    DONE: 'Done'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadCurrentTitles();
  }, []);

  const loadCurrentTitles = async () => {
    try {
      setLoading(true);
      const config = await KanbanConfigService.getKanbanConfig('global');
      
      if (config && config.columns) {
        const titles = {};
        config.columns.forEach(col => {
          titles[col.id] = col.title;
        });
        setColumnTitles(titles);
      }
    } catch (error) {
      console.error('Error loading titles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTitleChange = (columnId, newTitle) => {
    setColumnTitles(prev => ({
      ...prev,
      [columnId]: newTitle
    }));
  };

  const saveChanges = async () => {
    try {
      setSaving(true);
      
      // Create columns array with new titles
      const columns = [
        { id: 'TODO', title: columnTitles.TODO, color: '#6c757d', order: 1, isActive: true },
        { id: 'IN_PROGRESS', title: columnTitles.IN_PROGRESS, color: '#007bff', order: 2, isActive: true },
        { id: 'REVIEW', title: columnTitles.REVIEW, color: '#ffc107', order: 3, isActive: true },
        { id: 'DONE', title: columnTitles.DONE, color: '#28a745', order: 4, isActive: true }
      ];

      const configData = {
        projectId: 'global',
        columns: columns,
        isGlobal: true
      };

      await KanbanConfigService.saveKanbanConfig('global', configData);
      setMessage('Column titles saved successfully! Your Kanban boards will now use these new titles.');
      
      // Clear message after 5 seconds
      setTimeout(() => setMessage(''), 5000);
    } catch (error) {
      console.error('Error saving titles:', error);
      setMessage('Error saving titles. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-4">
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container className="py-4">
      <Row className="justify-content-center">
        <Col md={8}>
          <Card>
            <Card.Header className="text-center">
              <h3>
                <FaColumns className="me-2" />
                Change Kanban Column Titles
              </h3>
              <p className="text-muted mb-0">
                Customize the names of your Kanban board columns
              </p>
            </Card.Header>
            <Card.Body>
              {message && (
                <Alert variant={message.includes('Error') ? 'danger' : 'success'}>
                  {message}
                </Alert>
              )}

              <Form>
                <Row>
                  <Col md={6} className="mb-3">
                    <Form.Group>
                      <Form.Label>
                        <strong>First Column</strong>
                        <br />
                        <small className="text-muted">Tasks that need to be started</small>
                      </Form.Label>
                      <Form.Control
                        type="text"
                        value={columnTitles.TODO}
                        onChange={(e) => handleTitleChange('TODO', e.target.value)}
                        placeholder="e.g., To-Do List, Backlog, New Tasks"
                      />
                    </Form.Group>
                  </Col>

                  <Col md={6} className="mb-3">
                    <Form.Group>
                      <Form.Label>
                        <strong>Second Column</strong>
                        <br />
                        <small className="text-muted">Tasks currently being worked on</small>
                      </Form.Label>
                      <Form.Control
                        type="text"
                        value={columnTitles.IN_PROGRESS}
                        onChange={(e) => handleTitleChange('IN_PROGRESS', e.target.value)}
                        placeholder="e.g., In Progress, Working On, Development"
                      />
                    </Form.Group>
                  </Col>
                </Row>

                <Row>
                  <Col md={6} className="mb-3">
                    <Form.Group>
                      <Form.Label>
                        <strong>Third Column</strong>
                        <br />
                        <small className="text-muted">Tasks waiting for review or approval</small>
                      </Form.Label>
                      <Form.Control
                        type="text"
                        value={columnTitles.REVIEW}
                        onChange={(e) => handleTitleChange('REVIEW', e.target.value)}
                        placeholder="e.g., Review, Testing, Quality Check"
                      />
                    </Form.Group>
                  </Col>

                  <Col md={6} className="mb-3">
                    <Form.Group>
                      <Form.Label>
                        <strong>Fourth Column</strong>
                        <br />
                        <small className="text-muted">Completed tasks</small>
                      </Form.Label>
                      <Form.Control
                        type="text"
                        value={columnTitles.DONE}
                        onChange={(e) => handleTitleChange('DONE', e.target.value)}
                        placeholder="e.g., Done, Completed, Finished"
                      />
                    </Form.Group>
                  </Col>
                </Row>

                <div className="text-center mt-4">
                  <Button 
                    variant="primary" 
                    size="lg"
                    onClick={saveChanges}
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <FaSave className="me-2" />
                        Save Column Titles
                      </>
                    )}
                  </Button>
                </div>
              </Form>

              <hr className="my-4" />

              <div className="bg-light p-3 rounded">
                <h6><strong>Preview:</strong></h6>
                <p className="mb-0">
                  Your Kanban boards will have these columns: 
                  <span className="fw-bold text-primary"> "{columnTitles.TODO}"</span> → 
                  <span className="fw-bold text-info"> "{columnTitles.IN_PROGRESS}"</span> → 
                  <span className="fw-bold text-warning"> "{columnTitles.REVIEW}"</span> → 
                  <span className="fw-bold text-success"> "{columnTitles.DONE}"</span>
                </p>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default SimpleKanbanConfig;
