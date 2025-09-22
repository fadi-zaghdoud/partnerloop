import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Card, Row, Col, Dropdown, Modal, Button, Form, Tab, Nav, Alert } from 'react-bootstrap';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Pie, Bar, Line } from 'react-chartjs-2';
import 'chart.js/auto';
import axiosInstance from '../../../utils/axios';
import swal from 'sweetalert';
import ExpenseManagement from './ExpenseManagement';

const FinancialDashboard = () => {
    const { projectTitle } = useParams();
    const navigate = useNavigate();
    const { auth } = useSelector(state => state.auth);
    const user = auth?.user;
    
    // State variables
    const [project, setProject] = useState(null);
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showBudgetModal, setShowBudgetModal] = useState(false);
    const [showExpenseModal, setShowExpenseModal] = useState(false);
    const [showAllocationModal, setShowAllocationModal] = useState(false);
    const [activeTab, setActiveTab] = useState('overview');
    
    // Form states
    const [budgetForm, setBudgetForm] = useState({
        totalBudget: '',
        currency: 'USD',
        budgetNotes: ''
    });
    
    const [expenseForm, setExpenseForm] = useState({
        categoryId: '',
        title: '',
        description: '',
        amount: '',
        expenseType: 'OTHER',
        billableToClient: false
    });
    
    const [allocationForm, setAllocationForm] = useState({
        categoryId: '',
        allocatedAmount: '',
        notes: ''
    });
    
    const [categories, setCategories] = useState([]);
    const [expandedChart, setExpandedChart] = useState(null);
    const [editAllocation, setEditAllocation] = useState(null);
    const [editAllocationForm, setEditAllocationForm] = useState({
        category: '',
        allocatedAmount: ''
    });

    // Fetch project by title
    const fetchProject = async () => {
        try {
            const decodedTitle = decodeURIComponent(projectTitle);
            const response = await axiosInstance.get(`/projects/title/${encodeURIComponent(decodedTitle)}`);
            setProject(response.data);
            return response.data;
        } catch (error) {
            console.error('Error fetching project:', error);
            setError('Project not found');
            return null;
        }
    };

    // Fetch dashboard data
    const fetchDashboardData = async (projectId) => {
        console.log('🔥 fetchDashboardData called with projectId:', projectId);
        try {
            console.log('📡 Making dashboard API request...');
            const response = await axiosInstance.get(`/financial/projects/${projectId}/dashboard`);
            console.log('📊 Dashboard API response:', response.data);
            setDashboardData(response.data);
            console.log('✅ Dashboard data state updated');
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            console.log('Error response data:', error.response?.data);
            console.log('Error status:', error.response?.status);
            
            if (error.response?.status === 404) {
                const errorMessage = error.response?.data?.error || 'No financial data available for this project. Create a budget first.';
                setError(errorMessage);
            } else {
                setError('Failed to load financial data');
            }
        }
    };

    // Fetch expense categories
    const fetchCategories = async () => {
        try {
            const response = await axiosInstance.get('/financial/categories');
            setCategories(response.data);
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };

    // Initialize data
    useEffect(() => {
        const initializeData = async () => {
            setLoading(true);
            const projectData = await fetchProject();
            if (projectData) {
                await Promise.all([
                    fetchDashboardData(projectData._id),
                    fetchCategories()
                ]);
            }
            setLoading(false);
        };

        initializeData();
    }, [projectTitle]);

    // Debug modal state changes
    useEffect(() => {
        console.log('🎯 Modal state changed - showBudgetModal:', showBudgetModal);
        
        if (showBudgetModal) {
            // Remove any existing modal
            const existingModal = document.getElementById('budget-modal');
            if (existingModal) {
                existingModal.remove();
            }
            
            // Create enhanced modal using direct DOM manipulation
            const modalDiv = document.createElement('div');
            modalDiv.id = 'budget-modal';
            modalDiv.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100vh;
                background-color: rgba(0, 0, 0, 0.5);
                z-index: 999999;
                display: flex;
                justify-content: center;
                align-items: center;
                backdrop-filter: blur(2px);
            `;
            
            modalDiv.innerHTML = `
                <div class="modal-dialog modal-lg" style="max-width: 600px; width: 90%;">
                    <div class="modal-content shadow-lg" style="border-radius: 10px; border: none;">
                        <div class="modal-header bg-primary text-white" style="border-radius: 10px 10px 0 0;">
                            <h4 class="modal-title mb-0">
                                <i class="fas fa-wallet me-2"></i>
                                Create Project Budget
                            </h4>
                            <button type="button" class="btn-close btn-close-white" onclick="document.getElementById('budget-modal').remove(); window.setShowBudgetModal(false);" style="
                                background: none;
                                border: none;
                                font-size: 24px;
                                cursor: pointer;
                                color: white;
                                opacity: 0.8;
                            ">×</button>
                        </div>
                        
                        <div class="modal-body p-4">
                            <form id="budget-form">
                                <div class="row">
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label class="form-label fw-bold">
                                                <i class="fas fa-dollar-sign text-success me-1"></i>
                                                Total Budget *
                                            </label>
                                            <div class="input-group">
                                                <span class="input-group-text">$</span>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    id="totalBudget"
                                                    class="form-control"
                                                    placeholder="0.00"
                                                    required
                                                />
                                            </div>
                                            <small class="text-muted">Enter the total budget amount for this project</small>
                                        </div>
                                    </div>
                                    
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label class="form-label fw-bold">
                                                <i class="fas fa-globe text-info me-1"></i>
                                                Currency
                                            </label>
                                            <select id="currency" class="form-select">
                                                <option value="USD">🇺🇸 USD - US Dollar</option>
                                                <option value="EUR">🇪🇺 EUR - Euro</option>
                                                <option value="GBP">🇬🇧 GBP - British Pound</option>
                                                <option value="CAD">🇨🇦 CAD - Canadian Dollar</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="mb-4">
                                    <label class="form-label fw-bold">
                                        <i class="fas fa-sticky-note text-warning me-1"></i>
                                        Budget Notes
                                    </label>
                                    <textarea
                                        id="budgetNotes"
                                        class="form-control"
                                        rows="4"
                                        placeholder="Add any additional notes about this budget, such as objectives, constraints, or special considerations..."
                                    ></textarea>
                                    <small class="text-muted">Optional: Provide context and details about this budget</small>
                                </div>
                                
                                <div class="alert alert-info d-flex align-items-center">
                                    <i class="fas fa-info-circle me-2"></i>
                                    <div>
                                        <strong>Note:</strong> Once created, you can allocate this budget across different categories and track expenses in real-time.
                                    </div>
                                </div>
                            </form>
                        </div>
                        
                        <div class="modal-footer bg-light" style="border-radius: 0 0 10px 10px;">
                            <button 
                                type="button"
                                class="btn btn-outline-secondary me-2"
                                onclick="document.getElementById('budget-modal').remove(); window.setShowBudgetModal(false);"
                            >
                                <i class="fas fa-times me-1"></i>
                                Cancel
                            </button>
                            <button 
                                type="submit"
                                class="btn btn-success"
                                onclick="document.getElementById('budget-form').dispatchEvent(new Event('submit', { cancelable: true }));"
                            >
                                <i class="fas fa-check me-1"></i>
                                Create Budget
                            </button>
                        </div>
                    </div>
                </div>
            `;
            
            // Add click outside to close
            modalDiv.addEventListener('click', (e) => {
                if (e.target === modalDiv) {
                    modalDiv.remove();
                    setShowBudgetModal(false);
                }
            });
            
            // Handle form submission
            const form = modalDiv.querySelector('#budget-form');
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const totalBudget = document.getElementById('totalBudget').value;
                if (!totalBudget || parseFloat(totalBudget) <= 0) {
                    window.swal('Error', 'Please enter a valid budget amount', 'error');
                    return;
                }
                
                const formData = {
                    projectId: project._id,
                    totalBudget: parseFloat(totalBudget),
                    currency: document.getElementById('currency').value,
                    budgetNotes: document.getElementById('budgetNotes').value
                };
                
                try {
                    // Show loading state
                    const submitBtn = modalDiv.querySelector('.btn-success');
                    const originalText = submitBtn.innerHTML;
                    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Creating...';
                    submitBtn.disabled = true;
                    
                    await window.axiosInstance.post(`/financial/projects/${project._id}/budget`, formData);
                    
                    modalDiv.remove();
                    setShowBudgetModal(false);
                    setBudgetForm({ totalBudget: '', currency: 'USD', budgetNotes: '' });
                    
                    // Show success message
                    window.swal({
                        title: 'Success!',
                        text: `Budget of $${totalBudget.toLocaleString()} ${formData.currency} created successfully!`,
                        icon: 'success',
                        button: 'Continue'
                    });
                    
                    await fetchDashboardData(project._id);
                } catch (error) {
                    console.error('Error creating budget:', error);
                    const submitBtn = modalDiv.querySelector('.btn-success');
                    if (submitBtn) {
                        submitBtn.innerHTML = '<i class="fas fa-check me-1"></i>Create Budget';
                        submitBtn.disabled = false;
                    }
                    
                    window.swal('Error', error.response?.data?.error || 'Failed to create budget. Please try again.', 'error');
                }
            });
            
            document.body.appendChild(modalDiv);
            
            // Make functions available globally for onclick handlers
            window.setShowBudgetModal = setShowBudgetModal;
            window.axiosInstance = axiosInstance;
            window.swal = swal;
            
            // Focus on the first input
            setTimeout(() => {
                const firstInput = modalDiv.querySelector('#totalBudget');
                if (firstInput) firstInput.focus();
            }, 100);
        }
    }, [showBudgetModal, project, fetchDashboardData, setBudgetForm]);

    // Create project budget
    const handleCreateBudget = async (e) => {
        e.preventDefault();
        try {
            const budgetData = {
                projectId: project._id,
                totalBudget: parseFloat(budgetForm.totalBudget),
                currency: budgetForm.currency,
                budgetNotes: budgetForm.budgetNotes
            };

            await axiosInstance.post(`/financial/projects/${project._id}/budget`, budgetData);
            swal('Success!', 'Project budget created successfully', 'success');
            setShowBudgetModal(false);
            setBudgetForm({ totalBudget: '', currency: 'USD', budgetNotes: '' });
            
            // Refresh dashboard data
            await fetchDashboardData(project._id);
        } catch (error) {
            console.error('Error creating budget:', error);
            swal('Error', error.response?.data?.error || 'Failed to create budget', 'error');
        }
    };

    // Create expense
    const handleCreateExpense = async (e) => {
        e.preventDefault();
        try {
            // Client-side budget validation
            const selectedCategory = categories.find(cat => cat._id === expenseForm.categoryId);
            const categoryAllocation = dashboardData?.allocations?.find(alloc => alloc.categoryId === expenseForm.categoryId);
            const expenseAmount = parseFloat(expenseForm.amount);
            const projectRemainingBudget = dashboardData?.budget?.remaining || 0;
            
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

            const expenseData = {
                projectId: project._id,
                categoryId: expenseForm.categoryId,
                title: expenseForm.title,
                description: expenseForm.description,
                amount: expenseAmount,
                expenseType: expenseForm.expenseType,
                billableToClient: expenseForm.billableToClient
            };

            const response = await axiosInstance.post(`/financial/projects/${project._id}/expenses`, expenseData);
            swal('Success!', 'Expense created successfully', 'success');
            setShowExpenseModal(false);
            setExpenseForm({
                categoryId: '',
                title: '',
                description: '',
                amount: '',
                expenseType: 'OTHER',
                billableToClient: false
            });
            
            // Show AI suggestions if available
            if (response.data.aiSuggestions) {
                console.log('AI Suggestions:', response.data.aiSuggestions);
            }
            
            // Refresh dashboard data
            await fetchDashboardData(project._id);
        } catch (error) {
            console.error('Error creating expense:', error);
            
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
                swal('Error', error.response?.data?.error || 'Failed to create expense', 'error');
            }
        }
    };

    // Handle Edit Allocation
    const handleEditAllocation = (allocation) => {
        setEditAllocation(allocation);
        setEditAllocationForm({
            category: allocation.categoryId,
            allocatedAmount: allocation.allocated.toString()
        });
    };

    // Handle Update Allocation
    const handleUpdateAllocation = async (e) => {
        e.preventDefault();
        try {
            const allocatedAmount = parseFloat(editAllocationForm.allocatedAmount);
            
            if (allocatedAmount <= 0) {
                swal('Error', 'Allocated amount must be greater than 0', 'error');
                return;
            }

            // Calculate remaining budget available for this allocation
            const remainingBudget = dashboardData?.budget?.remaining || 0;
            const currentAllocation = editAllocation.allocated || 0;
            const availableForThisAllocation = remainingBudget + currentAllocation;

            if (allocatedAmount > availableForThisAllocation) {
                swal('Error', `Allocation amount ($${allocatedAmount.toLocaleString()}) exceeds available budget ($${availableForThisAllocation.toLocaleString()})`, 'error');
                return;
            }

            await axiosInstance.put(`/financial/allocations/${editAllocation.id}`, {
                allocatedAmount: allocatedAmount
            });

            swal('Success!', 'Budget allocation updated successfully', 'success');
            setEditAllocation(null);
            setEditAllocationForm({ category: '', allocatedAmount: '' });
            await fetchDashboardData(project._id);
        } catch (error) {
            console.error('Error updating allocation:', error);
            swal('Error', error.response?.data?.error || 'Failed to update allocation', 'error');
        }
    };

    // Handle Delete Allocation
    const handleDeleteAllocation = async (allocation) => {
        const result = await swal({
            title: 'Delete Budget Allocation',
            text: `Are you sure you want to delete the allocation for "${allocation.category}"? This action cannot be undone.`,
            icon: 'warning',
            buttons: {
                cancel: {
                    text: 'Cancel',
                    visible: true,
                    className: 'btn btn-secondary'
                },
                confirm: {
                    text: 'Delete',
                    className: 'btn btn-danger'
                }
            }
        });

        if (result) {
            try {
                await axiosInstance.delete(`/financial/allocations/${allocation.id}`);
                swal('Success!', 'Budget allocation deleted successfully', 'success');
                await fetchDashboardData(project._id);
            } catch (error) {
                console.error('Error deleting allocation:', error);
                swal('Error', error.response?.data?.error || 'Failed to delete allocation', 'error');
            }
        }
    };

    // Handle Create Allocation
    const handleCreateAllocation = async (e) => {
        e.preventDefault();
        try {
            const allocatedAmount = parseFloat(allocationForm.allocatedAmount);
            
            if (allocatedAmount <= 0) {
                swal('Error', 'Allocated amount must be greater than 0', 'error');
                return;
            }

            // Calculate remaining budget (what's actually available to spend)
            const remainingBudget = dashboardData?.budget?.remaining || 0;
            const currentTotalAllocated = dashboardData?.allocations?.reduce((sum, alloc) => sum + alloc.allocated, 0) || 0;

            if (allocatedAmount > remainingBudget) {
                swal('Error', `Allocation amount ($${allocatedAmount.toLocaleString()}) exceeds remaining project budget ($${remainingBudget.toLocaleString()})`, 'error');
                return;
            }

            const allocationData = {
                projectId: project._id,
                categoryId: allocationForm.categoryId,
                allocatedAmount: allocatedAmount,
                notes: allocationForm.notes
            };

            await axiosInstance.post(`/financial/projects/${project._id}/allocations`, allocationData);
            swal('Success!', 'Budget allocation created successfully', 'success');
            setShowAllocationModal(false);
            setAllocationForm({ categoryId: '', allocatedAmount: '', notes: '' });
            await fetchDashboardData(project._id);
        } catch (error) {
            console.error('Error creating allocation:', error);
            swal('Error', error.response?.data?.error || 'Failed to create allocation', 'error');
        }
    };

    // Prepare chart data
    const prepareChartData = () => {
        console.log('🎯 prepareChartData called with dashboardData:', dashboardData);
        console.log('📊 categorySpending data:', dashboardData?.categorySpending);
        console.log('📈 monthlyTrend data:', dashboardData?.monthlyTrend);
        
        if (dashboardData?.categorySpending) {
            console.log('📊 Category data structure:', dashboardData.categorySpending[0]);
        }
        if (dashboardData?.monthlyTrend) {
            console.log('📈 Monthly data structure:', dashboardData.monthlyTrend[0]);
        }
        
        if (!dashboardData) return {};

        // Budget utilization pie chart
        const budgetPieData = {
            labels: ['Used Budget', 'Remaining Budget'],
            datasets: [{
                data: [dashboardData.budget?.spent || 0, dashboardData.budget?.remaining || 0],
                backgroundColor: [
                    (dashboardData.budget?.utilizationPercentage || 0) > 80 ? '#e74c3c' : '#3498db',
                    '#ecf0f1'
                ],
                borderWidth: 0
            }]
        };

        // Category spending bar chart
        const categoryBarData = {
            labels: dashboardData.categorySpending?.map(cat => cat.name) || [],
            datasets: [{
                label: 'Amount Spent',
                data: dashboardData.categorySpending?.map(cat => cat.amount) || [],
                backgroundColor: [
                    '#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#34495e',
                    '#e67e22', '#95a5a6', '#8e44ad', '#16a085', '#f1c40f', '#e74c3c', '#2c3e50'
                ],
                borderWidth: 0
            }]
        };
        
        console.log('📊 Category chart data:', {
            labels: categoryBarData.labels,
            labelCount: categoryBarData.labels.length,
            amounts: categoryBarData.datasets[0].data
        });

        // Monthly trend line chart
        const monthlyLineData = {
            labels: dashboardData.monthlyTrend?.map(trend => trend.month) || [],
            datasets: [{
                label: 'Monthly Spending',
                data: dashboardData.monthlyTrend?.map(trend => trend.amount) || [],
                borderColor: '#3498db',
                backgroundColor: 'rgba(52, 152, 219, 0.1)',
                tension: 0.4,
                fill: true
            }]
        };

        return { budgetPieData, categoryBarData, monthlyLineData };
    };

    // Custom chart components
    const BudgetPieChart = ({ data }) => {
        if (!data) return <div>No data available</div>;
        
        const options = {
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        padding: 20
                    }
                },
                responsive: true,
            },
            maintainAspectRatio: false,
        };
        
        return <Pie data={data} height={300} options={options} />;
    };

    const CategoryBarChart = ({ data }) => {
        if (!data) return <div>No data available</div>;
        
        const categoryCount = data.labels?.length || 0;
        
        const options = {
            plugins: {
                legend: {
                    display: false
                },
                responsive: true,
            },
            scales: {
                x: {
                    ticks: {
                        maxRotation: categoryCount > 6 ? 90 : 45, // Rotate more if many categories
                        minRotation: categoryCount > 4 ? 45 : 0,
                        font: {
                            size: Math.max(8, 12 - categoryCount) // Smaller font for more categories
                        },
                        maxTicksLimit: undefined, // Show all categories
                        autoSkip: false // Don't skip any labels
                    },
                    grid: {
                        display: categoryCount <= 10 // Hide grid lines if too many categories
                    }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '$' + value.toLocaleString();
                        },
                        font: {
                            size: 10
                        }
                    }
                }
            },
            maintainAspectRatio: false,
            layout: {
                padding: {
                    bottom: categoryCount > 4 ? 20 : 10 // More padding for rotated labels
                }
            }
        };
        
        return <Bar data={data} height={300} options={options} />;
    };

    const MonthlyLineChart = ({ data }) => {
        if (!data) return <div>No data available</div>;
        
        const options = {
            plugins: {
                legend: {
                    display: false
                },
                responsive: true,
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '$' + value.toLocaleString();
                        }
                    }
                }
            },
            maintainAspectRatio: false,
        };
        
        return <Line data={data} height={300} options={options} />;
    };

    // Expanded Chart Modal Component
    const ChartModal = ({ isOpen, onClose, title, chartType, data }) => {
        if (!isOpen) return null;

        const renderExpandedChart = () => {
            const expandedOptions = {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            font: {
                                size: 14
                            }
                        }
                    },
                    title: {
                        display: true,
                        text: title,
                        font: {
                            size: 18,
                            weight: 'bold'
                        }
                    }
                },
                scales: chartType !== 'pie' ? {
                    x: {
                        ticks: {
                            maxRotation: 45,
                            minRotation: 0,
                            font: {
                                size: 12
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return '$' + value.toLocaleString();
                            },
                            font: {
                                size: 12
                            }
                        }
                    }
                } : undefined
            };

            switch (chartType) {
                case 'pie':
                    return <Pie data={data} height={400} options={expandedOptions} />;
                case 'bar':
                    const categoryCount = data.labels?.length || 0;
                    const barHeight = Math.max(400, categoryCount * 40); // Dynamic height
                    const useHorizontal = categoryCount > 8;
                    
                    const barOptions = {
                        ...expandedOptions,
                        indexAxis: useHorizontal ? 'y' : 'x',
                        scales: useHorizontal ? {
                            x: {
                                beginAtZero: true,
                                ticks: {
                                    callback: function(value) {
                                        return '$' + value.toLocaleString();
                                    },
                                    font: { size: 12 }
                                }
                            },
                            y: {
                                ticks: {
                                    font: { size: Math.max(10, 14 - Math.floor(categoryCount / 5)) },
                                    autoSkip: false,
                                    maxTicksLimit: undefined
                                }
                            }
                        } : {
                            x: {
                                ticks: {
                                    maxRotation: categoryCount > 6 ? 90 : 45,
                                    minRotation: categoryCount > 4 ? 45 : 0,
                                    font: { size: Math.max(10, 14 - Math.floor(categoryCount / 3)) },
                                    autoSkip: false,
                                    maxTicksLimit: undefined
                                }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    callback: function(value) {
                                        return '$' + value.toLocaleString();
                                    },
                                    font: { size: 12 }
                                }
                            }
                        },
                        layout: {
                            padding: {
                                bottom: !useHorizontal && categoryCount > 4 ? 30 : 10
                            }
                        }
                    };
                    return <Bar data={data} height={barHeight} options={barOptions} />;
                case 'line':
                    return <Line data={data} height={400} options={{
                        ...expandedOptions,
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    callback: function(value) {
                                        return '$' + value.toLocaleString();
                                    }
                                }
                            }
                        }
                    }} />;
                default:
                    return <div>Chart type not supported</div>;
            }
        };

        const modalHeight = chartType === 'bar' && data.labels?.length > 8 
            ? Math.min(800, Math.max(500, data.labels?.length * 30 + 200)) 
            : 500;

        return (
            <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
                <div className="modal-dialog modal-xl" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">{title}</h5>
                            <button type="button" className="btn-close" onClick={onClose}></button>
                        </div>
                        <div className="modal-body" style={{ height: `${modalHeight}px`, overflowY: 'auto' }}>
                            {renderExpandedChart()}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary" onClick={onClose}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const { budgetPieData, categoryBarData, monthlyLineData } = prepareChartData();

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ height: '400px' }}>
                <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container-fluid">
                <div className="row">
                    <div className="col-12">
                        <Alert variant="warning" className="text-center">
                            <h4>{error}</h4>
                            {(error.includes('Create a budget first') || error.includes('No financial data available')) && (
                                <>
                                    {/* Create Budget Button - Only for ADMIN users */}
                                    {user?.userType === 'ADMIN' && (
                                        <Button 
                                            variant="success" 
                                            onClick={() => {
                                                console.log('🎯 Create Budget Button Clicked!');
                                                setShowBudgetModal(true);
                                                console.log('🎯 Modal state set to true');
                                            }}
                                            className="mt-3"
                                            size="lg"
                                        >
                                            <i className="fas fa-plus me-2"></i>
                                            Create Project Budget
                                        </Button>
                                    )}
                                    {/* For non-ADMIN users, show contact admin message */}
                                    {user?.userType !== 'ADMIN' && (
                                        <div className="mt-3">
                                            <Alert variant="info">
                                                <i className="fas fa-info-circle me-2"></i>
                                                Please contact an administrator to create the project budget.
                                            </Alert>
                                        </div>
                                    )}
                                </>
                            )}
                        </Alert>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="container-fluid">
            {/* Modal now handled by DOM manipulation in useEffect */}
            
            {/* Header */}
            <div className="row mb-4">
                <div className="col-12">
                    <div className="d-flex justify-content-between align-items-center">
                        <div>
                            <h2 className="text-primary">Financial Management</h2>
                            <p className="text-muted mb-0">
                                Project: {project?.title} | 
                                Status: <span className={`badge badge-${dashboardData?.budget?.status === 'WITHIN_BUDGET' ? 'success' : dashboardData?.budget?.status === 'NEAR_LIMIT' ? 'warning' : 'danger'}`}>
                                    {dashboardData?.budget?.status?.replace('_', ' ')}
                                </span>
                            </p>
                        </div>
                        <div>
                            {/* Add Expense Button - Only for ADMIN and INTERNAL users */}
                            {(user?.userType === 'ADMIN' || user?.userType === 'INTERNAL') && (
                                <Button 
                                    variant="outline-primary" 
                                    className="me-2"
                                    onClick={() => setShowExpenseModal(true)}
                                >
                                    <i className="fas fa-plus me-1"></i> Add Expense
                                </Button>
                            )}
                            {/* For EXTERNAL users, show view-only message */}
                            {user?.userType === 'EXTERNAL' && (
                                <Button 
                                    variant="outline-secondary" 
                                    className="me-2"
                                    disabled
                                    title="External users can only view the workflow"
                                >
                                    <i className="fas fa-eye me-1"></i> View Only
                                </Button>
                            )}
                            <Button 
                                variant="primary"
                                onClick={() => navigate(`/project-details/${encodeURIComponent(project.title)}`)}
                            >
                                <i className="fas fa-arrow-left me-1"></i> Back to Project
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
                <Nav variant="tabs" className="mb-4">
                    <Nav.Item>
                        <Nav.Link eventKey="overview">Overview</Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                        <Nav.Link eventKey="analytics">Analytics</Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                        <Nav.Link eventKey="expenses">Expenses</Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                        <Nav.Link eventKey="allocations">Budget Allocations</Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                        <Nav.Link eventKey="insights">AI Insights</Nav.Link>
                    </Nav.Item>
                </Nav>

                <Tab.Content>
                    {/* Overview Tab */}
                    <Tab.Pane eventKey="overview">
                        <Row>
                            {/* Budget Overview Cards */}
                            <Col xl={3} lg={6} sm={6}>
                                <Card className="card-widget">
                                    <Card.Body>
                                        <div className="media">
                                            <span className="avatar bg-primary">
                                                <i className="fas fa-wallet"></i>
                                            </span>
                                            <div className="media-body">
                                                <p className="text-muted mb-1">Total Budget</p>
                                                <h3 className="mb-0">${dashboardData?.budget?.total?.toLocaleString()}</h3>
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            
                            <Col xl={3} lg={6} sm={6}>
                                <Card className="card-widget">
                                    <Card.Body>
                                        <div className="media">
                                            <span className="avatar bg-danger">
                                                <i className="fas fa-money-bill-wave"></i>
                                            </span>
                                            <div className="media-body">
                                                <p className="text-muted mb-1">Amount Spent</p>
                                                <h3 className="mb-0">${dashboardData?.budget?.spent?.toLocaleString()}</h3>
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            
                            <Col xl={3} lg={6} sm={6}>
                                <Card className="card-widget">
                                    <Card.Body>
                                        <div className="media">
                                            <span className="avatar bg-success">
                                                <i className="fas fa-piggy-bank"></i>
                                            </span>
                                            <div className="media-body">
                                                <p className="text-muted mb-1">Remaining</p>
                                                <h3 className="mb-0">${dashboardData?.budget?.remaining?.toLocaleString()}</h3>
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            
                            <Col xl={3} lg={6} sm={6}>
                                <Card className="card-widget">
                                    <Card.Body>
                                        <div className="media">
                                            <span className="avatar bg-warning">
                                                <i className="fas fa-percentage"></i>
                                            </span>
                                            <div className="media-body">
                                                <p className="text-muted mb-1">Utilization</p>
                                                <h3 className="mb-0">{dashboardData?.budget?.utilizationPercentage}%</h3>
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>

                        {/* Budget Progress and Recent Expenses */}
                        <Row>
                            <Col xl={8}>
                                <Card>
                                    <Card.Header>
                                        <h4 className="card-title">Budget Allocation</h4>
                                    </Card.Header>
                                    <Card.Body>
                                        {dashboardData?.allocations && Array.isArray(dashboardData.allocations) && dashboardData.allocations.length > 0 ? (
                                            dashboardData.allocations.map((allocation, index) => (
                                                <div key={index} className="mb-3">
                                                    <div className="d-flex justify-content-between mb-1">
                                                        <span className="font-w600">{allocation.category}</span>
                                                        <span>${allocation.spent?.toLocaleString() || 0} / ${allocation.allocated?.toLocaleString() || 0}</span>
                                                    </div>
                                                    <div className="progress" style={{ height: '10px' }}>
                                                        <div 
                                                            className={`progress-bar ${allocation.utilizationPercentage > 80 ? 'bg-danger' : allocation.utilizationPercentage > 60 ? 'bg-warning' : 'bg-success'}`}
                                                            style={{ width: `${Math.min(allocation.utilizationPercentage || 0, 100)}%` }}
                                                        ></div>
                                                    </div>
                                                    <small className="text-muted">{(allocation.utilizationPercentage || 0).toFixed(1)}% utilized</small>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="text-center py-4">
                                                <i className="fa fa-chart-bar fa-3x text-muted mb-3"></i>
                                                <h6 className="text-muted">No budget allocations found</h6>
                                                <p className="text-muted">Create budget allocations to track spending by category</p>
                                            </div>
                                        )}
                                    </Card.Body>
                                </Card>
                            </Col>
                            
                            <Col xl={4}>
                                <Card>
                                    <Card.Header>
                                        <h4 className="card-title">Recent Expenses</h4>
                                    </Card.Header>
                                    <Card.Body>
                                        {dashboardData?.recentExpenses?.slice(0, 5).map((expense, index) => (
                                            <div key={index} className="d-flex justify-content-between align-items-center mb-3">
                                                <div>
                                                    <h6 className="mb-0">{expense.title}</h6>
                                                    <small className="text-muted">{expense.submittedBy}</small>
                                                </div>
                                                <div className="text-end">
                                                    <strong>${expense.amount.toLocaleString()}</strong>
                                                    <br />
                                                    <small style={{ color: expense.categoryColor }}>{expense.category}</small>
                                                </div>
                                            </div>
                                        ))}
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>
                    </Tab.Pane>

                    {/* Analytics Tab */}
                    <Tab.Pane eventKey="analytics">
                        <Row>
                            <Col xl={4} lg={6} className="mb-4">
                                <Card className="h-100">
                                    <Card.Header className="d-flex justify-content-between align-items-center">
                                        <h5 className="card-title mb-0">Budget Overview</h5>
                                        <button 
                                            className="btn btn-primary btn-sm"
                                            onClick={() => setExpandedChart({
                                                type: 'pie',
                                                title: 'Budget Utilization Details',
                                                data: budgetPieData
                                            })}
                                        >
                                            <i className="fa fa-chart-pie me-2"></i>
                                            View Details
                                        </button>
                                    </Card.Header>
                                    <Card.Body className="text-center">
                                        <div style={{ height: '200px' }}>
                                            <BudgetPieChart data={budgetPieData} />
                                        </div>
                                        <div className="mt-3">
                                            <h6>Utilization: {dashboardData?.budget?.utilizationPercentage || 0}%</h6>
                                            <p className="text-muted mb-0">Click "View Details" for expanded view</p>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            
                            <Col xl={4} lg={6} className="mb-4">
                                <Card className="h-100">
                                    <Card.Header className="d-flex justify-content-between align-items-center">
                                        <h5 className="card-title mb-0">Category Analysis</h5>
                                        <button 
                                            className="btn btn-success btn-sm"
                                            onClick={() => setExpandedChart({
                                                type: 'bar',
                                                title: 'Spending by Category - Detailed View',
                                                data: categoryBarData
                                            })}
                                        >
                                            <i className="fa fa-chart-bar me-2"></i>
                                            View Details
                                        </button>
                                    </Card.Header>
                                    <Card.Body className="text-center">
                                        <div style={{ height: '200px' }}>
                                            <CategoryBarChart data={categoryBarData} />
                                        </div>
                                        <div className="mt-3">
                                            <h6>Total Categories: {dashboardData?.categorySpending?.length || 0}</h6>
                                            <p className="text-muted mb-0">Click "View Details" for all categories</p>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            
                            <Col xl={4} lg={12} className="mb-4">
                                <Card className="h-100">
                                    <Card.Header className="d-flex justify-content-between align-items-center">
                                        <h5 className="card-title mb-0">Spending Trends</h5>
                                        <button 
                                            className="btn btn-info btn-sm"
                                            onClick={() => setExpandedChart({
                                                type: 'line',
                                                title: 'Monthly Spending Trend - Detailed View',
                                                data: monthlyLineData
                                            })}
                                        >
                                            <i className="fa fa-chart-line me-2"></i>
                                            View Details
                                        </button>
                                    </Card.Header>
                                    <Card.Body className="text-center">
                                        <div style={{ height: '200px' }}>
                                            <MonthlyLineChart data={monthlyLineData} />
                                        </div>
                                        <div className="mt-3">
                                            <h6>Tracking Period: {dashboardData?.monthlyTrend?.length || 0} months</h6>
                                            <p className="text-muted mb-0">Click "View Details" for expanded timeline</p>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>
                        
                        <Row>
                            <Col xl={12}>
                                <Card>
                                    <Card.Header>
                                        <h5 className="card-title mb-0">Quick Analytics Summary</h5>
                                    </Card.Header>
                                    <Card.Body>
                                        <Row>
                                            <Col md={3} className="text-center">
                                                <i className="fa fa-wallet text-primary fa-2x mb-2"></i>
                                                <h6>Total Budget</h6>
                                                <h4>${dashboardData?.budget?.total?.toLocaleString() || 0}</h4>
                                            </Col>
                                            <Col md={3} className="text-center">
                                                <i className="fa fa-credit-card text-danger fa-2x mb-2"></i>
                                                <h6>Amount Spent</h6>
                                                <h4>${dashboardData?.budget?.spent?.toLocaleString() || 0}</h4>
                                            </Col>
                                            <Col md={3} className="text-center">
                                                <i className="fa fa-piggy-bank text-success fa-2x mb-2"></i>
                                                <h6>Remaining</h6>
                                                <h4>${dashboardData?.budget?.remaining?.toLocaleString() || 0}</h4>
                                            </Col>
                                            <Col md={3} className="text-center">
                                                <i className="fa fa-chart-line text-info fa-2x mb-2"></i>
                                                <h6>Utilization</h6>
                                                <h4>{dashboardData?.budget?.utilizationPercentage || 0}%</h4>
                                            </Col>
                                        </Row>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>
                    </Tab.Pane>

                    {/* AI Insights Tab */}
                    <Tab.Pane eventKey="insights">
                        {dashboardData?.aiInsights ? (
                            <Row>
                                <Col xl={12}>
                                    <Card>
                                        <Card.Header>
                                            <h4 className="card-title">
                                                <i className="fas fa-robot me-2"></i>
                                                AI Financial Insights
                                            </h4>
                                        </Card.Header>
                                        <Card.Body>
                                            <div className="mb-4">
                                                <h5>Overall Assessment</h5>
                                                <Alert variant={dashboardData.aiInsights.healthStatus === 'Good' ? 'success' : dashboardData.aiInsights.healthStatus === 'Warning' ? 'warning' : 'danger'}>
                                                    <strong>{dashboardData.aiInsights.healthStatus}:</strong> {dashboardData.aiInsights.overallInsight}
                                                </Alert>
                                            </div>
                                            
                                            <Row>
                                                <Col md={6}>
                                                    <h6>Key Insights</h6>
                                                    <ul className="list-unstyled">
                                                        {dashboardData.aiInsights.keyInsights?.map((insight, index) => (
                                                            <li key={index} className="mb-2">
                                                                <i className="fas fa-lightbulb text-warning me-2"></i>
                                                                {insight}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </Col>
                                                
                                                <Col md={6}>
                                                    <h6>Recommendations</h6>
                                                    <ul className="list-unstyled">
                                                        {dashboardData.aiInsights.recommendations?.map((rec, index) => (
                                                            <li key={index} className="mb-2">
                                                                <i className="fas fa-check text-success me-2"></i>
                                                                {rec}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </Col>
                                            </Row>
                                            
                                            <div className="mt-4">
                                                <h6>Risk Assessment</h6>
                                                <p className="text-muted">{dashboardData.aiInsights.riskAssessment}</p>
                                            </div>
                                            
                                            <div className="mt-4">
                                                <h6>Budget Forecast</h6>
                                                <p className="text-muted">{dashboardData.aiInsights.forecast}</p>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </Col>
                            </Row>
                        ) : (
                            <Alert variant="info">
                                <i className="fas fa-info-circle me-2"></i>
                                AI insights will be available once there is sufficient financial data.
                            </Alert>
                        )}
                    </Tab.Pane>

                    {/* Expenses Management Tab */}
                    <Tab.Pane eventKey="expenses">
                        <ExpenseManagement 
                            projectId={project?._id} 
                            onExpenseUpdate={fetchDashboardData}
                            allocations={dashboardData?.allocations || []}
                            categories={categories}
                        />
                    </Tab.Pane>

                    {/* Budget Allocations Tab */}
                    <Tab.Pane eventKey="allocations">
                        <Row>
                            <Col xl={12}>
                                <Card>
                                    <Card.Header className="d-flex justify-content-between align-items-center">
                                        <h4 className="card-title">Budget Allocations Management</h4>
                                        <button className="btn btn-primary" onClick={() => setShowAllocationModal(true)}>
                                            <i className="fa fa-plus me-2"></i>Add Allocation
                                        </button>
                                    </Card.Header>
                                    <Card.Body>
                                        {dashboardData?.allocations && Array.isArray(dashboardData.allocations) && dashboardData.allocations.length > 0 ? (
                                            <div className="row">
                                                {dashboardData.allocations.map((allocation, index) => (
                                                    <div key={index} className="col-lg-4 col-md-6 mb-4">
                                                        <Card className="h-100">
                                                            <Card.Header className="bg-light">
                                                                <h5 className="mb-0">{allocation.category}</h5>
                                                            </Card.Header>
                                                            <Card.Body>
                                                                <div className="d-flex justify-content-between mb-2">
                                                                    <span className="text-muted">Allocated:</span>
                                                                    <span className="fw-bold">${allocation.allocated?.toLocaleString() || 0}</span>
                                                                </div>
                                                                <div className="d-flex justify-content-between mb-2">
                                                                    <span className="text-muted">Spent:</span>
                                                                    <span className="fw-bold text-danger">${allocation.spent?.toLocaleString() || 0}</span>
                                                                </div>
                                                                <div className="d-flex justify-content-between mb-3">
                                                                    <span className="text-muted">Remaining:</span>
                                                                    <span className="fw-bold text-success">${allocation.remaining?.toLocaleString() || 0}</span>
                                                                </div>
                                                                
                                                                <div className="progress mb-2" style={{ height: '15px' }}>
                                                                    <div 
                                                                        className={`progress-bar ${
                                                                            allocation.utilizationPercentage > 90 ? 'bg-danger' : 
                                                                            allocation.utilizationPercentage > 75 ? 'bg-warning' : 
                                                                            'bg-success'
                                                                        }`}
                                                                        style={{ width: `${Math.min(allocation.utilizationPercentage || 0, 100)}%` }}
                                                                    ></div>
                                                                </div>
                                                                
                                                                <div className="d-flex justify-content-between align-items-center mb-3">
                                                                    <small className="text-muted">
                                                                        {(allocation.utilizationPercentage || 0).toFixed(1)}% utilized
                                                                    </small>
                                                                    <span className={`badge ${
                                                                        allocation.utilizationPercentage > 90 ? 'bg-danger' : 
                                                                        allocation.utilizationPercentage > 75 ? 'bg-warning' : 
                                                                        'bg-success'
                                                                    }`}>
                                                                        {allocation.expenseCount || 0} expenses
                                                                    </span>
                                                                </div>
                                                                
                                                                {/* Admin Actions */}
                                                                {user?.userType === 'ADMIN' && (
                                                                    <div className="d-flex gap-2">
                                                                        <button 
                                                                            className="btn btn-outline-primary btn-sm flex-fill"
                                                                            onClick={() => handleEditAllocation(allocation)}
                                                                        >
                                                                            <i className="fa fa-edit me-1"></i>Edit
                                                                        </button>
                                                                        <button 
                                                                            className="btn btn-outline-danger btn-sm flex-fill"
                                                                            onClick={() => handleDeleteAllocation(allocation)}
                                                                        >
                                                                            <i className="fa fa-trash me-1"></i>Delete
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </Card.Body>
                                                        </Card>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-5">
                                                <i className="fa fa-chart-pie fa-5x text-muted mb-4"></i>
                                                <h4 className="text-muted">No Budget Allocations</h4>
                                                <p className="text-muted mb-4">
                                                    Create budget allocations to distribute your project budget across different categories.
                                                </p>
                                                <button className="btn btn-primary btn-lg" onClick={() => setShowBudgetModal(true)}>
                                                    <i className="fa fa-plus me-2"></i>Create First Allocation
                                                </button>
                                            </div>
                                        )}
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>
                    </Tab.Pane>
                </Tab.Content>
            </Tab.Container>

            {/* Create Budget Modal */}
            {/* Removed duplicate modal - keeping only the React Portal version */}
            
            {/* Original React Bootstrap Modal - Hidden for now */}
            <Modal 
                show={false} 
                onHide={() => {
                    console.log('🎯 Modal closing');
                    setShowBudgetModal(false);
                }} 
                size="lg"
                style={{ zIndex: 9999 }}
                backdrop="static"
            >
                <Modal.Header closeButton>
                    <Modal.Title>Create Project Budget</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleCreateBudget}>
                    <Modal.Body>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Total Budget *</Form.Label>
                                    <Form.Control
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={budgetForm.totalBudget}
                                        onChange={(e) => setBudgetForm({...budgetForm, totalBudget: e.target.value})}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Currency</Form.Label>
                                    <Form.Select
                                        value={budgetForm.currency}
                                        onChange={(e) => setBudgetForm({...budgetForm, currency: e.target.value})}
                                    >
                                        <option value="USD">USD</option>
                                        <option value="EUR">EUR</option>
                                        <option value="GBP">GBP</option>
                                        <option value="CAD">CAD</option>
                                        <option value="AUD">AUD</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                        </Row>
                        <Form.Group className="mb-3">
                            <Form.Label>Budget Notes</Form.Label>
                            <Form.Control
                                as="textarea"
                                rows={3}
                                value={budgetForm.budgetNotes}
                                onChange={(e) => setBudgetForm({...budgetForm, budgetNotes: e.target.value})}
                                placeholder="Optional notes about the budget..."
                            />
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowBudgetModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="success" type="submit">
                            <i className="fas fa-save me-2"></i>
                            Create Budget
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Create Expense Modal */}
            <Modal show={showExpenseModal} onHide={() => setShowExpenseModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Add New Expense</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleCreateExpense}>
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
                                        {categories.map(category => (
                                            <option key={category._id} value={category._id}>
                                                {category.name}
                                            </option>
                                        ))}
                                    </Form.Select>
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
                                        <option value="LABOR">Labor</option>
                                        <option value="MATERIAL">Material</option>
                                        <option value="SERVICE">Service</option>
                                        <option value="TRAVEL">Travel</option>
                                        <option value="EQUIPMENT">Equipment</option>
                                        <option value="SOFTWARE">Software</option>
                                        <option value="OTHER">Other</option>
                                    </Form.Select>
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
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowExpenseModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            Add Expense
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Create Allocation Modal */}
            <Modal show={showAllocationModal} onHide={() => setShowAllocationModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Create Budget Allocation</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleCreateAllocation}>
                    <Modal.Body>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Category *</Form.Label>
                                    <Form.Select
                                        value={allocationForm.categoryId}
                                        onChange={(e) => setAllocationForm({...allocationForm, categoryId: e.target.value})}
                                        required
                                    >
                                        <option value="">Select Category</option>
                                        {categories.filter(category => {
                                            // Only show categories that don't already have allocations
                                            const hasAllocation = dashboardData?.allocations?.some(alloc => alloc.categoryId === category._id);
                                            return !hasAllocation;
                                        }).map(category => (
                                            <option key={category._id} value={category._id}>
                                                {category.name}
                                            </option>
                                        ))}
                                    </Form.Select>
                                    {categories.filter(category => {
                                        const hasAllocation = dashboardData?.allocations?.some(alloc => alloc.categoryId === category._id);
                                        return !hasAllocation;
                                    }).length === 0 && (
                                        <Form.Text className="text-muted">
                                            All categories already have budget allocations
                                        </Form.Text>
                                    )}
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Allocated Amount ($) *</Form.Label>
                                    <Form.Control
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={allocationForm.allocatedAmount}
                                        onChange={(e) => setAllocationForm({...allocationForm, allocatedAmount: e.target.value})}
                                        required
                                    />
                                    <Form.Text className="text-muted">
                                        Available for allocation: ${dashboardData?.budget?.remaining?.toLocaleString() || 0}
                                        <br />
                                        <small>This is the remaining unspent budget available for new allocations</small>
                                    </Form.Text>
                                </Form.Group>
                            </Col>
                        </Row>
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
                        <Button variant="secondary" onClick={() => setShowAllocationModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            Create Allocation
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Edit Allocation Modal */}
            <Modal show={!!editAllocation} onHide={() => setEditAllocation(null)} size="lg">
                <Form onSubmit={handleUpdateAllocation}>
                    <Modal.Header closeButton>
                        <Modal.Title>Edit Budget Allocation</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <Row>
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Category</Form.Label>
                                    <Form.Control 
                                        type="text" 
                                        value={categories.find(cat => cat._id === editAllocationForm.category)?.name || 'Unknown Category'}
                                        disabled
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Allocated Amount ($)</Form.Label>
                                    <Form.Control 
                                        type="number" 
                                        step="0.01" 
                                        min="0" 
                                        placeholder="Enter allocated amount"
                                        value={editAllocationForm.allocatedAmount}
                                        onChange={(e) => setEditAllocationForm({
                                            ...editAllocationForm,
                                            allocatedAmount: e.target.value
                                        })}
                                        required
                                    />
                                    <Form.Text className="text-muted">
                                        Current spending: ${editAllocation?.spent?.toLocaleString() || 0}
                                        <br />
                                        Available for allocation: ${((dashboardData?.budget?.remaining || 0) + (editAllocation?.allocated || 0)).toLocaleString()}
                                    </Form.Text>
                                </Form.Group>
                            </Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setEditAllocation(null)}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            Update Allocation
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Chart Expansion Modal */}
            {expandedChart && (
                <ChartModal
                    isOpen={!!expandedChart}
                    onClose={() => setExpandedChart(null)}
                    title={expandedChart.title}
                    chartType={expandedChart.type}
                    data={expandedChart.data}
                />
            )}
        </div>
    );
};

export default FinancialDashboard;
