import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Badge, Alert, Row, Col, Dropdown } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axios';
import swal from 'sweetalert';

const ExpenseTypeManagement = () => {
    const { auth } = useSelector(state => state.auth);
    const user = auth?.user;
    
    const [expenseTypes, setExpenseTypes] = useState([]);
    const [typeStats, setTypeStats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingType, setEditingType] = useState(null);
    const [showStatsModal, setShowStatsModal] = useState(false);

    const [typeForm, setTypeForm] = useState({
        name: '',
        description: '',
        color: '#6c757d',
        icon: 'fas fa-tag'
    });

    // Predefined icons for expense types
    const iconOptions = [
        { value: 'fas fa-tag', label: 'Tag', icon: 'fas fa-tag' },
        { value: 'fas fa-users', label: 'Labor', icon: 'fas fa-users' },
        { value: 'fas fa-box', label: 'Material', icon: 'fas fa-box' },
        { value: 'fas fa-handshake', label: 'Service', icon: 'fas fa-handshake' },
        { value: 'fas fa-plane', label: 'Travel', icon: 'fas fa-plane' },
        { value: 'fas fa-tools', label: 'Equipment', icon: 'fas fa-tools' },
        { value: 'fas fa-code', label: 'Software', icon: 'fas fa-code' },
        { value: 'fas fa-car', label: 'Transport', icon: 'fas fa-car' },
        { value: 'fas fa-home', label: 'Rent', icon: 'fas fa-home' },
        { value: 'fas fa-utensils', label: 'Meals', icon: 'fas fa-utensils' },
        { value: 'fas fa-phone', label: 'Communication', icon: 'fas fa-phone' },
        { value: 'fas fa-file-invoice', label: 'Legal', icon: 'fas fa-file-invoice' },
        { value: 'fas fa-graduation-cap', label: 'Training', icon: 'fas fa-graduation-cap' },
        { value: 'fas fa-bullhorn', label: 'Marketing', icon: 'fas fa-bullhorn' },
        { value: 'fas fa-cog', label: 'Maintenance', icon: 'fas fa-cog' },
        { value: 'fas fa-ellipsis-h', label: 'Other', icon: 'fas fa-ellipsis-h' }
    ];

    // Color options
    const colorOptions = [
        '#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#1abc9c',
        '#3498db', '#9b59b6', '#34495e', '#95a5a6', '#e67e22',
        '#16a085', '#27ae60', '#2980b9', '#8e44ad', '#c0392b',
        '#d35400', '#6c757d', '#17a2b8', '#28a745', '#ffc107'
    ];

    useEffect(() => {
        fetchExpenseTypes();
    }, []);

    const fetchExpenseTypes = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get('/financial/expense-types');
            setExpenseTypes(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error('Error fetching expense types:', error);
            setExpenseTypes([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchTypeStats = async () => {
        try {
            const response = await axiosInstance.get('/financial/expense-types/stats');
            setTypeStats(Array.isArray(response.data) ? response.data : []);
            setShowStatsModal(true);
        } catch (error) {
            console.error('Error fetching type stats:', error);
            swal('Error', 'Failed to fetch expense type statistics', 'error');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingType) {
                await axiosInstance.put(`/financial/expense-types/${editingType._id}`, typeForm);
                swal('Success!', 'Expense type updated successfully', 'success');
            } else {
                await axiosInstance.post('/financial/expense-types', typeForm);
                swal('Success!', 'Expense type created successfully', 'success');
            }

            setShowModal(false);
            resetForm();
            fetchExpenseTypes();
        } catch (error) {
            console.error('Error saving expense type:', error);
            const errorMessage = error.response?.data?.error || 'Failed to save expense type';
            swal('Error', errorMessage, 'error');
        }
    };

    const handleEdit = (expenseType) => {
        setEditingType(expenseType);
        setTypeForm({
            name: expenseType.name,
            description: expenseType.description || '',
            color: expenseType.color,
            icon: expenseType.icon
        });
        setShowModal(true);
    };

    const handleDelete = async (typeId) => {
        const result = await swal({
            title: 'Are you sure?',
            text: 'This expense type will be permanently deleted. Types in use cannot be deleted.',
            icon: 'warning',
            buttons: true,
            dangerMode: true,
        });

        if (result) {
            try {
                await axiosInstance.delete(`/financial/expense-types/${typeId}`);
                swal('Deleted!', 'Expense type has been deleted.', 'success');
                fetchExpenseTypes();
            } catch (error) {
                console.error('Error deleting expense type:', error);
                const errorMessage = error.response?.data?.error || 'Failed to delete expense type';
                swal('Error', errorMessage, 'error');
            }
        }
    };

    const handleInitializeDefaults = async () => {
        const result = await swal({
            title: 'Initialize Default Expense Types?',
            text: 'This will create a set of default expense types.',
            icon: 'question',
            buttons: true,
        });

        if (result) {
            try {
                await axiosInstance.post('/financial/expense-types/initialize-defaults');
                swal('Success!', 'Default expense types initialized successfully', 'success');
                fetchExpenseTypes();
            } catch (error) {
                console.error('Error initializing expense types:', error);
                const errorMessage = error.response?.data?.error || 'Failed to initialize expense types';
                swal('Error', errorMessage, 'error');
            }
        }
    };

    const resetForm = () => {
        setEditingType(null);
        setTypeForm({
            name: '',
            description: '',
            color: '#6c757d',
            icon: 'fas fa-tag'
        });
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    // Check if user is ADMIN
    if (user?.userType !== 'ADMIN') {
        return (
            <Alert variant="warning">
                <h5>Access Restricted</h5>
                <p>Only ADMIN users can manage expense types.</p>
            </Alert>
        );
    }

    if (loading) {
        return (
            <div className="d-flex justify-content-center py-4">
                <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                </div>
            </div>
        );
    }

    return (
        <div>
            <Card>
                <Card.Header>
                    <div className="d-flex justify-content-between align-items-center">
                        <h4 className="card-title mb-0">
                            <i className="fas fa-list me-2"></i>Expense Type Management
                        </h4>
                        <div className="d-flex gap-2">
                            <Button 
                                variant="outline-info" 
                                size="sm"
                                onClick={fetchTypeStats}
                            >
                                <i className="fas fa-chart-bar me-2"></i>View Statistics
                            </Button>
                            {expenseTypes.length === 0 && (
                                <Button 
                                    variant="outline-warning" 
                                    size="sm"
                                    onClick={handleInitializeDefaults}
                                >
                                    <i className="fas fa-magic me-2"></i>Initialize Defaults
                                </Button>
                            )}
                            <Button variant="primary" onClick={() => setShowModal(true)}>
                                <i className="fas fa-plus me-2"></i>Add Type
                            </Button>
                        </div>
                    </div>
                </Card.Header>

                <Card.Body className="p-0">
                    {expenseTypes.length === 0 ? (
                        <Alert variant="info" className="m-3">
                            <h5>No Expense Types Found</h5>
                            <p>Create expense types to categorize your expenses by nature (Labor, Material, etc.). You can start with default types or create custom ones.</p>
                        </Alert>
                    ) : (
                        <Table responsive hover className="mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>Type</th>
                                    <th>Description</th>
                                    <th>Classification</th>
                                    <th>Created By</th>
                                    <th>Created Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {expenseTypes.map((type) => (
                                    <tr key={type._id}>
                                        <td>
                                            <div className="d-flex align-items-center">
                                                <span 
                                                    className="badge me-2"
                                                    style={{
                                                        backgroundColor: type.color,
                                                        color: '#fff'
                                                    }}
                                                >
                                                    <i className={`${type.icon} me-1`}></i>
                                                    {type.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <small className="text-muted">
                                                {type.description || 'No description'}
                                            </small>
                                        </td>
                                        <td>
                                            <Badge bg={type.isDefault ? 'success' : 'primary'}>
                                                {type.isDefault ? 'Default' : 'Custom'}
                                            </Badge>
                                        </td>
                                        <td>
                                            {type.createdBy ? 
                                                `${type.createdBy.firstName} ${type.createdBy.lastName}` : 
                                                'System'
                                            }
                                        </td>
                                        <td>
                                            {new Date(type.createdAt).toLocaleDateString()}
                                        </td>
                                        <td>
                                            <Dropdown>
                                                <Dropdown.Toggle variant="outline-secondary" size="sm">
                                                    <i className="fas fa-ellipsis-v"></i>
                                                </Dropdown.Toggle>
                                                <Dropdown.Menu>
                                                    <Dropdown.Item onClick={() => handleEdit(type)}>
                                                        <i className="fas fa-edit me-2"></i>Edit
                                                    </Dropdown.Item>
                                                    <Dropdown.Item 
                                                        onClick={() => handleDelete(type._id)}
                                                        className="text-danger"
                                                    >
                                                        <i className="fas fa-trash me-2"></i>Delete
                                                    </Dropdown.Item>
                                                </Dropdown.Menu>
                                            </Dropdown>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            {/* Add/Edit Type Modal */}
            <Modal show={showModal} onHide={() => { setShowModal(false); resetForm(); }} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>
                        {editingType ? 'Edit Expense Type' : 'Add New Expense Type'}
                    </Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <Row>
                            <Col md={8}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Type Name *</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={typeForm.name}
                                        onChange={(e) => setTypeForm({...typeForm, name: e.target.value})}
                                        required
                                        placeholder="e.g., CONSULTING"
                                        style={{ textTransform: 'uppercase' }}
                                    />
                                    <Form.Text className="text-muted">
                                        Type names are automatically converted to uppercase
                                    </Form.Text>
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Color</Form.Label>
                                    <div className="d-flex flex-wrap gap-1">
                                        {colorOptions.map(color => (
                                            <div
                                                key={color}
                                                className={`color-picker-option ${typeForm.color === color ? 'selected' : ''}`}
                                                style={{
                                                    width: '30px',
                                                    height: '30px',
                                                    backgroundColor: color,
                                                    cursor: 'pointer',
                                                    border: typeForm.color === color ? '3px solid #000' : '1px solid #ddd',
                                                    borderRadius: '4px'
                                                }}
                                                onClick={() => setTypeForm({...typeForm, color})}
                                            />
                                        ))}
                                    </div>
                                </Form.Group>
                            </Col>
                        </Row>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Description</Form.Label>
                            <Form.Control
                                as="textarea"
                                rows={3}
                                value={typeForm.description}
                                onChange={(e) => setTypeForm({...typeForm, description: e.target.value})}
                                placeholder="Brief description of this expense type..."
                            />
                        </Form.Group>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Icon</Form.Label>
                            <div className="row">
                                {iconOptions.map(option => (
                                    <div key={option.value} className="col-2 mb-2">
                                        <div
                                            className={`text-center p-2 border rounded cursor-pointer ${typeForm.icon === option.value ? 'bg-primary text-white' : 'bg-light'}`}
                                            style={{ cursor: 'pointer' }}
                                            onClick={() => setTypeForm({...typeForm, icon: option.value})}
                                            title={option.label}
                                        >
                                            <i className={option.icon}></i>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Form.Group>

                        {/* Preview */}
                        <Form.Group className="mb-3">
                            <Form.Label>Preview</Form.Label>
                            <div className="p-3 border rounded bg-light">
                                <span 
                                    className="badge"
                                    style={{
                                        backgroundColor: typeForm.color,
                                        color: '#fff',
                                        fontSize: '14px'
                                    }}
                                >
                                    <i className={`${typeForm.icon} me-2`}></i>
                                    {typeForm.name.toUpperCase() || 'TYPE NAME'}
                                </span>
                                {typeForm.description && (
                                    <div className="mt-2 text-muted small">
                                        {typeForm.description}
                                    </div>
                                )}
                            </div>
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => { setShowModal(false); resetForm(); }}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            {editingType ? 'Update Type' : 'Create Type'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Type Statistics Modal */}
            <Modal show={showStatsModal} onHide={() => setShowStatsModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Expense Type Usage Statistics</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {typeStats.length === 0 ? (
                        <Alert variant="info">No usage statistics available.</Alert>
                    ) : (
                        <Table responsive>
                            <thead>
                                <tr>
                                    <th>Type</th>
                                    <th>Expenses</th>
                                    <th>Total Amount</th>
                                    <th>Classification</th>
                                    <th>Created</th>
                                </tr>
                            </thead>
                            <tbody>
                                {typeStats.map((stat) => (
                                    <tr key={stat.typeId}>
                                        <td>
                                            <strong>{stat.typeName}</strong>
                                        </td>
                                        <td>
                                            <Badge bg="info">{stat.expenseCount}</Badge>
                                        </td>
                                        <td>
                                            {formatCurrency(stat.totalExpenseAmount)}
                                        </td>
                                        <td>
                                            <Badge bg={stat.isDefault ? 'success' : 'primary'}>
                                                {stat.isDefault ? 'Default' : 'Custom'}
                                            </Badge>
                                        </td>
                                        <td>
                                            {new Date(stat.createdAt).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowStatsModal(false)}>
                        Close
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default ExpenseTypeManagement;
