const FinancialReport = require('../models/FinancialReport');
const ProjectBudget = require('../models/ProjectBudget');
const BudgetAllocation = require('../models/BudgetAllocation');
const Expense = require('../models/Expense');
const Project = require('../models/Projects');
const geminiFinancialService = require('../services/geminiFinancialService');

// Helper function to format insights for display
const formatInsightsForDisplay = (report) => {
  // Check for AI generated insights first
  if (report.aiGeneratedInsights) {
    const ai = report.aiGeneratedInsights;
    
    // Return insights in EXACTLY the same format as the dashboard
    let insightsText = '';
    
    // Overall Assessment (EXACTLY like dashboard with healthStatus)
    if (ai.overallInsight) {
      const healthPrefix = ai.healthStatus ? `${ai.healthStatus}: ` : '';
      insightsText += `Overall Assessment\n${healthPrefix}${ai.overallInsight}\n`;
    }
    
    // Key Insights (EXACTLY like dashboard)
    if (ai.keyInsights && ai.keyInsights.length > 0) {
      insightsText += `Key Insights\n${ai.keyInsights.join('\n')}\n`;
    }
    
    // Recommendations (EXACTLY like dashboard) 
    if (ai.recommendations && ai.recommendations.length > 0) {
      insightsText += `Recommendations\n${ai.recommendations.join('\n')}\n`;
    }
    
    // Risk Assessment (EXACTLY like dashboard)
    if (ai.riskAssessment) {
      insightsText += `Risk Assessment\n${ai.riskAssessment}\n`;
    }
    
    // Budget Forecast (EXACTLY like dashboard)
    if (ai.forecast) {
      insightsText += `Budget Forecast\n${ai.forecast}`;
    }
    
    return insightsText.trim() || 'AI analysis in progress...';
  }
  
  // Fall back to regular insights
  if (report.insights && report.insights.length > 0) {
    return report.insights.map(i => i.message).join('. ');
  }
  
  return 'No insights available - report may still be generating';
};

// Generate financial report
exports.generateFinancialReport = async (req, res) => {
  try {
    console.log('=== GENERATE FINANCIAL REPORT START ===');
    console.log('Request body:', req.body);
    console.log('User:', req.user);

    const {
      projectId,
      reportType,
      title,
      description,
      startDate,
      endDate
    } = req.body;

    // Validate required fields
    if (!projectId || !reportType || !title || !startDate || !endDate) {
      return res.status(400).json({ 
        error: 'Missing required fields: projectId, reportType, title, startDate, endDate' 
      });
    }

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Validate date range
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (start >= end) {
      return res.status(400).json({ error: 'Start date must be before end date' });
    }

    // Create financial report
    const report = new FinancialReport({
      project: projectId,
      reportType,
      title: title.trim(),
      description: description ? description.trim() : '',
      reportPeriod: {
        startDate: start,
        endDate: end
      },
      generatedBy: req.user._id
    });

    const savedReport = await report.save();

    // Generate report data and use existing AI insights from dashboard
    try {
      console.log('🔄 Generating report data...');
      await savedReport.generateReportData();
      
      // Get existing AI insights from dashboard instead of generating new ones
      console.log('🤖 Getting existing AI insights from dashboard...');
      const reportWithData = await FinancialReport.findById(savedReport._id)
        .populate('project', 'title status');

      if (reportWithData.data && reportWithData.data.summary) {
        try {
          // Import the dashboard controller to get existing insights
          const { getProjectFinancialDashboard } = require('./budgetController');
          
          // Create a mock request object for dashboard function
          const mockReq = {
            params: { projectId: projectId },
            user: req.user
          };
          
          // Create a mock response object to capture dashboard data
          let dashboardData = null;
          const mockRes = {
            json: (data) => {
              dashboardData = data;
              return mockRes;
            },
            status: (code) => mockRes
          };
          
          // Get dashboard data which includes AI insights
          await getProjectFinancialDashboard(mockReq, mockRes);
          
          if (dashboardData && dashboardData.aiInsights) {
            console.log('✅ Using existing AI insights from dashboard');
            console.log('� Dashboard AI insights preview:', {
              healthStatus: dashboardData.aiInsights.healthStatus,
              hasOverallInsight: !!dashboardData.aiInsights.overallInsight,
              keyInsightsCount: dashboardData.aiInsights.keyInsights?.length || 0,
              recommendationsCount: dashboardData.aiInsights.recommendations?.length || 0
            });
            reportWithData.aiGeneratedInsights = dashboardData.aiInsights;
            await reportWithData.save();
            console.log('💾 AI insights saved to database from dashboard');
          } else {
            console.log('⚠️ No AI insights found in dashboard, generating new ones...');
            const aiInsights = await geminiFinancialService.generateFinancialSummary(reportWithData.data);
            console.log('✅ AI insights generated successfully');
            reportWithData.aiGeneratedInsights = aiInsights;
            await reportWithData.save();
            console.log('💾 AI insights saved to database');
          }
        } catch (dashboardError) {
          console.error('❌ Error getting dashboard insights, falling back to generation:', dashboardError);
          const aiInsights = await geminiFinancialService.generateFinancialSummary(reportWithData.data);
          console.log('✅ AI insights generated successfully (fallback)');
          reportWithData.aiGeneratedInsights = aiInsights;
          await reportWithData.save();
          console.log('💾 AI insights saved to database (fallback)');
        }
      } else {
        console.log('⚠️ No report data found for AI insights');
      }
    } catch (reportError) {
      console.error('❌ Error generating report data or AI insights:', reportError);
      // Set failed status
      await FinancialReport.findByIdAndUpdate(savedReport._id, { status: 'FAILED' });
      throw reportError;
    }

    // Return the fully generated report with AI insights
    const populatedReport = await FinancialReport.findById(savedReport._id)
      .populate('project', 'title status')
      .populate('generatedBy', 'firstName lastName');

    console.log('✅ Financial report created successfully with AI insights:', savedReport._id);
    res.status(201).json(populatedReport);

  } catch (error) {
    console.error('=== GENERATE FINANCIAL REPORT ERROR ===');
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get project reports
exports.getProjectReports = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { reportType, status, page = 1, limit = 10 } = req.query;

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Build query
    let query = { project: projectId, isActive: true };
    if (reportType) query.reportType = reportType;
    if (status) query.status = status;

    const skip = (page - 1) * limit;

    const reports = await FinancialReport.find(query)
      .populate('generatedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await FinancialReport.countDocuments(query);

    res.status(200).json({
      reports,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });

  } catch (error) {
    console.error('Error getting project reports:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get single report
exports.getReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    const report = await FinancialReport.findById(reportId)
      .populate('project', 'title status startDate endDate')
      .populate('generatedBy', 'firstName lastName avatar');

    if (!report) {
      return res.status(404).json({ error: 'Financial report not found' });
    }

    // Check permissions - for now, allow access to all users in the project
    // In a more restrictive setup, you might want to check user roles

    res.status(200).json(report);

  } catch (error) {
    console.error('Error getting report:', error);
    res.status(500).json({ error: error.message });
  }
};

// Generate quick dashboard report
exports.generateDashboardReport = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get project budget
    const projectBudget = await ProjectBudget.findOne({ project: projectId });
    if (!projectBudget) {
      return res.status(404).json({ error: 'Project budget not found' });
    }

    // Get budget allocations
    const allocations = await BudgetAllocation.find({ project: projectId, isActive: true })
      .populate('category', 'name color icon');

    // Get recent expenses (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentExpenses = await Expense.find({
      project: projectId,
      expenseDate: { $gte: thirtyDaysAgo },
      status: 'APPROVED',
      isActive: true
    })
      .populate('category', 'name color')
      .populate('submittedBy', 'firstName lastName')
      .sort({ expenseDate: -1 })
      .limit(10);

    // Calculate monthly spending trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTrend = await Expense.aggregate([
      {
        $match: {
          project: projectBudget.project,
          expenseDate: { $gte: sixMonthsAgo },
          status: 'APPROVED',
          isActive: true
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$expenseDate' },
            month: { $month: '$expenseDate' }
          },
          totalAmount: { $sum: '$amount' },
          expenseCount: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Calculate category spending
    const categorySpending = await Expense.aggregate([
      {
        $match: {
          project: projectBudget.project,
          status: 'APPROVED',
          isActive: true
        }
      },
      {
        $group: {
          _id: '$category',
          totalAmount: { $sum: '$amount' },
          expenseCount: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'expensecategories',
          localField: '_id',
          foreignField: '_id',
          as: 'category'
        }
      },
      {
        $unwind: '$category'
      },
      {
        $project: {
          _id: 1,
          totalAmount: 1,
          expenseCount: 1,
          categoryName: '$category.name',
          categoryColor: '$category.color'
        }
      },
      {
        $sort: { totalAmount: -1 }
      }
    ]);

    // Generate AI insights for dashboard
    let aiInsights = null;
    try {
      const expensesData = recentExpenses.map(exp => ({
        title: exp.title,
        amount: exp.amount,
        category: exp.category.name,
        status: exp.status
      }));

      const budgetData = {
        totalBudget: projectBudget.totalBudget,
        spentAmount: projectBudget.spentAmount,
        remainingAmount: projectBudget.remainingAmount,
        utilizationPercentage: projectBudget.utilizationPercentage
      };

      aiInsights = await geminiFinancialService.generateFinancialInsights(
        project,
        expensesData,
        budgetData
      );
    } catch (aiError) {
      console.error('AI insights generation failed:', aiError);
    }

    // Prepare dashboard data
    const dashboardData = {
      project: {
        id: project._id,
        title: project.title,
        status: project.status
      },
      budget: {
        total: projectBudget.totalBudget,
        spent: projectBudget.spentAmount,
        remaining: projectBudget.remainingAmount,
        utilizationPercentage: projectBudget.utilizationPercentage,
        status: projectBudget.budgetStatus
      },
      allocations: allocations.map(allocation => ({
        category: allocation.category.name,
        color: allocation.category.color,
        allocated: allocation.allocatedAmount,
        spent: allocation.spentAmount,
        utilization: allocation.utilizationPercentage,
        status: allocation.status
      })),
      recentExpenses: recentExpenses.map(expense => ({
        id: expense._id,
        title: expense.title,
        amount: expense.amount,
        category: expense.category.name,
        categoryColor: expense.category.color,
        submittedBy: `${expense.submittedBy.firstName} ${expense.submittedBy.lastName}`,
        date: expense.expenseDate
      })),
      monthlyTrend: monthlyTrend.map(trend => ({
        period: `${trend._id.year}-${String(trend._id.month).padStart(2, '0')}`,
        amount: trend.totalAmount,
        count: trend.expenseCount
      })),
      categorySpending: categorySpending.map(cat => ({
        category: cat.categoryName,
        color: cat.categoryColor,
        amount: cat.totalAmount,
        count: cat.expenseCount
      })),
      aiInsights,
      generatedAt: new Date()
    };

    res.status(200).json(dashboardData);

  } catch (error) {
    console.error('Error generating dashboard report:', error);
    res.status(500).json({ error: error.message });
  }
};

// Generate financial forecast
exports.generateFinancialForecast = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Validate project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get historical spending data (last 3 months)
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const historicalData = await Expense.aggregate([
      {
        $match: {
          project: project._id,
          expenseDate: { $gte: threeMonthsAgo },
          status: 'APPROVED',
          isActive: true
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$expenseDate' },
            month: { $month: '$expenseDate' }
          },
          totalSpent: { $sum: '$amount' },
          expenseCount: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Calculate current trends
    const totalSpent = historicalData.reduce((sum, month) => sum + month.totalSpent, 0);
    const averageMonthly = totalSpent / Math.max(historicalData.length, 1);

    // Get top spending category
    const topCategory = await Expense.aggregate([
      {
        $match: {
          project: project._id,
          status: 'APPROVED',
          isActive: true
        }
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' }
        }
      },
      {
        $lookup: {
          from: 'expensecategories',
          localField: '_id',
          foreignField: '_id',
          as: 'category'
        }
      },
      {
        $unwind: '$category'
      },
      {
        $sort: { total: -1 }
      },
      {
        $limit: 1
      }
    ]);

    const currentTrends = {
      averageMonthly,
      direction: historicalData.length >= 2 
        ? (historicalData[historicalData.length - 1].totalSpent > historicalData[historicalData.length - 2].totalSpent ? 'INCREASING' : 'DECREASING')
        : 'STABLE',
      topCategory: topCategory[0] ? topCategory[0].category.name : 'Unknown'
    };

    const projectTimeline = {
      startDate: project.startDate,
      endDate: project.endDate,
      progress: project.progress || 0
    };

    // Generate AI forecast
    const forecast = await geminiFinancialService.generateFinancialForecast(
      historicalData.map(month => ({
        period: `${month._id.year}-${String(month._id.month).padStart(2, '0')}`,
        totalSpent: month.totalSpent,
        expenseCount: month.expenseCount
      })),
      currentTrends,
      projectTimeline
    );

    res.status(200).json({
      projectId,
      historicalData: historicalData.map(month => ({
        period: `${month._id.year}-${String(month._id.month).padStart(2, '0')}`,
        totalSpent: month.totalSpent,
        expenseCount: month.expenseCount
      })),
      currentTrends,
      forecast,
      generatedAt: new Date()
    });

  } catch (error) {
    console.error('Error generating financial forecast:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete report
exports.deleteReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    const report = await FinancialReport.findById(reportId);
    if (!report) {
      return res.status(404).json({ error: 'Financial report not found' });
    }

    // Check permissions - only admin or report creator can delete
    if (req.user.userType !== 'ADMIN' && !report.generatedBy.equals(req.user._id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Soft delete
    report.isActive = false;
    await report.save();

    res.status(200).json({ message: 'Financial report deleted successfully' });

  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get all reports (admin only)
exports.getAllReports = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.userType !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied. Admin access required.' });
    }

    const { reportType, status, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let query = { isActive: true };
    if (reportType) query.reportType = reportType;
    if (status) query.status = status;

    const reports = await FinancialReport.find(query)
      .populate('project', 'title status client')
      .populate('generatedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await FinancialReport.countDocuments(query);

    res.status(200).json({
      reports,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });

  } catch (error) {
    console.error('Error getting all reports:', error);
    res.status(500).json({ error: error.message });
  }
};

// Download financial report as PDF or Excel
exports.downloadReport = async (req, res) => {
  try {
    const { reportId } = req.params;
    const { format = 'pdf' } = req.query; // pdf or excel

    // Find the report
    const report = await FinancialReport.findOne({ 
      _id: reportId, 
      isActive: true 
    }).populate('project', 'title');

    if (!report) {
      return res.status(404).json({ error: 'Financial report not found' });
    }

    // Check permissions
    if (req.user.userType !== 'ADMIN' && !report.generatedBy.equals(req.user._id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (format === 'excel') {
      // Return Excel data for frontend to handle
      res.status(200).json({
        format: 'excel',
        data: {
          title: report.title,
          projectName: report.project.title,
          dateRange: {
            startDate: report.reportPeriod?.startDate,
            endDate: report.reportPeriod?.endDate
          },
          summary: report.data?.summary,
          details: {
            expenses: report.data?.topExpenses || [],
            categoryBreakdown: report.data?.categoryBreakdown || [],
            timeBasedData: report.data?.timeBasedData || []
          },
          insights: formatInsightsForDisplay(report),
          generatedAt: report.createdAt
        }
      });
    } else {
      // Return PDF data for frontend to handle
      res.status(200).json({
        format: 'pdf',
        data: {
          title: report.title,
          projectName: report.project.title,
          dateRange: {
            startDate: report.reportPeriod?.startDate,
            endDate: report.reportPeriod?.endDate
          },
          summary: report.data?.summary,
          details: {
            expenses: report.data?.topExpenses || [],
            categoryBreakdown: report.data?.categoryBreakdown || [],
            timeBasedData: report.data?.timeBasedData || []
          },
          insights: formatInsightsForDisplay(report),
          generatedAt: report.createdAt
        }
      });
    }

  } catch (error) {
    console.error('Error downloading report:', error);
    res.status(500).json({ error: error.message });
  }
};
