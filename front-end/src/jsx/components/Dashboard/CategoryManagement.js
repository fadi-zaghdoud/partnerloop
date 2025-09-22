import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Badge, Alert, Row, Col, Dropdown } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axios';
import swal from 'sweetalert';

const CategoryManagement = () => {
    const { auth } = useSelector(state => state.auth);
    const user = auth?.user;
    
    const [categories, setCategories] = useState([]);
    const [categoryStats, setCategoryStats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [showStatsModal, setShowStatsModal] = useState(false);

    const [categoryForm, setCategoryForm] = useState({
        name: '',
        description: '',
        color: '#3498db',
        icon: 'fas fa-dollar-sign'
    });

    // Predefined icons to choose from
    const iconOptions = [
        { value: 'fas fa-dollar-sign', label: 'Dollar Sign', icon: 'fas fa-dollar-sign' },
        { value: 'fas fa-users', label: 'Users', icon: 'fas fa-users' },
        { value: 'fas fa-tools', label: 'Tools', icon: 'fas fa-tools' },
        { value: 'fas fa-code', label: 'Code', icon: 'fas fa-code' },
        { value: 'fas fa-plane', label: 'Plane', icon: 'fas fa-plane' },
        { value: 'fas fa-bullhorn', label: 'Megaphone', icon: 'fas fa-bullhorn' },
        { value: 'fas fa-handshake', label: 'Handshake', icon: 'fas fa-handshake' },
        { value: 'fas fa-graduation-cap', label: 'Graduation Cap', icon: 'fas fa-graduation-cap' },
        { value: 'fas fa-wifi', label: 'WiFi', icon: 'fas fa-wifi' },
        { value: 'fas fa-paperclip', label: 'Paperclip', icon: 'fas fa-paperclip' },
        { value: 'fas fa-cog', label: 'Settings', icon: 'fas fa-cog' },
        { value: 'fas fa-chart-line', label: 'Chart', icon: 'fas fa-chart-line' },
        { value: 'fas fa-building', label: 'Building', icon: 'fas fa-building' },
        { value: 'fas fa-car', label: 'Car', icon: 'fas fa-car' },
        { value: 'fas fa-laptop', label: 'Laptop', icon: 'fas fa-laptop' },
        { value: 'fas fa-home', label: 'Home', icon: 'fas fa-home' },
        { value: 'fas fa-ellipsis-h', label: 'More', icon: 'fas fa-ellipsis-h' }
    ];

    // Color options
    const colorOptions = [
        '#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#1abc9c',
        '#3498db', '#9b59b6', '#34495e', '#95a5a6', '#e67e22',
        '#16a085', '#27ae60', '#2980b9', '#8e44ad', '#c0392b',
        '#d35400', '#f39c12', '#e74c3c', '#9b59b6', '#3498db'
    ];

    useEffect(() => {
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get('/financial/categories');
            setCategories(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error('Error fetching categories:', error);
            setCategories([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategoryStats = async () => {
        try {
            const response = await axiosInstance.get('/financial/categories/stats');
            setCategoryStats(Array.isArray(response.data) ? response.data : []);
            setShowStatsModal(true);
        } catch (error) {
            console.error('Error fetching category stats:', error);
            swal('Error', 'Failed to fetch category statistics', 'error');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingCategory) {
                await axiosInstance.put(`/financial/categories/${editingCategory._id}`, categoryForm);
                swal('Success!', 'Category updated successfully', 'success');
            } else {
                await axiosInstance.post('/financial/categories', categoryForm);
                swal('Success!', 'Category created successfully', 'success');
            }

            setShowModal(false);
            resetForm();
            fetchCategories();
        } catch (error) {
            console.error('Error saving category:', error);
            const errorMessage = error.response?.data?.error || 'Failed to save category';
            swal('Error', errorMessage, 'error');
        }
    };

    const handleEdit = (category) => {
        setEditingCategory(category);
        setCategoryForm({
            name: category.name,
            description: category.description || '',
            color: category.color,
            icon: category.icon
        });
        setShowModal(true);
    };

    const handleDelete = async (categoryId) => {
        const result = await swal({
            title: 'Are you sure?',
            text: 'This category will be permanently deleted. Categories in use cannot be deleted.',
            icon: 'warning',
            buttons: true,
            dangerMode: true,
        });

        if (result) {
            try {
                await axiosInstance.delete(`/financial/categories/${categoryId}`);
                swal('Deleted!', 'Category has been deleted.', 'success');
                fetchCategories();
            } catch (error) {
                console.error('Error deleting category:', error);
                const errorMessage = error.response?.data?.error || 'Failed to delete category';
                swal('Error', errorMessage, 'error');
            }
        }
    };

    const handleInitializeDefaults = async () => {
        const result = await swal({
            title: 'Initialize Default Categories?',
            text: 'This will create a set of default expense categories.',
            icon: 'question',
            buttons: true,
        });

        if (result) {
            try {
                await axiosInstance.post('/financial/categories/initialize-defaults');
                swal('Success!', 'Default categories initialized successfully', 'success');
                fetchCategories();
            } catch (error) {
                console.error('Error initializing categories:', error);
                const errorMessage = error.response?.data?.error || 'Failed to initialize categories';
                swal('Error', errorMessage, 'error');
            }
        }
    };

    const resetForm = () => {
        setEditingCategory(null);
        setCategoryForm({
            name: '',
            description: '',
            color: '#3498db',
            icon: 'fas fa-dollar-sign'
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
                <p>Only ADMIN users can manage expense categories.</p>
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
                            <i className="fas fa-tags me-2"></i>Expense Category Management
                        </h4>
                        <div className="d-flex gap-2">
                            <Button 
                                variant="outline-info" 
                                size="sm"
                                onClick={fetchCategoryStats}
                            >
                                <i className="fas fa-chart-bar me-2"></i>View Statistics
                            </Button>
                            {categories.length === 0 && (
                                <Button 
                                    variant="outline-warning" 
                                    size="sm"
                                    onClick={handleInitializeDefaults}
                                >
                                    <i className="fas fa-magic me-2"></i>Initialize Defaults
                                </Button>
                            )}
                            <Button variant="primary" onClick={() => setShowModal(true)}>
                                <i className="fas fa-plus me-2"></i>Add Category
                            </Button>
                        </div>
                    </div>
                </Card.Header>

                <Card.Body className="p-0">
                    {categories.length === 0 ? (
                        <Alert variant="info" className="m-3">
                            <h5>No Categories Found</h5>
                            <p>Create expense categories to organize your project expenses. You can start with default categories or create custom ones.</p>
                        </Alert>
                    ) : (
                        <Table responsive hover className="mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>Category</th>
                                    <th>Description</th>
                                    <th>Type</th>
                                    <th>Created By</th>
                                    <th>Created Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {categories.map((category) => (
                                    <tr key={category._id}>
                                        <td>
                                            <div className="d-flex align-items-center">
                                                <span 
                                                    className="badge me-2"
                                                    style={{
                                                        backgroundColor: category.color,
                                                        color: '#fff'
                                                    }}
                                                >
                                                    <i className={`${category.icon} me-1`}></i>
                                                    {category.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <small className="text-muted">
                                                {category.description || 'No description'}
                                            </small>
                                        </td>
                                        <td>
                                            <Badge bg={category.isDefault ? 'success' : 'primary'}>
                                                {category.isDefault ? 'Default' : 'Custom'}
                                            </Badge>
                                        </td>
                                        <td>
                                            {category.createdBy ? 
                                                `${category.createdBy.firstName} ${category.createdBy.lastName}` : 
                                                'System'
                                            }
                                        </td>
                                        <td>
                                            {new Date(category.createdAt).toLocaleDateString()}
                                        </td>
                                        <td>
                                            <Dropdown>
                                                <Dropdown.Toggle variant="outline-secondary" size="sm">
                                                    <i className="fas fa-ellipsis-v"></i>
                                                </Dropdown.Toggle>
                                                <Dropdown.Menu>
                                                    <Dropdown.Item onClick={() => handleEdit(category)}>
                                                        <i className="fas fa-edit me-2"></i>Edit
                                                    </Dropdown.Item>
                                                    <Dropdown.Item 
                                                        onClick={() => handleDelete(category._id)}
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

            {/* Add/Edit Category Modal */}
            <Modal show={showModal} onHide={() => { setShowModal(false); resetForm(); }} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>
                        {editingCategory ? 'Edit Category' : 'Add New Category'}
                    </Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <Row>
                            <Col md={8}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Category Name *</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={categoryForm.name}
                                        onChange={(e) => setCategoryForm({...categoryForm, name: e.target.value})}
                                        required
                                        placeholder="e.g., Marketing & Advertising"
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Color</Form.Label>
                                    <div className="d-flex flex-wrap gap-1">
                                        {colorOptions.map(color => (
                                            <div
                                                key={color}
                                                className={`color-picker-option ${categoryForm.color === color ? 'selected' : ''}`}
                                                style={{
                                                    width: '30px',
                                                    height: '30px',
                                                    backgroundColor: color,
                                                    cursor: 'pointer',
                                                    border: categoryForm.color === color ? '3px solid #000' : '1px solid #ddd',
                                                    borderRadius: '4px'
                                                }}
                                                onClick={() => setCategoryForm({...categoryForm, color})}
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
                                value={categoryForm.description}
                                onChange={(e) => setCategoryForm({...categoryForm, description: e.target.value})}
                                placeholder="Brief description of this category..."
                            />
                        </Form.Group>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Icon</Form.Label>
                            <div className="row">
                                {iconOptions.map(option => (
                                    <div key={option.value} className="col-2 mb-2">
                                        <div
                                            className={`text-center p-2 border rounded cursor-pointer ${categoryForm.icon === option.value ? 'bg-primary text-white' : 'bg-light'}`}
                                            style={{ cursor: 'pointer' }}
                                            onClick={() => setCategoryForm({...categoryForm, icon: option.value})}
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
                                        backgroundColor: categoryForm.color,
                                        color: '#fff',
                                        fontSize: '14px'
                                    }}
                                >
                                    <i className={`${categoryForm.icon} me-2`}></i>
                                    {categoryForm.name || 'Category Name'}
                                </span>
                                {categoryForm.description && (
                                    <div className="mt-2 text-muted small">
                                        {categoryForm.description}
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
                            {editingCategory ? 'Update Category' : 'Create Category'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Category Statistics Modal */}
            <Modal show={showStatsModal} onHide={() => setShowStatsModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Category Usage Statistics</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {categoryStats.length === 0 ? (
                        <Alert variant="info">No usage statistics available.</Alert>
                    ) : (
                        <Table responsive>
                            <thead>
                                <tr>
                                    <th>Category</th>
                                    <th>Expenses</th>
                                    <th>Allocations</th>
                                    <th>Total Spent</th>
                                    <th>Total Allocated</th>
                                    <th>Type</th>
                                </tr>
                            </thead>
                            <tbody>
                                {categoryStats.map((stat) => (
                                    <tr key={stat.categoryId}>
                                        <td>
                                            <strong>{stat.categoryName}</strong>
                                        </td>
                                        <td>
                                            <Badge bg="info">{stat.expenseCount}</Badge>
                                        </td>
                                        <td>
                                            <Badge bg="warning">{stat.allocationCount}</Badge>
                                        </td>
                                        <td>
                                            {formatCurrency(stat.totalExpenseAmount)}
                                        </td>
                                        <td>
                                            {formatCurrency(stat.totalAllocatedAmount)}
                                        </td>
                                        <td>
                                            <Badge bg={stat.isDefault ? 'success' : 'primary'}>
                                                {stat.isDefault ? 'Default' : 'Custom'}
                                            </Badge>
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

export default CategoryManagement;
