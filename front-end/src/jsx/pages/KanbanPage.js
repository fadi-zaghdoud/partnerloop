import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Breadcrumb, Spinner, Alert } from 'react-bootstrap';
import KanbanBoard from '../components/Dashboard/Kanban/KanbanBoard';
import ProjectService from '../../services/ProjectService';

const KanbanPage = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [projectMembers, setProjectMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (projectId) {
      fetchProject();
    }
  }, [projectId]);

  const fetchProject = async () => {
    try {
      setLoading(true);
      const projectData = await ProjectService.getProject(projectId);
      setProject(projectData);
      setProjectMembers(projectData.members || []);
    } catch (err) {
      console.error('Error fetching project:', err);
      setError('Failed to load project details');
    } finally {
      setLoading(false);
    }
  };

  const handleGoBack = () => {
    navigate(`/project-details/${project.title}`);
  };

  if (loading) {
    return (
      <Container fluid className="py-4">
        <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
          <Spinner animation="border" variant="primary" />
          <span className="ms-2">Loading project...</span>
        </div>
      </Container>
    );
  }

  if (error || !project) {
    return (
      <Container fluid className="py-4">
        <Alert variant="danger">
          <Alert.Heading>Error Loading Project</Alert.Heading>
          <p>{error || 'Project not found'}</p>
          <div className="d-flex gap-2">
            <Button variant="outline-danger" onClick={handleGoBack}>
              Back to Projects
            </Button>
            <Button variant="outline-secondary" onClick={() => window.location.reload()}>
              Retry
            </Button>
          </div>
        </Alert>
      </Container>
    );
  }

  return (
    <Container fluid className="py-4">
      {/* Breadcrumb Navigation */}
      <Row className="mb-4">
        <Col>
          <Breadcrumb>
            <Breadcrumb.Item onClick={() => navigate('/project')} style={{ cursor: 'pointer' }}>
              Projects
            </Breadcrumb.Item>
            <Breadcrumb.Item onClick={handleGoBack} style={{ cursor: 'pointer' }}>
              {project.title}
            </Breadcrumb.Item>
            <Breadcrumb.Item active>
              Kanban Board
            </Breadcrumb.Item>
          </Breadcrumb>
        </Col>
      </Row>

      {/* Project Header */}
      <Row className="mb-4">
        <Col>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <Row className="align-items-center">
                <Col>
                  <div className="d-flex align-items-center">
                    <div className="project-avatar me-3">
                      {project.projectAvatar ? (
                        <img 
                          src={project.projectAvatar} 
                          alt={project.title} 
                          className="rounded-circle"
                          style={{ width: '50px', height: '50px', objectFit: 'cover' }}
                        />
                      ) : (
                        <div 
                          className="rounded-circle bg-primary d-flex align-items-center justify-content-center text-white"
                          style={{ width: '50px', height: '50px' }}
                        >
                          {project.title.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="mb-1">{project.title}</h3>
                      <p className="text-muted mb-0">{project.description}</p>
                      <div className="d-flex gap-3 mt-2">
                        <small className="text-muted">
                          <i className="fas fa-user me-1"></i>
                          Client: {project.client}
                        </small>
                        <small className="text-muted">
                          <i className="fas fa-calendar me-1"></i>
                          {new Date(project.startDate).toLocaleDateString()} - {new Date(project.endDate).toLocaleDateString()}
                        </small>
                        <small className="text-muted">
                          <i className="fas fa-users me-1"></i>
                          {projectMembers ? projectMembers.length : 0} members
                        </small>
                      </div>
                    </div>
                  </div>
                </Col>
                <Col xs="auto">
                  <div className="d-flex gap-2">
                    <Button 
                      variant="outline-primary" 
                      onClick={() => navigate(`/gantt/${projectId}`)}
                    >
                      <i className="fas fa-chart-gantt me-1"></i>
                      Gantt View
                    </Button>
                    <Button variant="outline-secondary" onClick={handleGoBack}>
                      <i className="fas fa-arrow-left me-1"></i>
                      Back to Project
                    </Button>
                  </div>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Kanban Board */}
      <Row>
        <Col>
          <KanbanBoard project={{...project, members: projectMembers}} />
        </Col>
      </Row>
    </Container>
  );
};

export default KanbanPage;
