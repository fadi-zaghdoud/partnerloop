import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Badge, Alert, Row, Col, Dropdown } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axios';
import swal from 'sweetalert';

const ExpenseManagement = ({ projectId, onExpenseUpdate, allocations = [], categories: parentCategories = [] }) => {
    const { auth } = useSelector(state => state.auth);
    const user = auth?.user;
    
    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [expenseTypes, setExpenseTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);
    const [filters, setFilters] = useState({
        status: 'ALL',
        category: 'ALL',
        expenseType: 'ALL',
        sortBy: 'date',
        sortOrder: 'desc'
    });

    const [expenseForm, setExpenseForm] = useState({
        categoryId: '',
        title: '',
        description: '',
        amount: '',
        expenseType: 'OTHER',
        billableToClient: false,
        receipt: null
    });

    useEffect(() => {
        fetchExpenses();
        fetchCategories();
        fetchExpenseTypes();
    }, [projectId, filters]);

    const fetchExpenses = async () => {
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            if (filters.status !== 'ALL') queryParams.append('status', filters.status);
            if (filters.category !== 'ALL') queryParams.append('category', filters.category);
            if (filters.expenseType !== 'ALL') queryParams.append('expenseType', filters.expenseType);
            queryParams.append('sortBy', filters.sortBy);
            queryParams.append('sortOrder', filters.sortOrder);

            console.log('🔍 Fetching expenses with URL:', `/financial/projects/${projectId}/expenses?${queryParams}`);
            const response = await axiosInstance.get(`/financial/projects/${projectId}/expenses?${queryParams}`);
            console.log('📊 Expenses response:', response.data);
            
            // Backend returns { expenses: [...], summary: {...}, pagination: {...} }
            const expensesData = response.data.expenses || response.data;
            setExpenses(Array.isArray(expensesData) ? expensesData : []);
            
            console.log('✅ Expenses loaded:', expensesData.length, 'expenses');
        } catch (error) {
            console.error('❌ Error fetching expenses:', error);
            console.error('Response data:', error.response?.data);
            // Set empty array on error to prevent map() errors
            setExpenses([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            console.log('🏷️ Fetching expense categories...');
            const response = await axiosInstance.get('/financial/categories');
            console.log('📦 Categories response:', response.data);
            setCategories(Array.isArray(response.data) ? response.data : []);
            
            // If no categories exist, try to initialize default ones
            if (!response.data || response.data.length === 0) {
                console.log('⚠️ No categories found, initializing defaults...');
                await initializeDefaultCategories();
            }
        } catch (error) {
            console.error('❌ Error fetching categories:', error);
            console.error('Response data:', error.response?.data);
            console.error('Response status:', error.response?.status);
            
            // If categories endpoint fails, try to initialize defaults
            if (error.response?.status === 404 || error.response?.status === 500) {
                await initializeDefaultCategories();
            }
            setCategories([]);
        }
    };

    const fetchExpenseTypes = async () => {
        try {
            console.log('🏷️ Fetching expense types...');
            const response = await axiosInstance.get('/financial/expense-types');
            console.log('📦 Expense types response:', response.data);
            setExpenseTypes(Array.isArray(response.data) ? response.data : []);
            
            // If no types exist, try to initialize default ones
            if (!response.data || response.data.length === 0) {
                console.log('⚠️ No expense types found, initializing defaults...');
                await initializeDefaultExpenseTypes();
            }
        } catch (error) {
            console.error('❌ Error fetching expense types:', error);
            console.error('Response data:', error.response?.data);
            
            // If types endpoint fails, try to initialize defaults
            if (error.response?.status === 404 || error.response?.status === 500) {
                await initializeDefaultExpenseTypes();
            }
            setExpenseTypes([]);
        }
    };

    const initializeDefaultCategories = async () => {
        try {
            console.log('🏗️ Initializing default categories...');
            const response = await axiosInstance.post('/financial/categories/initialize-defaults');
            console.log('✅ Default categories created:', response.data);
            
            // Refetch categories after initialization
            const categoriesResponse = await axiosInstance.get('/financial/categories');
            setCategories(Array.isArray(categoriesResponse.data) ? categoriesResponse.data : []);
        } catch (error) {
            console.error('❌ Error initializing default categories:', error);
            console.error('Response data:', error.response?.data);
            
            // Create manual default categories as fallback
            const defaultCategories = [
                { _id: 'temp-labor', name: 'Labor', color: '#e74c3c' },
                { _id: 'temp-materials', name: 'Materials', color: '#f39c12' },
                { _id: 'temp-services', name: 'Services', color: '#3498db' },
                { _id: 'temp-travel', name: 'Travel', color: '#9b59b6' },
                { _id: 'temp-equipment', name: 'Equipment', color: '#2ecc71' },
                { _id: 'temp-software', name: 'Software', color: '#1abc9c' },
                { _id: 'temp-other', name: 'Other', color: '#95a5a6' }
            ];
            setCategories(defaultCategories);
        }
    };

    const initializeDefaultExpenseTypes = async () => {
        try {
            console.log('🏗️ Initializing default expense types...');
            const response = await axiosInstance.post('/financial/expense-types/initialize-defaults');
            console.log('✅ Default expense types created:', response.data);
            
            // Refetch types after initialization
            const typesResponse = await axiosInstance.get('/financial/expense-types');
            setExpenseTypes(Array.isArray(typesResponse.data) ? typesResponse.data : []);
        } catch (error) {
            console.error('❌ Error initializing default expense types:', error);
            console.error('Response data:', error.response?.data);
            
            // Create manual default types as fallback
            const defaultTypes = [
                { _id: 'temp-labor', name: 'LABOR', color: '#e74c3c' },
                { _id: 'temp-material', name: 'MATERIAL', color: '#f39c12' },
                { _id: 'temp-service', name: 'SERVICE', color: '#3498db' },
                { _id: 'temp-travel', name: 'TRAVEL', color: '#9b59b6' },
                { _id: 'temp-equipment', name: 'EQUIPMENT', color: '#2ecc71' },
                { _id: 'temp-software', name: 'SOFTWARE', color: '#1abc9c' },
                { _id: 'temp-other', name: 'OTHER', color: '#95a5a6' }
            ];
            setExpenseTypes(defaultTypes);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Client-side budget validation for new expenses
            if (!editingExpense) {
                const selectedCategory = (parentCategories.length > 0 ? parentCategories : categories).find(cat => cat._id === expenseForm.categoryId);
                const categoryAllocation = allocations.find(alloc => alloc.categoryId === expenseForm.categoryId);
                const expenseAmount = parseFloat(expenseForm.amount);
                
                // Check if we have allocations data (budget info)
                if (allocations.length > 0) {
                    // Calculate total remaining project budget
                    const projectRemainingBudget = allocations.reduce((sum, alloc) => sum + alloc.remaining, 0);
                    
                    // Check if expense exceeds project budget
                    if (expenseAmount > projectRemainingBudget) {
                        swal('Budget Exceeded!', 
                            `This expense ($${expenseAmount.toLocaleString()}) exceeds the total remaining project budget of $${projectRemainingBudget.toLocaleString()}.\n\n` +
                            `You cannot add expenses that exceed the project budget.`, 
                            'error'
                        );
                        return;
                    }
                    
                    // Check if expense exceeds category budget
                    if (categoryAllocation && expenseAmount > categoryAllocation.remaining) {
                        swal('Budget Exceeded!', 
                            `This expense ($${expenseAmount.toLocaleString()}) exceeds the remaining budget for "${selectedCategory?.name}" category.\n\n` +
                            `Remaining budget for this category: $${categoryAllocation.remaining.toLocaleString()}\n` +
                            `You cannot add expenses that exceed the category budget.`, 
                            'error'
                        );
                        return;
                    }
                }
            }

            const formData = new FormData();
            
            // Add all form fields to FormData
            Object.keys(expenseForm).forEach(key => {
                if (key === 'receipt' && expenseForm[key]) {
                    formData.append('receipt', expenseForm[key]);
                } else if (key !== 'receipt' && expenseForm[key] !== '') {
                    formData.append(key, expenseForm[key]);
                }
            });

            console.log('🚀 Submitting expense with data:');
            for (let [key, value] of formData.entries()) {
                console.log(key, ':', typeof value === 'object' ? 'File Object' : value);
            }

            if (editingExpense) {
                await axiosInstance.put(`/financial/expenses/${editingExpense._id}`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                swal('Success!', 'Expense updated successfully', 'success');
            } else {
                const response = await axiosInstance.post(`/financial/projects/${projectId}/expenses`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                console.log('✅ Expense created:', response.data);
                swal('Success!', 'Expense created successfully', 'success');
            }

            setShowModal(false);
            resetForm();
            fetchExpenses();
            
            // Call the parent dashboard refresh callback
            if (onExpenseUpdate) {
                onExpenseUpdate(projectId);
            }
        } catch (error) {
            console.error('❌ Error saving expense:', error);
            console.error('Response data:', error.response?.data);
            console.error('Response status:', error.response?.status);
            
            // Check if it's a budget validation error from server
            if (error.response?.data?.details?.overBudgetBy) {
                const details = error.response.data.details;
                let errorMessage = '';
                
                if (details.projectRemainingBudget !== undefined) {
                    // Project budget error
                    errorMessage = `Cannot add expense of $${details.requestedAmount.toLocaleString()}.\n\n` +
                        `Project Budget: $${details.projectTotalBudget.toLocaleString()}\n` +
                        `Total Spent: $${details.totalProjectSpent.toLocaleString()}\n` +
                        `Remaining Budget: $${details.projectRemainingBudget.toLocaleString()}\n` +
                        `Over Budget By: $${details.overBudgetBy.toLocaleString()}`;
                } else {
                    // Category budget error
                    errorMessage = `Cannot add expense of $${details.requestedAmount.toLocaleString()} to "${details.categoryName}" category.\n\n` +
                        `Allocated Budget: $${details.allocatedBudget.toLocaleString()}\n` +
                        `Current Spent: $${details.currentSpent.toLocaleString()}\n` +
                        `Remaining Budget: $${details.remainingBudget.toLocaleString()}\n` +
                        `Over Budget By: $${details.overBudgetBy.toLocaleString()}`;
                }
                
                swal('Budget Exceeded!', errorMessage, 'error');
            } else {
                const errorMessage = error.response?.data?.error || 'Failed to save expense';
                swal('Error', errorMessage, 'error');
            }
        }
    };

    const handleEdit = (expense) => {
        setEditingExpense(expense);
        setExpenseForm({
            categoryId: expense.category?._id || expense.categoryId?._id || '',
            title: expense.title,
            description: expense.description || '',
            amount: expense.amount.toString(),
            expenseType: expense.expenseType,
            billableToClient: expense.billableToClient,
            receipt: null // Don't pre-fill file input
        });
        setShowModal(true);
    };

    const handleDelete = async (expenseId) => {
        const result = await swal({
            title: 'Are you sure?',
            text: 'This expense will be permanently deleted.',
            icon: 'warning',
            buttons: true,
            dangerMode: true,
        });

        if (result) {
            try {
                await axiosInstance.delete(`/financial/expenses/${expenseId}`);
                swal('Deleted!', 'Expense has been deleted.', 'success');
                fetchExpenses();
            } catch (error) {
                console.error('Error deleting expense:', error);
                swal('Error', 'Failed to delete expense', 'error');
            }
        }
    };

    const handleApproval = async (expenseId, action) => {
        try {
            console.log(`🔄 ${action}ing expense:`, expenseId);
            
            if (action === 'approve') {
                await axiosInstance.post(`/financial/expenses/${expenseId}/approve`);
                swal('Success!', 'Expense approved successfully', 'success');
            } else if (action === 'reject') {
                // For rejection, we need to provide a reason
                const reason = await swal({
                    title: 'Reject Expense',
                    text: 'Please provide a reason for rejection:',
                    content: 'input',
                    button: {
                        text: 'Reject',
                        closeModal: false,
                    },
                });
                
                if (!reason || reason.trim() === '') {
                    swal('Error', 'Rejection reason is required', 'error');
                    return;
                }
                
                await axiosInstance.post(`/financial/expenses/${expenseId}/reject`, {
                    reason: reason.trim()
                });
                swal('Success!', 'Expense rejected successfully', 'success');
            }
            
            fetchExpenses();
            
            // Call the parent dashboard refresh callback
            console.log('🔄 About to call onExpenseUpdate callback', { 
                hasCallback: !!onExpenseUpdate, 
                projectId,
                action 
            });
            if (onExpenseUpdate) {
                console.log('📞 Calling onExpenseUpdate(projectId)...');
                onExpenseUpdate(projectId);
                console.log('✅ onExpenseUpdate callback completed');
            } else {
                console.warn('⚠️ No onExpenseUpdate callback provided');
            }
        } catch (error) {
            console.error(`❌ Error ${action}ing expense:`, error);
            console.error('Response data:', error.response?.data);
            const errorMessage = error.response?.data?.error || `Failed to ${action} expense`;
            swal('Error', errorMessage, 'error');
        }
    };

    const resetForm = () => {
        setEditingExpense(null);
        setExpenseForm({
            categoryId: '',
            title: '',
            description: '',
            amount: '',
            expenseType: expenseTypes.length > 0 ? expenseTypes[0].name : 'OTHER',
            billableToClient: false,
            receipt: null
        });
    };

    const getStatusBadge = (status) => {
        const statusConfig = {
            PENDING: { variant: 'warning', text: 'Pending' },
            APPROVED: { variant: 'success', text: 'Approved' },
            REJECTED: { variant: 'danger', text: 'Rejected' }
        };
        return statusConfig[status] || { variant: 'secondary', text: status };
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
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

    return (
        <Card>
            <Card.Header>
                <div className="d-flex justify-content-between align-items-center">
                    <h4 className="card-title mb-0">Expense Management</h4>
                    <div className="d-flex gap-2">
                        {categories.length === 0 && (
                            <Button 
                                variant="outline-warning" 
                                size="sm"
                                onClick={initializeDefaultCategories}
                                title="Initialize default expense categories"
                            >
                                <i className="fas fa-cogs me-2"></i>Setup Categories
                            </Button>
                        )}
                        {expenseTypes.length === 0 && user?.userType === 'ADMIN' && (
                            <Button 
                                variant="outline-info" 
                                size="sm"
                                onClick={initializeDefaultExpenseTypes}
                                title="Initialize default expense types"
                            >
                                <i className="fas fa-list me-2"></i>Setup Types
                            </Button>
                        )}
                        {/* Add Expense Button - Hidden */}
                        {/* {(user?.userType === 'ADMIN' || user?.userType === 'INTERNAL') && (
                            <Button variant="primary" onClick={() => setShowModal(true)}>
                                <i className="fas fa-plus me-2"></i>Add Expense
                            </Button>
                        )} */}
                        {/* For EXTERNAL users, show view-only message */}
                        {user?.userType === 'EXTERNAL' && (
                            <Button variant="outline-secondary" disabled title="External users can only view the workflow">
                                <i className="fas fa-eye me-2"></i>View Only
                            </Button>
                        )}
                    </div>
                </div>
            </Card.Header>

            {/* Filters */}
            <Card.Body className="border-bottom">
                <Row>
                    <Col md={2}>
                        <Form.Select
                            size="sm"
                            value={filters.status}
                            onChange={(e) => setFilters({...filters, status: e.target.value})}
                        >
                            <option value="ALL">All Status</option>
                            <option value="PENDING">Pending</option>
                            <option value="APPROVED">Approved</option>
                            <option value="REJECTED">Rejected</option>
                        </Form.Select>
                    </Col>
                    <Col md={2}>
                        <Form.Select
                            size="sm"
                            value={filters.category}
                            onChange={(e) => setFilters({...filters, category: e.target.value})}
                        >
                            <option value="ALL">All Categories</option>
                            {categories.map(cat => (
                                <option key={cat._id} value={cat._id}>{cat.name}</option>
                            ))}
                        </Form.Select>
                    </Col>
                    <Col md={2}>
                        <Form.Select
                            size="sm"
                            value={filters.expenseType}
                            onChange={(e) => setFilters({...filters, expenseType: e.target.value})}
                        >
                            <option value="ALL">All Types</option>
                            {expenseTypes.map(type => (
                                <option key={type._id} value={type.name}>{type.name}</option>
                            ))}
                        </Form.Select>
                    </Col>
                    <Col md={2}>
                        <Form.Select
                            size="sm"
                            value={filters.sortBy}
                            onChange={(e) => setFilters({...filters, sortBy: e.target.value})}
                        >
                            <option value="date">Date</option>
                            <option value="amount">Amount</option>
                            <option value="title">Title</option>
                            <option value="status">Status</option>
                        </Form.Select>
                    </Col>
                    <Col md={2}>
                        <Form.Select
                            size="sm"
                            value={filters.sortOrder}
                            onChange={(e) => setFilters({...filters, sortOrder: e.target.value})}
                        >
                            <option value="desc">Descending</option>
                            <option value="asc">Ascending</option>
                        </Form.Select>
                    </Col>
                    <Col md={2}>
                        <Button 
                            variant="outline-secondary" 
                            size="sm"
                            onClick={() => setFilters({
                                status: 'ALL',
                                category: 'ALL',
                                expenseType: 'ALL',
                                sortBy: 'date',
                                sortOrder: 'desc'
                            })}
                        >
                            Clear Filters
                        </Button>
                    </Col>
                </Row>
            </Card.Body>

            <Card.Body className="p-0">
                {expenses.length === 0 ? (
                    <Alert variant="info" className="m-3">
                        No expenses found matching your criteria.
                    </Alert>
                ) : (
                    <Table responsive hover className="mb-0">
                        <thead className="table-light">
                            <tr>
                                <th>Title</th>
                                <th>Category</th>
                                <th>Amount</th>
                                <th>Type</th>
                                <th>Status</th>
                                <th>Submitted By</th>
                                <th>Date</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {Array.isArray(expenses) && expenses.length > 0 ? expenses.map((expense) => {
                                const statusBadge = getStatusBadge(expense.status);
                                return (
                                    <tr key={expense._id}>
                                        <td>
                                            <div>
                                                <strong>{expense.title}</strong>
                                                {expense.description && (
                                                    <div>
                                                        <small className="text-muted">{expense.description}</small>
                                                    </div>
                                                )}
                                                {expense.billableToClient && (
                                                    <Badge bg="info" className="mt-1">Billable</Badge>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            {(expense.categoryId || expense.category) ? (
                                                <span 
                                                    className="badge"
                                                    style={{
                                                        backgroundColor: (expense.categoryId?.color || expense.category?.color || '#6c757d'),
                                                        color: '#fff'
                                                    }}
                                                >
                                                    {expense.categoryId?.name || expense.category?.name || 'Unknown Category'}
                                                </span>
                                            ) : (
                                                <Badge bg="secondary">No Category</Badge>
                                            )}
                                        </td>
                                        <td>
                                            <strong>{formatCurrency(expense.amount)}</strong>
                                        </td>
                                        <td>
                                            {(() => {
                                                const expenseTypeObj = expenseTypes.find(type => type.name === expense.expenseType);
                                                if (expenseTypeObj) {
                                                    return (
                                                        <span 
                                                            className="badge"
                                                            style={{
                                                                backgroundColor: expenseTypeObj.color,
                                                                color: '#fff'
                                                            }}
                                                        >
                                                            <i className={`${expenseTypeObj.icon} me-1`}></i>
                                                            {expense.expenseType}
                                                        </span>
                                                    );
                                                } else {
                                                    return <Badge bg="secondary">{expense.expenseType}</Badge>;
                                                }
                                            })()}
                                        </td>
                                        <td>
                                            <Badge bg={statusBadge.variant}>{statusBadge.text}</Badge>
                                        </td>
                                        <td>{expense.submittedBy.firstName} {expense.submittedBy.lastName}</td>
                                        <td>{new Date(expense.createdAt).toLocaleDateString()}</td>
                                        <td>
                                            <Dropdown>
                                                <Dropdown.Toggle variant="outline-secondary" size="sm">
                                                    <i className="fas fa-ellipsis-v"></i>
                                                </Dropdown.Toggle>
                                                <Dropdown.Menu>
                                                    {/* Edit option - Only for ADMIN and expense owner (if INTERNAL) */}
                                                    {(user?.userType === 'ADMIN' || 
                                                     (user?.userType === 'INTERNAL' && expense.submittedBy?._id === user._id && expense.status === 'PENDING')) && (
                                                        <Dropdown.Item onClick={() => handleEdit(expense)}>
                                                            <i className="fas fa-edit me-2"></i>Edit
                                                        </Dropdown.Item>
                                                    )}
                                                    
                                                    {/* Approval/Rejection options - Only for ADMIN */}
                                                    {expense.status === 'PENDING' && user?.userType === 'ADMIN' && (
                                                        <>
                                                            <Dropdown.Item 
                                                                onClick={() => handleApproval(expense._id, 'approve')}
                                                                className="text-success"
                                                            >
                                                                <i className="fas fa-check me-2"></i>Approve
                                                            </Dropdown.Item>
                                                            <Dropdown.Item 
                                                                onClick={() => handleApproval(expense._id, 'reject')}
                                                                className="text-danger"
                                                            >
                                                                <i className="fas fa-times me-2"></i>Reject
                                                            </Dropdown.Item>
                                                        </>
                                                    )}
                                                    
                                                    {/* Delete option - Only for ADMIN */}
                                                    {user?.userType === 'ADMIN' && (
                                                        <Dropdown.Item 
                                                            onClick={() => handleDelete(expense._id)}
                                                            className="text-danger"
                                                        >
                                                            <i className="fas fa-trash me-2"></i>Delete
                                                        </Dropdown.Item>
                                                    )}
                                                    
                                                    {/* EXTERNAL users see view-only option */}
                                                    {user?.userType === 'EXTERNAL' && (
                                                        <Dropdown.Item disabled>
                                                            <i className="fas fa-eye me-2"></i>View Only (External User)
                                                        </Dropdown.Item>
                                                    )}
                                                    {expense.receiptUrl && (
                                                        <Dropdown.Item 
                                                            href={expense.receiptUrl} 
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                        >
                                                            <i className="fas fa-file me-2"></i>View Receipt
                                                        </Dropdown.Item>
                                                    )}
                                                </Dropdown.Menu>
                                            </Dropdown>
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan="7" className="text-center text-muted py-4">
                                        {loading ? 'Loading expenses...' : 'No expenses found'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                )}
            </Card.Body>

            {/* Add/Edit Expense Modal */}
            <Modal show={showModal} onHide={() => { setShowModal(false); resetForm(); }} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>
                        {editingExpense ? 'Edit Expense' : 'Add New Expense'}
                    </Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Category *</Form.Label>
                                    <Form.Select
                                        value={expenseForm.categoryId}
                                        onChange={(e) => setExpenseForm({...expenseForm, categoryId: e.target.value})}
                                        required
                                    >
                                        <option value="">Select Category</option>
                                        {categories.length > 0 ? (
                                            categories.map(category => (
                                                <option key={category._id} value={category._id}>
                                                    {category.name}
                                                </option>
                                            ))
                                        ) : (
                                            <option value="" disabled>Loading categories...</option>
                                        )}
                                    </Form.Select>
                                    {categories.length === 0 && (
                                        <Form.Text className="text-warning">
                                            <i className="fas fa-exclamation-triangle me-1"></i>
                                            No categories available. Admin needs to initialize categories.
                                        </Form.Text>
                                    )}
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Amount *</Form.Label>
                                    <Form.Control
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={expenseForm.amount}
                                        onChange={(e) => setExpenseForm({...expenseForm, amount: e.target.value})}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Title *</Form.Label>
                            <Form.Control
                                type="text"
                                value={expenseForm.title}
                                onChange={(e) => setExpenseForm({...expenseForm, title: e.target.value})}
                                required
                            />
                        </Form.Group>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Description</Form.Label>
                            <Form.Control
                                as="textarea"
                                rows={3}
                                value={expenseForm.description}
                                onChange={(e) => setExpenseForm({...expenseForm, description: e.target.value})}
                            />
                        </Form.Group>
                        
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Expense Type</Form.Label>
                                    <Form.Select
                                        value={expenseForm.expenseType}
                                        onChange={(e) => setExpenseForm({...expenseForm, expenseType: e.target.value})}
                                    >
                                        {expenseTypes.length > 0 ? (
                                            expenseTypes.map(type => (
                                                <option key={type._id} value={type.name}>
                                                    {type.name}
                                                </option>
                                            ))
                                        ) : (
                                            <option value="OTHER">OTHER</option>
                                        )}
                                    </Form.Select>
                                    {expenseTypes.length === 0 && (
                                        <Form.Text className="text-warning">
                                            <i className="fas fa-exclamation-triangle me-1"></i>
                                            No expense types available. Admin needs to initialize types.
                                        </Form.Text>
                                    )}
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Check
                                        type="checkbox"
                                        label="Billable to Client"
                                        checked={expenseForm.billableToClient}
                                        onChange={(e) => setExpenseForm({...expenseForm, billableToClient: e.target.checked})}
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Receipt (Optional)</Form.Label>
                            <Form.Control
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => setExpenseForm({...expenseForm, receipt: e.target.files[0]})}
                            />
                            <Form.Text className="text-muted">
                                Upload receipt image or PDF file (max 5MB)
                            </Form.Text>
                            {editingExpense && editingExpense.receiptUrl && (
                                <div className="mt-2">
                                    <small className="text-success">
                                        <i className="fas fa-paperclip me-1"></i>
                                        Current receipt: 
                                        <a 
                                            href={editingExpense.receiptUrl} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="ms-1"
                                        >
                                            View existing receipt
                                        </a>
                                    </small>
                                </div>
                            )}
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => { setShowModal(false); resetForm(); }}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            {editingExpense ? 'Update Expense' : 'Add Expense'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Card>
    );
};

export default ExpenseManagement;
