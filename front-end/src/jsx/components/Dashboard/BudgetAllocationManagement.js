import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Badge, Alert, Row, Col, ProgressBar } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axios';
import swal from 'sweetalert';

const BudgetAllocationManagement = ({ projectId }) => {
    const { auth } = useSelector(state => state.auth);
    const user = auth?.user;
    
    const [allocations, setAllocations] = useState([]);
    const [categories, setCategories] = useState([]);
    const [projectBudget, setProjectBudget] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingAllocation, setEditingAllocation] = useState(null);

    const [allocationForm, setAllocationForm] = useState({
        categoryId: '',
        allocatedAmount: '',
        notes: ''
    });

    useEffect(() => {
        fetchAllocations();
        fetchCategories();
        fetchProjectBudget();
    }, [projectId]);

    const fetchAllocations = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get(`/financial/projects/${projectId}/allocations`);
            setAllocations(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error('Error fetching allocations:', error);
            setAllocations([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const response = await axiosInstance.get('/financial/categories');
            setCategories(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error('Error fetching categories:', error);
            setCategories([]);
        }
    };

    const fetchProjectBudget = async () => {
        try {
            const response = await axiosInstance.get(`/financial/projects/${projectId}/budget`);
            setProjectBudget(response.data);
        } catch (error) {
            console.error('Error fetching project budget:', error);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const allocationData = {
                projectId,
                categoryId: allocationForm.categoryId,
                allocatedAmount: parseFloat(allocationForm.allocatedAmount),
                notes: allocationForm.notes
            };

            if (editingAllocation) {
                await axiosInstance.put(`/financial/allocations/${editingAllocation._id}`, allocationData);
                swal('Success!', 'Budget allocation updated successfully', 'success');
            } else {
                await axiosInstance.post(`/financial/projects/${projectId}/allocations`, allocationData);
                swal('Success!', 'Budget allocation created successfully', 'success');
            }

            setShowModal(false);
            resetForm();
            fetchAllocations();
            fetchProjectBudget();
        } catch (error) {
            console.error('Error saving allocation:', error);
            swal('Error', error.response?.data?.error || 'Failed to save allocation', 'error');
        }
    };

    const handleEdit = (allocation) => {
        setEditingAllocation(allocation);
        setAllocationForm({
            categoryId: allocation.categoryId._id,
            allocatedAmount: allocation.allocatedAmount.toString(),
            notes: allocation.notes || ''
        });
        setShowModal(true);
    };

    const handleDelete = async (allocationId) => {
        const result = await swal({
            title: 'Are you sure?',
            text: 'This budget allocation will be permanently deleted.',
            icon: 'warning',
            buttons: true,
            dangerMode: true,
        });

        if (result) {
            try {
                await axiosInstance.delete(`/financial/allocations/${allocationId}`);
                swal('Deleted!', 'Budget allocation has been deleted.', 'success');
                fetchAllocations();
                fetchProjectBudget();
            } catch (error) {
                console.error('Error deleting allocation:', error);
                swal('Error', 'Failed to delete allocation', 'error');
            }
        }
    };

    const resetForm = () => {
        setEditingAllocation(null);
        setAllocationForm({
            categoryId: '',
            allocatedAmount: '',
            notes: ''
        });
    };

    const getUtilizationVariant = (percentage) => {
        if (percentage > 90) return 'danger';
        if (percentage > 75) return 'warning';
        return 'success';
    };

    const getStatusBadge = (status) => {
        const statusConfig = {
            WITHIN_BUDGET: { variant: 'success', text: 'Within Budget' },
            NEAR_LIMIT: { variant: 'warning', text: 'Near Limit' },
            OVER_BUDGET: { variant: 'danger', text: 'Over Budget' }
        };
        return statusConfig[status] || { variant: 'secondary', text: status };
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const getTotalAllocated = () => {
        return allocations.reduce((total, allocation) => total + allocation.allocatedAmount, 0);
    };

    const getRemainingBudget = () => {
        if (!projectBudget) return 0;
        return projectBudget.totalBudget - getTotalAllocated();
    };

    const getAvailableCategories = () => {
        const allocatedCategoryIds = allocations.map(allocation => allocation.categoryId._id);
        return categories.filter(category => !allocatedCategoryIds.includes(category._id));
    };

    if (loading) {
        return (
            <div className="d-flex justify-content-center py-4">
                <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                </div>
            </div>
        );
    }

    if (!projectBudget) {
        return (
            <Alert variant="warning">
                <h5>No Project Budget Found</h5>
                <p>Please create a project budget first before managing allocations.</p>
            </Alert>
        );
    }

    return (
        <div>
            {/* Budget Overview */}
            <Row className="mb-4">
                <Col md={3}>
                    <Card className="card-widget">
                        <Card.Body>
                            <div className="media">
                                <span className="avatar bg-primary">
                                    <i className="fas fa-wallet"></i>
                                </span>
                                <div className="media-body">
                                    <p className="text-muted mb-1">Total Budget</p>
                                    <h4 className="mb-0">{formatCurrency(projectBudget.totalBudget)}</h4>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="card-widget">
                        <Card.Body>
                            <div className="media">
                                <span className="avatar bg-info">
                                    <i className="fas fa-chart-pie"></i>
                                </span>
                                <div className="media-body">
                                    <p className="text-muted mb-1">Total Allocated</p>
                                    <h4 className="mb-0">{formatCurrency(getTotalAllocated())}</h4>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="card-widget">
                        <Card.Body>
                            <div className="media">
                                <span className="avatar bg-success">
                                    <i className="fas fa-piggy-bank"></i>
                                </span>
                                <div className="media-body">
                                    <p className="text-muted mb-1">Remaining</p>
                                    <h4 className="mb-0">{formatCurrency(getRemainingBudget())}</h4>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="card-widget">
                        <Card.Body>
                            <div className="media">
                                <span className="avatar bg-warning">
                                    <i className="fas fa-percentage"></i>
                                </span>
                                <div className="media-body">
                                    <p className="text-muted mb-1">Allocated %</p>
                                    <h4 className="mb-0">
                                        {((getTotalAllocated() / projectBudget.totalBudget) * 100).toFixed(1)}%
                                    </h4>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Budget Allocation Table */}
            <Card>
                <Card.Header>
                    <div className="d-flex justify-content-between align-items-center">
                        <h4 className="card-title mb-0">Budget Allocations</h4>
                        <Button 
                            variant="primary" 
                            onClick={() => setShowModal(true)}
                            disabled={getAvailableCategories().length === 0}
                        >
                            <i className="fas fa-plus me-2"></i>Add Allocation
                        </Button>
                        {user?.userType === 'ADMIN' && (
                            <Button 
                                variant="outline-secondary" 
                                size="sm"
                                onClick={() => window.location.href = '/financial-settings'}
                                title="Manage categories and types"
                            >
                                <i className="fas fa-cogs me-2"></i>Settings
                            </Button>
                        )}
                    </div>
                </Card.Header>

                <Card.Body className="p-0">
                    {allocations.length === 0 ? (
                        <Alert variant="info" className="m-3">
                            No budget allocations found. Create allocations to distribute your project budget across different categories.
                        </Alert>
                    ) : (
                        <Table responsive hover className="mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>Category</th>
                                    <th>Allocated Amount</th>
                                    <th>Spent Amount</th>
                                    <th>Remaining</th>
                                    <th>Utilization</th>
                                    <th>Status</th>
                                    <th>Notes</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {allocations.map((allocation) => {
                                    const statusBadge = getStatusBadge(allocation.status);
                                    const utilizationPercentage = allocation.utilizationPercentage || 0;
                                    
                                    return (
                                        <tr key={allocation._id}>
                                            <td>
                                                <div className="d-flex align-items-center">
                                                    <span 
                                                        className="badge me-2"
                                                        style={{
                                                            backgroundColor: allocation.categoryId.color,
                                                            color: '#fff'
                                                        }}
                                                    >
                                                        <i className={`fas ${allocation.categoryId.icon} me-1`}></i>
                                                        {allocation.categoryId.name}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <strong>{formatCurrency(allocation.allocatedAmount)}</strong>
                                            </td>
                                            <td>
                                                {formatCurrency(allocation.spentAmount || 0)}
                                            </td>
                                            <td>
                                                {formatCurrency(allocation.allocatedAmount - (allocation.spentAmount || 0))}
                                            </td>
                                            <td>
                                                <div style={{ minWidth: '120px' }}>
                                                    <ProgressBar 
                                                        now={utilizationPercentage} 
                                                        variant={getUtilizationVariant(utilizationPercentage)}
                                                        label={`${utilizationPercentage.toFixed(1)}%`}
                                                        style={{ height: '20px' }}
                                                    />
                                                </div>
                                            </td>
                                            <td>
                                                <Badge bg={statusBadge.variant}>{statusBadge.text}</Badge>
                                            </td>
                                            <td>
                                                {allocation.notes && (
                                                    <span 
                                                        title={allocation.notes}
                                                        style={{ cursor: 'help' }}
                                                    >
                                                        <i className="fas fa-info-circle text-muted"></i>
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <Button
                                                    variant="outline-primary"
                                                    size="sm"
                                                    className="me-2"
                                                    onClick={() => handleEdit(allocation)}
                                                >
                                                    <i className="fas fa-edit"></i>
                                                </Button>
                                                <Button
                                                    variant="outline-danger"
                                                    size="sm"
                                                    onClick={() => handleDelete(allocation._id)}
                                                >
                                                    <i className="fas fa-trash"></i>
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            {/* Add/Edit Allocation Modal */}
            <Modal show={showModal} onHide={() => { setShowModal(false); resetForm(); }}>
                <Modal.Header closeButton>
                    <Modal.Title>
                        {editingAllocation ? 'Edit Budget Allocation' : 'Add Budget Allocation'}
                    </Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <Form.Group className="mb-3">
                            <Form.Label>Category *</Form.Label>
                            <Form.Select
                                value={allocationForm.categoryId}
                                onChange={(e) => setAllocationForm({...allocationForm, categoryId: e.target.value})}
                                required
                                disabled={editingAllocation}
                            >
                                <option value="">Select Category</option>
                                {editingAllocation ? (
                                    <option value={editingAllocation.categoryId._id}>
                                        {editingAllocation.categoryId.name}
                                    </option>
                                ) : (
                                    getAvailableCategories().map(category => (
                                        <option key={category._id} value={category._id}>
                                            {category.name}
                                        </option>
                                    ))
                                )}
                            </Form.Select>
                        </Form.Group>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Allocated Amount *</Form.Label>
                            <Form.Control
                                type="number"
                                step="0.01"
                                min="0"
                                max={editingAllocation ? 
                                    editingAllocation.allocatedAmount + getRemainingBudget() : 
                                    getRemainingBudget()
                                }
                                value={allocationForm.allocatedAmount}
                                onChange={(e) => setAllocationForm({...allocationForm, allocatedAmount: e.target.value})}
                                required
                            />
                            <Form.Text className="text-muted">
                                Remaining budget: {formatCurrency(getRemainingBudget())}
                            </Form.Text>
                        </Form.Group>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Notes</Form.Label>
                            <Form.Control
                                as="textarea"
                                rows={3}
                                value={allocationForm.notes}
                                onChange={(e) => setAllocationForm({...allocationForm, notes: e.target.value})}
                                placeholder="Optional notes about this allocation..."
                            />
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => { setShowModal(false); resetForm(); }}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            {editingAllocation ? 'Update Allocation' : 'Create Allocation'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </div>
    );
};

export default BudgetAllocationManagement;
