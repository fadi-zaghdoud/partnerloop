import React, { useState, useEffect, useCallback } from 'react';
import { Card, Table, Button, Modal, Form, Badge, Alert, Row, Col, Dropdown } from 'react-bootstrap';
import LineChart1 from '../charts/Chartjs/line1';
import BarChart1 from '../charts/Chartjs/bar1';
import ChartPie from '../charts/Chartjs/pie';
import axiosInstance from '../../../utils/axios';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';

const FinancialReports = ({ projectId }) => {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);

    // Helper function to format currency properly for PDF
    const formatCurrencyForPDF = (amount) => {
        if (!amount && amount !== 0) return '0';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    };
    
    // Helper function to format numbers properly for PDF
    const formatNumberForPDF = (num) => {
        if (!num && num !== 0) return '0';
        return new Intl.NumberFormat('en-US').format(num);
    };
    const [showGenerateModal, setShowGenerateModal] = useState(false);
    const [generatingReport, setGeneratingReport] = useState(false);
    const [selectedReport, setSelectedReport] = useState(null);
    const [reportData, setReportData] = useState(null);

    const [reportForm, setReportForm] = useState({
        reportType: 'MONTHLY_SUMMARY',
        title: '',
        description: '',
        startDate: '',
        endDate: '',
        includeCategories: true,
        includeExpenses: true,
        includeAllocations: true,
        includeAIInsights: true
    });

    useEffect(() => {
        fetchReports();
        // Set default date range (current month)
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        
        setReportForm(prev => ({
            ...prev,
            startDate: firstDay.toISOString().split('T')[0],
            endDate: lastDay.toISOString().split('T')[0],
            title: generateDefaultTitle('MONTHLY_SUMMARY', firstDay, lastDay)
        }));
    }, [projectId]);

    const generateDefaultTitle = (reportType, startDate, endDate) => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const monthNames = ["January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"];
        
        switch (reportType) {
            case 'BUDGET_SUMMARY':
                return `Budget Summary Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'EXPENSE_BREAKDOWN':
                return `Expense Breakdown Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'CATEGORY_ANALYSIS':
                return `Category Analysis Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'TIME_BASED_ANALYSIS':
                return `Time-Based Analysis Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'BUDGET_VARIANCE':
                return `Budget Variance Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'COST_FORECAST':
                return `Cost Forecast Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'TEAM_EXPENSE_REPORT':
                return `Team Expense Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'CLIENT_BILLING_REPORT':
                return `Client Billing Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            case 'MONTHLY_SUMMARY':
                return `${monthNames[start.getMonth()]} ${start.getFullYear()} Monthly Summary`;
            case 'QUARTERLY_SUMMARY':
                const quarter = Math.floor(start.getMonth() / 3) + 1;
                return `Q${quarter} ${start.getFullYear()} Quarterly Summary`;
            case 'PROJECT_CLOSURE_REPORT':
                return `Project Closure Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
            default:
                return `Financial Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
        }
    };

    const fetchReports = useCallback(async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get(`/financial/projects/${projectId}/reports`);
            // Ensure reports is always an array
            setReports(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error('Error fetching reports:', error);
            // Set empty array on error to prevent map() errors
            setReports([]);
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    const generateReport = async (e) => {
        e.preventDefault();
        try {
            setGeneratingReport(true);
            
            // Show loading message
            const loadingMessage = document.createElement('div');
            loadingMessage.innerHTML = `
                <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); 
                     background: white; padding: 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.3); 
                     text-align: center; z-index: 10000;">
                    <div class="spinner-border text-primary mb-3" role="status"></div>
                    <h5>Generating Financial Report</h5>
                    <p>Please wait while we generate your comprehensive financial report with AI insights...</p>
                    <small class="text-muted">This may take 15-30 seconds</small>
                </div>
                <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                     background: rgba(0,0,0,0.5); z-index: 9999;"></div>
            `;
            document.body.appendChild(loadingMessage);
            
            const response = await axiosInstance.post(`/financial/projects/${projectId}/reports`, {
                ...reportForm,
                projectId
            });
            
            // Remove loading message
            document.body.removeChild(loadingMessage);
            
            setShowGenerateModal(false);
            setReportForm({
                reportType: 'MONTHLY_SUMMARY',
                title: '',
                description: '',
                startDate: '',
                endDate: '',
                includeCategories: true,
                includeExpenses: true,
                includeAllocations: true,
                includeAIInsights: true
            });
            
            fetchReports();
            // Show the newly generated report
            viewReport(response.data._id);
        } catch (error) {
            // Remove loading message if error occurs
            const loadingMessage = document.querySelector('[style*="z-index: 10000"]')?.parentElement;
            if (loadingMessage) document.body.removeChild(loadingMessage);
            
            console.error('Error generating report:', error);
            alert('Failed to generate report: ' + (error.response?.data?.error || error.message));
        } finally {
            setGeneratingReport(false);
        }
    };

    const viewReport = async (reportId) => {
        try {
            const response = await axiosInstance.get(`/financial/reports/${reportId}`);
            console.log('📊 Report response:', response.data);
            console.log('📊 Report data structure:', {
                hasData: !!response.data.data,
                dataKeys: response.data.data ? Object.keys(response.data.data) : [],
                reportPeriod: response.data.reportPeriod,
                status: response.data.status
            });
            
            setSelectedReport(response.data);
            setReportData(response.data.data); // Changed from response.data.reportData to response.data.data
            
            console.log('📊 Report data set:', response.data.data);
        } catch (error) {
            console.error('Error fetching report details:', error);
        }
    };

    const downloadReport = async (reportId, format = 'pdf') => {
        try {
            const response = await axiosInstance.get(`/financial/reports/${reportId}/download`, {
                params: { format }
            });
            
            const reportData = response.data.data;
            const report = reports.find(r => r._id === reportId);
            const filename = `financial_report_${report?.reportType?.toLowerCase() || 'report'}_${new Date().toISOString().split('T')[0]}`;
            
            if (format === 'excel') {
                // Create Excel file
                const workbook = XLSX.utils.book_new();
                
                // Create summary sheet
                const summaryData = [
                    ['Financial Report', ''],
                    ['Title', reportData.title],
                    ['Project', reportData.projectName],
                    ['Date Range', `${reportData.dateRange?.startDate ? new Date(reportData.dateRange.startDate).toLocaleDateString() : 'N/A'} to ${reportData.dateRange?.endDate ? new Date(reportData.dateRange.endDate).toLocaleDateString() : 'N/A'}`],
                    ['Generated', new Date(reportData.generatedAt).toLocaleDateString()],
                    ['', ''],
                    ['Summary', ''],
                    ['Total Budget', formatCurrencyForPDF(reportData.summary?.totalBudget)],
                    ['Total Spent', formatCurrencyForPDF(reportData.summary?.totalSpent)],
                    ['Remaining Budget', formatCurrencyForPDF(reportData.summary?.remainingBudget)],
                    ['Budget Utilization', `${reportData.summary?.utilizationPercentage || '0'}%`],
                    ['Number of Expenses', formatNumberForPDF(reportData.summary?.numberOfExpenses)],
                    ['', ''],
                    ['Insights', ''],
                    [reportData.insights || 'No insights available']
                ];
                
                const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
                XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
                
                // Create details sheet if available
                if (reportData.details && reportData.details.expenses) {
                    const detailsData = [
                        ['Expense Details', '', '', ''],
                        ['Date', 'Title', 'Category', 'Amount']
                    ];
                    
                    reportData.details.expenses.forEach(expense => {
                        detailsData.push([
                            expense.date ? new Date(expense.date).toLocaleDateString() : 'N/A',
                            expense.title || 'N/A',
                            expense.category || 'N/A',
                            formatCurrencyForPDF(expense.amount)
                        ]);
                    });
                    
                    const detailsSheet = XLSX.utils.aoa_to_sheet(detailsData);
                    XLSX.utils.book_append_sheet(workbook, detailsSheet, 'Details');
                }
                
                // Save Excel file
                XLSX.writeFile(workbook, `${filename}.xlsx`);
                
            } else {
                // Create comprehensive PDF report
                const doc = new jsPDF();
                let yPos = 20;
                const pageHeight = doc.internal.pageSize.height;
                const margin = 20;
                
                // Helper function to add new page if needed
                const checkAddPage = (requiredSpace = 30) => {
                    if (yPos + requiredSpace > pageHeight - margin) {
                        doc.addPage();
                        yPos = 20;
                    }
                };
                
                // Cover Page
                doc.setFontSize(24);
                doc.setFont(undefined, 'bold');
                doc.text('FINANCIAL REPORT', 105, 60, { align: 'center' });
                
                doc.setFontSize(18);
                doc.setFont(undefined, 'normal');
                doc.text(reportData.title || 'Financial Analysis', 105, 80, { align: 'center' });
                
                doc.setFontSize(14);
                doc.text(`Project: ${reportData.projectName || 'N/A'}`, 105, 100, { align: 'center' });
                doc.text(`Period: ${reportData.dateRange?.startDate ? new Date(reportData.dateRange.startDate).toLocaleDateString() : 'N/A'} - ${reportData.dateRange?.endDate ? new Date(reportData.dateRange.endDate).toLocaleDateString() : 'N/A'}`, 105, 115, { align: 'center' });
                doc.text(`Generated: ${new Date(reportData.generatedAt).toLocaleDateString()}`, 105, 130, { align: 'center' });
                
                // Add footer to first page
                doc.setFontSize(10);
                doc.text('Confidential Financial Analysis', 105, pageHeight - 20, { align: 'center' });
                
                // Add new page for content
                doc.addPage();
                yPos = 20;
                
                // Executive Summary
                doc.setFontSize(18);
                doc.setFont(undefined, 'bold');
                doc.text('EXECUTIVE SUMMARY', 20, yPos);
                yPos += 15;
                
                doc.setFontSize(12);
                doc.setFont(undefined, 'normal');
                
                if (reportData.summary) {
                    const utilizationPercentage = reportData.summary.utilizationPercentage || 0;
                    const status = utilizationPercentage >= 100 ? 'OVER BUDGET' : utilizationPercentage >= 80 ? 'NEAR LIMIT' : 'WITHIN BUDGET';
                    
                    const summaryText = `This financial report provides a comprehensive analysis of project expenditures and budget performance. The project has utilized ${utilizationPercentage}% of its allocated budget, indicating a ${status} status. With a total budget of ${formatCurrencyForPDF(reportData.summary.totalBudget)}, the project has spent ${formatCurrencyForPDF(reportData.summary.totalSpent)}, leaving ${formatCurrencyForPDF(reportData.summary.remainingBudget)} in remaining funds.`;
                    
                    const splitSummary = doc.splitTextToSize(summaryText, 170);
                    doc.text(splitSummary, 20, yPos);
                    yPos += splitSummary.length * 6 + 15;
                }
                
                checkAddPage();
                
                // Financial Overview
                doc.setFontSize(16);
                doc.setFont(undefined, 'bold');
                doc.text('FINANCIAL OVERVIEW', 20, yPos);
                yPos += 15;
                
                doc.setFontSize(12);
                doc.setFont(undefined, 'normal');
                
                if (reportData.summary) {
                    // Create a table-like structure
                    const tableData = [
                        ['Total Project Budget:', formatCurrencyForPDF(reportData.summary.totalBudget)],
                        ['Total Expenditures:', formatCurrencyForPDF(reportData.summary.totalSpent)],
                        ['Remaining Budget:', formatCurrencyForPDF(reportData.summary.remainingBudget)],
                        ['Budget Utilization:', `${reportData.summary.utilizationPercentage || '0'}%`],
                        ['Number of Transactions:', formatNumberForPDF(reportData.summary.numberOfExpenses)],
                        ['Average Transaction Size:', formatCurrencyForPDF(reportData.summary.averageExpenseAmount)]
                    ];
                    
                    tableData.forEach(row => {
                        doc.setFont(undefined, 'normal');
                        doc.text(row[0], 25, yPos);
                        doc.setFont(undefined, 'bold');
                        doc.text(row[1], 120, yPos);
                        yPos += 8;
                    });
                    yPos += 10;
                }
                
                checkAddPage();
                
                // Budget Performance Analysis
                doc.setFontSize(16);
                doc.setFont(undefined, 'bold');
                doc.text('BUDGET PERFORMANCE ANALYSIS', 20, yPos);
                yPos += 15;
                
                doc.setFontSize(12);
                doc.setFont(undefined, 'normal');
                
                if (reportData.summary) {
                    const utilizationPercentage = reportData.summary.utilizationPercentage || 0;
                    let performanceAnalysis = '';
                    
                    if (utilizationPercentage >= 100) {
                        performanceAnalysis = `CRITICAL: The project has exceeded its budget by ${formatCurrencyForPDF(Math.abs(reportData.summary.remainingBudget || 0))}. Immediate budget review and corrective measures are required to prevent further overruns.`;
                    } else if (utilizationPercentage >= 80) {
                        performanceAnalysis = `WARNING: The project is approaching budget limits with ${utilizationPercentage}% utilization. Close monitoring and expense control measures are recommended to stay within budget.`;
                    } else if (utilizationPercentage >= 50) {
                        performanceAnalysis = `GOOD: The project is performing well within budget parameters with ${utilizationPercentage}% utilization. Current spending patterns indicate healthy budget management.`;
                    } else {
                        performanceAnalysis = `EXCELLENT: The project shows conservative budget utilization at ${utilizationPercentage}%. There may be opportunities for strategic investment in project acceleration or quality improvements.`;
                    }
                    
                    const splitAnalysis = doc.splitTextToSize(performanceAnalysis, 170);
                    doc.text(splitAnalysis, 20, yPos);
                    yPos += splitAnalysis.length * 6 + 15;
                }
                
                checkAddPage();
                
                // Expense Details
                if (reportData.details && reportData.details.expenses && reportData.details.expenses.length > 0) {
                    doc.setFontSize(16);
                    doc.setFont(undefined, 'bold');
                    doc.text('EXPENSE BREAKDOWN', 20, yPos);
                    yPos += 15;
                    
                    doc.setFontSize(12);
                    doc.setFont(undefined, 'normal');
                    
                    // Table headers
                    doc.setFont(undefined, 'bold');
                    doc.text('Date', 20, yPos);
                    doc.text('Description', 50, yPos);
                    doc.text('Category', 120, yPos);
                    doc.text('Amount', 160, yPos);
                    yPos += 10;
                    
                    // Draw header line
                    doc.line(20, yPos - 2, 190, yPos - 2);
                    yPos += 5;
                    
                    doc.setFont(undefined, 'normal');
                    reportData.details.expenses.slice(0, 15).forEach(expense => {
                        checkAddPage();
                        
                        const date = expense.date ? new Date(expense.date).toLocaleDateString() : 'N/A';
                        const title = expense.title?.substring(0, 20) || 'N/A';
                        const category = expense.category?.substring(0, 15) || 'N/A';
                        const amount = formatCurrencyForPDF(expense.amount);
                        
                        doc.text(date, 20, yPos);
                        doc.text(title, 50, yPos);
                        doc.text(category, 120, yPos);
                        doc.text(amount, 160, yPos);
                        yPos += 8;
                    });
                    
                    if (reportData.details.expenses.length > 15) {
                        yPos += 5;
                        doc.setFont(undefined, 'italic');
                        doc.text(`... and ${reportData.details.expenses.length - 15} more transactions`, 20, yPos);
                        yPos += 10;
                    }
                }
                
                checkAddPage();
                
                // AI Insights Section
                doc.setFontSize(16);
                doc.setFont(undefined, 'bold');
                doc.text('FINANCIAL INSIGHTS & RECOMMENDATIONS', 20, yPos);
                yPos += 15;
                
                doc.setFontSize(12);
                doc.setFont(undefined, 'normal');
                
                const insights = reportData.insights || 'AI analysis in progress...';
                const splitInsights = doc.splitTextToSize(insights, 170);
                doc.text(splitInsights, 20, yPos);
                yPos += splitInsights.length * 6 + 15;
                
                checkAddPage();
                
                // Recommendations Section
                doc.setFontSize(16);
                doc.setFont(undefined, 'bold');
                doc.text('STRATEGIC RECOMMENDATIONS', 20, yPos);
                yPos += 15;
                
                doc.setFontSize(12);
                doc.setFont(undefined, 'normal');
                
                if (reportData.summary) {
                    const utilizationPercentage = reportData.summary.utilizationPercentage || 0;
                    let recommendations = [];
                    
                    if (utilizationPercentage >= 100) {
                        recommendations = [
                            'Conduct immediate budget review and identify cost reduction opportunities',
                            'Implement strict expense approval processes for all future expenditures',
                            'Consider requesting additional budget allocation or project scope adjustment',
                            'Establish weekly budget monitoring and reporting protocols'
                        ];
                    } else if (utilizationPercentage >= 80) {
                        recommendations = [
                            'Implement enhanced expense monitoring and control measures',
                            'Review upcoming project phases and optimize resource allocation',
                            'Consider deferring non-critical expenses to future periods',
                            'Establish contingency plans for potential budget overruns'
                        ];
                    } else {
                        recommendations = [
                            'Continue current budget management practices',
                            'Consider strategic investments in project acceleration or quality improvements',
                            'Evaluate opportunities for process optimization and efficiency gains',
                            'Maintain regular budget monitoring and reporting schedules'
                        ];
                    }
                    
                    recommendations.forEach((rec, index) => {
                        checkAddPage();
                        doc.text(`${index + 1}. ${rec}`, 25, yPos);
                        yPos += 10;
                    });
                }
                
                // Add page numbers
                const pageCount = doc.internal.getNumberOfPages();
                for (let i = 1; i <= pageCount; i++) {
                    doc.setPage(i);
                    doc.setFontSize(10);
                    doc.text(`Page ${i} of ${pageCount}`, 190, pageHeight - 10, { align: 'right' });
                }
                
                // Save PDF
                doc.save(`${filename}.pdf`);
            }
            
        } catch (error) {
            console.error('Error downloading report:', error);
            alert('Failed to download report: ' + (error.response?.data?.error || error.message));
        }
    };

    const deleteReport = async (reportId) => {
        if (window.confirm('Are you sure you want to delete this report?')) {
            try {
                await axiosInstance.delete(`/financial/reports/${reportId}`);
                fetchReports();
                if (selectedReport?._id === reportId) {
                    setSelectedReport(null);
                    setReportData(null);
                }
            } catch (error) {
                console.error('Error deleting report:', error);
                alert('Failed to delete report');
            }
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const getReportTypeBadge = (type) => {
        const types = {
            WEEKLY: { variant: 'primary', text: 'Weekly' },
            MONTHLY: { variant: 'success', text: 'Monthly' },
            QUARTERLY: { variant: 'warning', text: 'Quarterly' },
            YEARLY: { variant: 'info', text: 'Yearly' },
            CUSTOM: { variant: 'secondary', text: 'Custom' }
        };
        return types[type] || { variant: 'secondary', text: type };
    };

    const prepareChartData = () => {
        if (!reportData) return {};

        // Category spending pie chart
        const categoryPieData = {
            labels: reportData.categoryBreakdown?.map(cat => cat.category) || [],
            datasets: [{
                data: reportData.categoryBreakdown?.map(cat => cat.amount) || [],
                backgroundColor: reportData.categoryBreakdown?.map(cat => cat.color) || [],
                borderWidth: 0
            }]
        };

        // Monthly trend line chart
        const monthlyLineData = {
            labels: reportData.monthlyTrend?.map(trend => trend.period) || [],
            datasets: [{
                label: 'Monthly Spending',
                data: reportData.monthlyTrend?.map(trend => trend.amount) || [],
                borderColor: '#3498db',
                backgroundColor: 'rgba(52, 152, 219, 0.1)',
                tension: 0.4,
                fill: true
            }]
        };

        // Budget vs Actual bar chart
        const budgetComparisonData = {
            labels: reportData.budgetComparison?.map(comp => comp.category) || [],
            datasets: [
                {
                    label: 'Budgeted',
                    data: reportData.budgetComparison?.map(comp => comp.budgeted) || [],
                    backgroundColor: 'rgba(52, 152, 219, 0.6)',
                },
                {
                    label: 'Actual',
                    data: reportData.budgetComparison?.map(comp => comp.actual) || [],
                    backgroundColor: 'rgba(231, 76, 60, 0.6)',
                }
            ]
        };

        return { categoryPieData, monthlyLineData, budgetComparisonData };
    };

    const { categoryPieData, monthlyLineData, budgetComparisonData } = prepareChartData();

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
        <Row>
            {/* Reports List */}
            <Col xl={4}>
                <Card>
                    <Card.Header>
                        <div className="d-flex justify-content-between align-items-center">
                            <h4 className="card-title mb-0">Financial Reports</h4>
                            <Button 
                                variant="primary" 
                                size="sm"
                                onClick={() => setShowGenerateModal(true)}
                            >
                                <i className="fas fa-plus me-1"></i>Generate
                            </Button>
                        </div>
                    </Card.Header>
                    <Card.Body className="p-0">
                        {!Array.isArray(reports) || reports.length === 0 ? (
                            <Alert variant="info" className="m-3">
                                {loading ? 'Loading reports...' : 'No reports generated yet. Create your first financial report.'}
                            </Alert>
                        ) : (
                            <div className="list-group list-group-flush">
                                {reports.map((report) => {
                                    const typeBadge = getReportTypeBadge(report.reportType);
                                    return (
                                        <div 
                                            key={report._id}
                                            className={`list-group-item list-group-item-action ${selectedReport?._id === report._id ? 'active' : ''}`}
                                            onClick={() => viewReport(report._id)}
                                            style={{ cursor: 'pointer' }}
                                        >
                                            <div className="d-flex justify-content-between align-items-start">
                                                <div>
                                                    <Badge bg={typeBadge.variant} className="mb-2">
                                                        {typeBadge.text}
                                                    </Badge>
                                                    <p className="mb-1">
                                                        <strong>{new Date(report.startDate).toLocaleDateString()} - {new Date(report.endDate).toLocaleDateString()}</strong>
                                                    </p>
                                                    <small className="text-muted">
                                                        Generated: {new Date(report.createdAt).toLocaleDateString()}
                                                    </small>
                                                </div>
                                                <Dropdown>
                                                    <Dropdown.Toggle variant="link" size="sm" className="text-muted">
                                                        <i className="fas fa-ellipsis-v"></i>
                                                    </Dropdown.Toggle>
                                                    <Dropdown.Menu>
                                                        <Dropdown.Item onClick={() => downloadReport(report._id, 'pdf')}>
                                                            <i className="fas fa-file-pdf me-2"></i>Download PDF
                                                        </Dropdown.Item>
                                                        <Dropdown.Item onClick={() => downloadReport(report._id, 'excel')}>
                                                            <i className="fas fa-file-excel me-2"></i>Download Excel
                                                        </Dropdown.Item>
                                                        <Dropdown.Divider />
                                                        <Dropdown.Item 
                                                            onClick={() => deleteReport(report._id)}
                                                            className="text-danger"
                                                        >
                                                            <i className="fas fa-trash me-2"></i>Delete
                                                        </Dropdown.Item>
                                                    </Dropdown.Menu>
                                                </Dropdown>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card.Body>
                </Card>
            </Col>

            {/* Report Details */}
            <Col xl={8}>
                {selectedReport && reportData ? (
                    <div>
                        {/* Report Header */}
                        <Card className="mb-4">
                            <Card.Header>
                                <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                        <h4 className="mb-1">{getReportTypeBadge(selectedReport.reportType).text} Financial Report</h4>
                                        <p className="text-muted mb-0">
                                            {new Date(selectedReport.reportPeriod?.startDate).toLocaleDateString()} - {new Date(selectedReport.reportPeriod?.endDate).toLocaleDateString()}
                                        </p>
                                    </div>
                                    <div>
                                        <Button 
                                            variant="outline-primary" 
                                            size="sm" 
                                            className="me-2"
                                            onClick={() => downloadReport(selectedReport._id, 'pdf')}
                                        >
                                            <i className="fas fa-download me-1"></i>PDF
                                        </Button>
                                        <Button 
                                            variant="outline-success" 
                                            size="sm"
                                            onClick={() => downloadReport(selectedReport._id, 'excel')}
                                        >
                                            <i className="fas fa-download me-1"></i>Excel
                                        </Button>
                                    </div>
                                </div>
                            </Card.Header>
                        </Card>

                        {/* Summary Cards */}
                        <Row className="mb-4">
                            <Col md={3}>
                                <Card className="card-widget">
                                    <Card.Body className="text-center">
                                        <h3 className="text-primary">{formatCurrency(reportData.summary?.totalBudget || 0)}</h3>
                                        <p className="mb-0">Total Budget</p>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col md={3}>
                                <Card className="card-widget">
                                    <Card.Body className="text-center">
                                        <h3 className="text-danger">{formatCurrency(reportData.summary?.totalSpent || 0)}</h3>
                                        <p className="mb-0">Total Spent</p>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col md={3}>
                                <Card className="card-widget">
                                    <Card.Body className="text-center">
                                        <h3 className="text-success">{formatCurrency(reportData.summary?.remainingBudget || 0)}</h3>
                                        <p className="mb-0">Remaining</p>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col md={3}>
                                <Card className="card-widget">
                                    <Card.Body className="text-center">
                                        <h3 className="text-warning">{reportData.summary?.numberOfExpenses || 0}</h3>
                                        <p className="mb-0">Total Expenses</p>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>

                        {/* Charts */}
                        <Row className="mb-4">
                            <Col md={6}>
                                <Card>
                                    <Card.Header>
                                        <h5 className="card-title">Spending by Category</h5>
                                    </Card.Header>
                                    <Card.Body>
                                        {categoryPieData && <ChartPie />}
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col md={6}>
                                <Card>
                                    <Card.Header>
                                        <h5 className="card-title">Budget vs Actual</h5>
                                    </Card.Header>
                                    <Card.Body>
                                        {budgetComparisonData && <BarChart1 />}
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>

                        {monthlyLineData && (
                            <Row className="mb-4">
                                <Col xl={12}>
                                    <Card>
                                        <Card.Header>
                                            <h5 className="card-title">Spending Trend</h5>
                                        </Card.Header>
                                        <Card.Body>
                                            <LineChart1 />
                                        </Card.Body>
                                    </Card>
                                </Col>
                            </Row>
                        )}

                        {/* AI Insights */}
                        {reportData.aiInsights && (
                            <Card className="mb-4">
                                <Card.Header>
                                    <h5 className="card-title">
                                        <i className="fas fa-robot me-2"></i>AI Financial Insights
                                    </h5>
                                </Card.Header>
                                <Card.Body>
                                    <div className="mb-3">
                                        <h6>Summary</h6>
                                        <p>{reportData.aiInsights.summary}</p>
                                    </div>
                                    
                                    <Row>
                                        <Col md={6}>
                                            <h6>Key Findings</h6>
                                            <ul>
                                                {reportData.aiInsights.keyFindings?.map((finding, index) => (
                                                    <li key={index}>{finding}</li>
                                                ))}
                                            </ul>
                                        </Col>
                                        <Col md={6}>
                                            <h6>Recommendations</h6>
                                            <ul>
                                                {reportData.aiInsights.recommendations?.map((rec, index) => (
                                                    <li key={index}>{rec}</li>
                                                ))}
                                            </ul>
                                        </Col>
                                    </Row>
                                </Card.Body>
                            </Card>
                        )}

                        {/* Expense Details Table */}
                        {reportData.expenseDetails && reportData.expenseDetails.length > 0 && (
                            <Card>
                                <Card.Header>
                                    <h5 className="card-title">Expense Details</h5>
                                </Card.Header>
                                <Card.Body className="p-0">
                                    <Table responsive hover className="mb-0">
                                        <thead className="table-light">
                                            <tr>
                                                <th>Date</th>
                                                <th>Title</th>
                                                <th>Category</th>
                                                <th>Amount</th>
                                                <th>Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {reportData.expenseDetails.slice(0, 10).map((expense, index) => (
                                                <tr key={index}>
                                                    <td>{new Date(expense.date).toLocaleDateString()}</td>
                                                    <td>{expense.title}</td>
                                                    <td>
                                                        <Badge bg="secondary">{expense.category}</Badge>
                                                    </td>
                                                    <td>{formatCurrency(expense.amount)}</td>
                                                    <td>
                                                        <Badge bg={expense.status === 'APPROVED' ? 'success' : 'warning'}>
                                                            {expense.status}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </Table>
                                    {reportData.expenseDetails.length > 10 && (
                                        <div className="p-3 text-center">
                                            <small className="text-muted">
                                                Showing first 10 of {reportData.expenseDetails.length} expenses
                                            </small>
                                        </div>
                                    )}
                                </Card.Body>
                            </Card>
                        )}
                    </div>
                ) : (
                    <Card>
                        <Card.Body className="text-center py-5">
                            <i className="fas fa-chart-line fa-3x text-muted mb-3"></i>
                            <h5>Select a Report</h5>
                            <p className="text-muted">Choose a report from the list to view detailed financial analysis</p>
                        </Card.Body>
                    </Card>
                )}
            </Col>

            {/* Generate Report Modal */}
            <Modal show={showGenerateModal} onHide={() => setShowGenerateModal(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>Generate Financial Report</Modal.Title>
                </Modal.Header>
                <Form onSubmit={generateReport}>
                    <Modal.Body>
                        <Form.Group className="mb-3">
                            <Form.Label>Report Type</Form.Label>
                            <Form.Select
                                value={reportForm.reportType}
                                onChange={(e) => {
                                    const newReportType = e.target.value;
                                    const newTitle = generateDefaultTitle(newReportType, reportForm.startDate, reportForm.endDate);
                                    setReportForm({...reportForm, reportType: newReportType, title: newTitle});
                                }}
                                required
                            >
                                <option value="BUDGET_SUMMARY">Budget Summary</option>
                                <option value="EXPENSE_BREAKDOWN">Expense Breakdown</option>
                                <option value="CATEGORY_ANALYSIS">Category Analysis</option>
                                <option value="TIME_BASED_ANALYSIS">Time-Based Analysis</option>
                                <option value="BUDGET_VARIANCE">Budget Variance</option>
                                <option value="COST_FORECAST">Cost Forecast</option>
                                <option value="TEAM_EXPENSE_REPORT">Team Expense Report</option>
                                <option value="CLIENT_BILLING_REPORT">Client Billing Report</option>
                                <option value="MONTHLY_SUMMARY">Monthly Summary</option>
                                <option value="QUARTERLY_SUMMARY">Quarterly Summary</option>
                                <option value="PROJECT_CLOSURE_REPORT">Project Closure Report</option>
                            </Form.Select>
                        </Form.Group>

                        <Form.Group className="mb-3">
                            <Form.Label>Report Title</Form.Label>
                            <Form.Control
                                type="text"
                                placeholder="Enter report title"
                                value={reportForm.title}
                                onChange={(e) => setReportForm({...reportForm, title: e.target.value})}
                                required
                            />
                        </Form.Group>

                        <Form.Group className="mb-3">
                            <Form.Label>Description (Optional)</Form.Label>
                            <Form.Control
                                as="textarea"
                                rows={2}
                                placeholder="Brief description of the report"
                                value={reportForm.description}
                                onChange={(e) => setReportForm({...reportForm, description: e.target.value})}
                            />
                        </Form.Group>
                        
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Start Date</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={reportForm.startDate}
                                        onChange={(e) => {
                                            const newStartDate = e.target.value;
                                            const newTitle = generateDefaultTitle(reportForm.reportType, newStartDate, reportForm.endDate);
                                            setReportForm({...reportForm, startDate: newStartDate, title: newTitle});
                                        }}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>End Date</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={reportForm.endDate}
                                        onChange={(e) => {
                                            const newEndDate = e.target.value;
                                            const newTitle = generateDefaultTitle(reportForm.reportType, reportForm.startDate, newEndDate);
                                            setReportForm({...reportForm, endDate: newEndDate, title: newTitle});
                                        }}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>Include in Report</Form.Label>
                            <div>
                                <Form.Check
                                    type="checkbox"
                                    label="Category Breakdown"
                                    checked={reportForm.includeCategories}
                                    onChange={(e) => setReportForm({...reportForm, includeCategories: e.target.checked})}
                                />
                                <Form.Check
                                    type="checkbox"
                                    label="Expense Details"
                                    checked={reportForm.includeExpenses}
                                    onChange={(e) => setReportForm({...reportForm, includeExpenses: e.target.checked})}
                                />
                                <Form.Check
                                    type="checkbox"
                                    label="Budget Allocations"
                                    checked={reportForm.includeAllocations}
                                    onChange={(e) => setReportForm({...reportForm, includeAllocations: e.target.checked})}
                                />
                                <Form.Check
                                    type="checkbox"
                                    label="AI Insights"
                                    checked={reportForm.includeAIInsights}
                                    onChange={(e) => setReportForm({...reportForm, includeAIInsights: e.target.checked})}
                                />
                            </div>
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowGenerateModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit" disabled={generatingReport}>
                            {generatingReport ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                                    Generating...
                                </>
                            ) : (
                                'Generate Report'
                            )}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Row>
    );
};

export default FinancialReports;
