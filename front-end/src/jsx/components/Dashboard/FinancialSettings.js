import React, { useState } from 'react';
import { Card, Nav, Tab, Alert } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import CategoryManagement from './CategoryManagement';
import ExpenseTypeManagement from './ExpenseTypeManagement';

const FinancialSettings = () => {
    const { auth } = useSelector(state => state.auth);
    const user = auth?.user;
    
    const [activeTab, setActiveTab] = useState('categories');

    // Check if user is ADMIN
    if (user?.userType !== 'ADMIN') {
        return (
            <div className="container-fluid">
                <div className="row">
                    <div className="col-12">
                        <Alert variant="warning">
                            <div className="d-flex align-items-center">
                                <i className="fas fa-exclamation-triangle fa-2x me-3"></i>
                                <div>
                                    <h5 className="mb-1">Access Restricted</h5>
                                    <p className="mb-0">Only ADMIN users can access financial settings and manage categories/types.</p>
                                </div>
                            </div>
                        </Alert>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="container-fluid">
            <div className="row">
                <div className="col-12">
                    <div className="d-flex justify-content-between align-items-center mb-4">
                        <div>
                            <h2 className="mb-1">
                                <i className="fas fa-cogs me-2"></i>Financial Settings
                            </h2>
                            <p className="text-muted mb-0">
                                Manage expense categories and types for your organization
                            </p>
                        </div>
                        <div className="d-flex align-items-center">
                            <span className="badge bg-primary me-2">
                                <i className="fas fa-user-shield me-1"></i>ADMIN ACCESS
                            </span>
                            <small className="text-muted">
                                Logged in as: {user?.firstName} {user?.lastName}
                            </small>
                        </div>
                    </div>

                    <Card>
                        <Card.Header className="bg-light">
                            <Nav variant="tabs" className="card-header-tabs">
                                <Nav.Item>
                                    <Nav.Link 
                                        active={activeTab === 'categories'}
                                        onClick={() => setActiveTab('categories')}
                                        className="d-flex align-items-center"
                                    >
                                        <i className="fas fa-tags me-2"></i>
                                        Expense Categories
                                    </Nav.Link>
                                </Nav.Item>
                                <Nav.Item>
                                    <Nav.Link 
                                        active={activeTab === 'types'}
                                        onClick={() => setActiveTab('types')}
                                        className="d-flex align-items-center"
                                    >
                                        <i className="fas fa-list me-2"></i>
                                        Expense Types
                                    </Nav.Link>
                                </Nav.Item>
                            </Nav>
                        </Card.Header>

                        <Card.Body className="p-0">
                            <Tab.Container activeKey={activeTab}>
                                <Tab.Content>
                                    <Tab.Pane eventKey="categories" active={activeTab === 'categories'}>
                                        {activeTab === 'categories' && (
                                            <div className="p-3">
                                                <div className="mb-3">
                                                    <h5 className="mb-1">
                                                        <i className="fas fa-info-circle text-info me-2"></i>
                                                        Expense Categories
                                                    </h5>
                                                    <p className="text-muted small mb-0">
                                                        Categories help organize expenses by purpose (Marketing, Labor, Equipment, etc.). 
                                                        These are used in budget allocations and expense tracking.
                                                    </p>
                                                </div>
                                                <CategoryManagement />
                                            </div>
                                        )}
                                    </Tab.Pane>
                                    
                                    <Tab.Pane eventKey="types" active={activeTab === 'types'}>
                                        {activeTab === 'types' && (
                                            <div className="p-3">
                                                <div className="mb-3">
                                                    <h5 className="mb-1">
                                                        <i className="fas fa-info-circle text-info me-2"></i>
                                                        Expense Types
                                                    </h5>
                                                    <p className="text-muted small mb-0">
                                                        Types classify expenses by nature (Labor, Material, Service, etc.). 
                                                        These help in expense analysis and reporting.
                                                    </p>
                                                </div>
                                                <ExpenseTypeManagement />
                                            </div>
                                        )}
                                    </Tab.Pane>
                                </Tab.Content>
                            </Tab.Container>
                        </Card.Body>
                    </Card>

                    {/* Help Section */}
                    <Card className="mt-4">
                        <Card.Header>
                            <h5 className="mb-0">
                                <i className="fas fa-question-circle me-2"></i>Help & Information
                            </h5>
                        </Card.Header>
                        <Card.Body>
                            <div className="row">
                                <div className="col-md-6">
                                    <h6><i className="fas fa-tags text-primary me-2"></i>Categories vs Types</h6>
                                    <ul className="list-unstyled small text-muted">
                                        <li><i className="fas fa-arrow-right me-2"></i><strong>Categories:</strong> Organize by purpose (Marketing, R&D, Operations)</li>
                                        <li><i className="fas fa-arrow-right me-2"></i><strong>Types:</strong> Classify by nature (Labor, Material, Service)</li>
                                        <li><i className="fas fa-arrow-right me-2"></i>An expense can have both a category and a type</li>
                                    </ul>
                                </div>
                                <div className="col-md-6">
                                    <h6><i className="fas fa-lightbulb text-warning me-2"></i>Best Practices</h6>
                                    <ul className="list-unstyled small text-muted">
                                        <li><i className="fas fa-check me-2"></i>Start with default categories/types and customize as needed</li>
                                        <li><i className="fas fa-check me-2"></i>Use clear, descriptive names for easy identification</li>
                                        <li><i className="fas fa-check me-2"></i>Assign unique colors for visual distinction</li>
                                        <li><i className="fas fa-check me-2"></i>Categories in use cannot be deleted</li>
                                    </ul>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default FinancialSettings;
