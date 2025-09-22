import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Breadcrumb, Alert, Spinner } from 'react-bootstrap';
import axios from '../../services/AxiosInstance';
import { toast } from 'react-toastify';
import GanttBoard from '../components/Gantt/GanttBoard';

const GanttPage = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);

  // Fetch project details
  useEffect(() => {
    const fetchProject = async () => {
      if (!projectId) return;

      try {
        const response = await axios.get(`/projects/${projectId}`);
        setProject(response.data);
      } catch (err) {
        console.error('Error fetching project:', err);
        setError('Failed to load project');
        toast.error('Failed to load project');
      } finally {
        setLoading(false);
      }
    };

    fetchProject();
  }, [projectId]);

  const handleGoBack = () => {
    navigate(`/project-details/${project.title}`);
  };

  const handleTaskSelect = (task) => {
    setSelectedTask(task);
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
              Gantt Chart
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
                          {project.members ? project.members.length : 0} members
                        </small>
                      </div>
                    </div>
                  </div>
                </Col>
                <Col xs="auto">
                  <div className="d-flex gap-2">
                    <Button 
                      variant="outline-primary" 
                      onClick={() => navigate(`/kanban/${projectId}`)}
                    >
                      <i className="fas fa-columns me-1"></i>
                      Kanban View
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

      {/* Gantt Chart */}
      <Row>
        <Col>
          <GanttBoard 
            projectId={projectId} 
            onTaskSelect={handleTaskSelect}
          />
        </Col>
      </Row>

      {/* Task Details Sidebar */}
      {selectedTask && (
        <Row className="mt-4">
          <Col>
            <Card>
              <Card.Header>
                <div className="d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">
                    <i className="fas fa-info-circle me-2"></i>
                    Task Details
                  </h5>
                  <Button 
                    variant="outline-secondary" 
                    size="sm"
                    onClick={() => setSelectedTask(null)}
                  >
                    <i className="fas fa-times"></i>
                  </Button>
                </div>
              </Card.Header>
              <Card.Body>
                <div className="row">
                  <div className="col-md-6">
                    <h6>{selectedTask.title}</h6>
                    {selectedTask.description && (
                      <p className="text-muted">{selectedTask.description}</p>
                    )}
                    <div className="mb-2">
                      <small className="text-muted">Assignee: </small>
                      <span className="fw-bold">
                        {selectedTask.assignee ? selectedTask.assignee.name : 'Unassigned'}
                      </span>
                    </div>
                    <div className="mb-2">
                      <small className="text-muted">Priority: </small>
                      <span className={`badge ${
                        selectedTask.priority === 'CRITICAL' ? 'bg-danger' :
                        selectedTask.priority === 'HIGH' ? 'bg-warning' :
                        selectedTask.priority === 'MEDIUM' ? 'bg-info' : 'bg-secondary'
                      }`}>
                        {selectedTask.priority}
                      </span>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="mb-2">
                      <small className="text-muted">Progress: </small>
                      <span className="fw-bold">{selectedTask.progress}%</span>
                      <div className="progress mt-1" style={{ height: '8px' }}>
                        <div 
                          className="progress-bar" 
                          style={{ width: `${selectedTask.progress}%` }}
                        ></div>
                      </div>
                    </div>
                    <div className="mb-2">
                      <small className="text-muted">Start Date: </small>
                      <span>{new Date(selectedTask.startAt).toLocaleDateString()}</span>
                    </div>
                    <div className="mb-2">
                      <small className="text-muted">Due Date: </small>
                      <span>{new Date(selectedTask.dueAt).toLocaleDateString()}</span>
                    </div>
                    <div className="mb-2">
                      <small className="text-muted">Estimated Hours: </small>
                      <span>{selectedTask.estimatedHours || 0}h</span>
                    </div>
                  </div>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}
    </Container>
  );
};

export default GanttPage;
