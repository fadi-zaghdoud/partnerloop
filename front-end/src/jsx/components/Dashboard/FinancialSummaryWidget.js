import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Button, Alert } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import axiosInstance from '../../../utils/axios';

const FinancialSummaryWidget = ({ projectId, projectTitle }) => {
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (projectId) {
            fetchFinancialSummary();
        }
    }, [projectId]);

    const fetchFinancialSummary = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get(`/financial/projects/${projectId}/dashboard`);
            setSummary(response.data);
        } catch (error) {
            console.error('Error fetching financial summary:', error);
            if (error.response?.status === 404) {
                setError('No financial data available');
            } else {
                setError('Failed to load financial data');
            }
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount || 0);
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'WITHIN_BUDGET': return 'success';
            case 'NEAR_LIMIT': return 'warning';
            case 'OVER_BUDGET': return 'danger';
            default: return 'secondary';
        }
    };

    if (loading) {
        return (
            <Card>
                <Card.Header>
                    <h5 className="card-title mb-0">Financial Summary</h5>
                </Card.Header>
                <Card.Body>
                    <div className="text-center py-3">
                        <div className="spinner-border spinner-border-sm text-primary" role="status">
                            <span className="sr-only">Loading...</span>
                        </div>
                    </div>
                </Card.Body>
            </Card>
        );
    }

    if (error) {
        return (
            <Card>
                <Card.Header>
                    <h5 className="card-title mb-0">Financial Summary</h5>
                </Card.Header>
                <Card.Body>
                    <Alert variant="info" className="mb-0">
                        <div className="d-flex justify-content-between align-items-center">
                            <span>{error}</span>
                            <Link 
                                to={`/project-financial/${encodeURIComponent(projectTitle)}`}
                                className="btn btn-sm btn-primary"
                            >
                                Setup Finance
                            </Link>
                        </div>
                    </Alert>
                </Card.Body>
            </Card>
        );
    }

    return (
        <Card>
            <Card.Header>
                <div className="d-flex justify-content-between align-items-center">
                    <h5 className="card-title mb-0">Financial Summary</h5>
                    <Link 
                        to={`/project-financial/${encodeURIComponent(projectTitle)}`}
                        className="btn btn-sm btn-primary"
                    >
                        <i className="fas fa-chart-line me-1"></i>
                        View Details
                    </Link>
                </div>
            </Card.Header>
            <Card.Body>
                {/* Budget Status */}
                <div className="mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="text-muted">Budget Status</span>
                        <span className={`badge badge-${getStatusColor(summary.budget?.status)}`}>
                            {summary.budget?.status?.replace('_', ' ')}
                        </span>
                    </div>
                    <div className="progress" style={{ height: '8px' }}>
                        <div 
                            className={`progress-bar bg-${getStatusColor(summary.budget?.status)}`}
                            style={{ width: `${Math.min(summary.budget?.utilizationPercentage || 0, 100)}%` }}
                        ></div>
                    </div>
                    <div className="d-flex justify-content-between mt-1">
                        <small className="text-muted">
                            {formatCurrency(summary.budget?.spent)} spent
                        </small>
                        <small className="text-muted">
                            {formatCurrency(summary.budget?.total)} total
                        </small>
                    </div>
                </div>

                {/* Key Metrics */}
                <Row className="g-2">
                    <Col sm={6}>
                        <div className="metric-item">
                            <div className="metric-value text-success">
                                {formatCurrency(summary.budget?.remaining)}
                            </div>
                            <div className="metric-label text-muted">Remaining</div>
                        </div>
                    </Col>
                    <Col sm={6}>
                        <div className="metric-item">
                            <div className="metric-value text-primary">
                                {summary.recentExpenses?.length || 0}
                            </div>
                            <div className="metric-label text-muted">Expenses This Month</div>
                        </div>
                    </Col>
                </Row>

                {/* Recent Expenses */}
                {summary.recentExpenses && summary.recentExpenses.length > 0 && (
                    <div className="mt-3">
                        <h6 className="mb-2">Recent Expenses</h6>
                        {summary.recentExpenses.slice(0, 3).map((expense, index) => (
                            <div key={index} className="d-flex justify-content-between align-items-center mb-2">
                                <div>
                                    <div className="font-weight-bold">{expense.title}</div>
                                    <small className="text-muted">{expense.category}</small>
                                </div>
                                <div className="text-end">
                                    <div className="font-weight-bold">{formatCurrency(expense.amount)}</div>
                                    <small className="text-muted">
                                        {new Date(expense.date).toLocaleDateString()}
                                    </small>
                                </div>
                            </div>
                        ))}
                        {summary.recentExpenses.length > 3 && (
                            <div className="text-center mt-2">
                                <Link 
                                    to={`/project-financial/${encodeURIComponent(projectTitle)}`}
                                    className="btn btn-sm btn-outline-primary"
                                >
                                    View All Expenses
                                </Link>
                            </div>
                        )}
                    </div>
                )}

                {/* AI Insights */}
                {summary.aiInsights && (
                    <div className="mt-3 pt-3 border-top">
                        <div className="d-flex align-items-center mb-2">
                            <i className="fas fa-robot text-primary me-2"></i>
                            <h6 className="mb-0">AI Insight</h6>
                        </div>
                        <p className="text-muted mb-0 small">
                            {summary.aiInsights.overallInsight}
                        </p>
                    </div>
                )}
            </Card.Body>
        </Card>
    );
};

export default FinancialSummaryWidget;
