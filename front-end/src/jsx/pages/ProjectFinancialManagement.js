import React, { useState, useEffect } from 'react';
import { Tab, Nav, Alert, Button, Row, Col, Card } from 'react-bootstrap';
import { useParams, useNavigate } from 'react-router-dom';
import FinancialDashboard from '../components/Dashboard/FinancialDashboard';
import ExpenseManagement from '../components/Dashboard/ExpenseManagement';
import BudgetAllocationManagement from '../components/Dashboard/BudgetAllocationManagement';
import FinancialReports from '../components/Dashboard/FinancialReports';
import axiosInstance from '../../utils/axios';

const ProjectFinancialManagement = () => {
    const { projectTitle } = useParams();
    const navigate = useNavigate();
    const [project, setProject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('dashboard');

    useEffect(() => {
        fetchProject();
    }, [projectTitle]);

    const fetchProject = async () => {
        try {
            setLoading(true);
            const decodedTitle = decodeURIComponent(projectTitle);
            const response = await axiosInstance.get(`/projects/title/${encodeURIComponent(decodedTitle)}`);
            setProject(response.data);
        } catch (error) {
            console.error('Error fetching project:', error);
            setError('Project not found');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ height: '400px' }}>
                <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                </div>
            </div>
        );
    }

    if (error || !project) {
        return (
            <Alert variant="danger" className="text-center">
                <h4>{error || 'Project not found'}</h4>
                <Button 
                    variant="primary" 
                    onClick={() => navigate('/projects')}
                    className="mt-3"
                >
                    <i className="fas fa-arrow-left me-2"></i>Back to Projects
                </Button>
            </Alert>
        );
    }

    return (
        <>
            {/* Page Header */}
            <div className="page-titles">
                <ol className="breadcrumb">
                    <li className="breadcrumb-item">
                        <a href="/projects">Projects</a>
                    </li>
                    <li className="breadcrumb-item">
                        <a href={`/project-details/${encodeURIComponent(project.title)}`}>
                            {project.title}
                        </a>
                    </li>
                    <li className="breadcrumb-item active">Financial Management</li>
                </ol>
            </div>

            <Row>
                <Col xl={12}>
                    <Card>
                        <Card.Header>
                            <Card.Title>Financial Management - {project.title}</Card.Title>
                        </Card.Header>
                        <Card.Body>
                            {/* Navigation Tabs */}
                            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
                                <Nav variant="tabs" className="nav-tabs-responsive mb-4">
                                    <Nav.Item>
                                        <Nav.Link eventKey="dashboard">
                                            <i className="fas fa-tachometer-alt me-2"></i>
                                            Dashboard
                                        </Nav.Link>
                                    </Nav.Item>
                                    <Nav.Item>
                                        <Nav.Link eventKey="reports">
                                            <i className="fas fa-chart-line me-2"></i>
                                            Reports
                                        </Nav.Link>
                                    </Nav.Item>
                                </Nav>

                                <Tab.Content>
                                    <Tab.Pane eventKey="dashboard">
                                        <FinancialDashboard projectId={project._id} />
                                    </Tab.Pane>
                                    
                                    <Tab.Pane eventKey="reports">
                                        <FinancialReports projectId={project._id} />
                                    </Tab.Pane>
                                </Tab.Content>
                            </Tab.Container>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </>
    );
};

export default ProjectFinancialManagement;
