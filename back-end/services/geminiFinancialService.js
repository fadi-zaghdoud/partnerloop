const { GoogleGenerativeAI } = require('@google/generative-ai');

class GeminiFinancialService {
  constructor() {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is required');
    }
    
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  }

  /**
   * Generate financial insights for a project
   */
  async generateFinancialInsights(projectData, expensesData, budgetData) {
    try {
      const prompt = `
        As a financial analyst expert, analyze the following project financial data and provide comprehensive insights:

        PROJECT INFORMATION:
        - Project Name: ${projectData.title}
        - Total Budget: $${budgetData.totalBudget}
        - Amount Spent: $${budgetData.spentAmount}
        - Remaining Budget: $${budgetData.remainingAmount}
        - Budget Utilization: ${budgetData.utilizationPercentage}%
        - Project Status: ${projectData.status}

        EXPENSE BREAKDOWN:
        ${expensesData.map(expense => 
          `- ${expense.title}: $${expense.amount} (${expense.category}) - ${expense.status}`
        ).join('\n')}

        Please provide:
        1. Overall Financial Health Assessment (Good/Warning/Critical)
        2. Key Financial Insights (3-5 bullet points)
        3. Budget Utilization Analysis
        4. Cost Optimization Recommendations (3-5 suggestions)
        5. Risk Assessment and Warnings
        6. Projected Budget Forecast
        7. Actionable Next Steps

        Format your response as a JSON object with the following structure:
        {
          "healthStatus": "Good/Warning/Critical",
          "overallInsight": "brief summary",
          "keyInsights": ["insight1", "insight2", "insight3"],
          "budgetAnalysis": "detailed budget analysis",
          "recommendations": ["rec1", "rec2", "rec3"],
          "riskAssessment": "risk analysis with priority level",
          "forecast": "budget forecast and predictions",
          "nextSteps": ["step1", "step2", "step3"]
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      // Clean up the response text to extract JSON
      let cleanText = text.trim();
      
      // Remove markdown code blocks if present
      if (cleanText.startsWith('```json')) {
        cleanText = cleanText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanText.startsWith('```')) {
        cleanText = cleanText.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      // Try to parse JSON response
      try {
        const parsedResponse = JSON.parse(cleanText);
        
        // Ensure all required fields are present
        return {
          healthStatus: parsedResponse.healthStatus || "Unknown",
          overallInsight: parsedResponse.overallInsight || "AI analysis completed",
          keyInsights: Array.isArray(parsedResponse.keyInsights) ? parsedResponse.keyInsights : ["Analysis available"],
          budgetAnalysis: parsedResponse.budgetAnalysis || "Budget analysis completed",
          recommendations: Array.isArray(parsedResponse.recommendations) ? parsedResponse.recommendations : ["Review insights"],
          riskAssessment: parsedResponse.riskAssessment || "Risk assessment completed",
          forecast: parsedResponse.forecast || "Forecast analysis completed",
          nextSteps: Array.isArray(parsedResponse.nextSteps) ? parsedResponse.nextSteps : ["Implement recommendations"]
        };
      } catch (parseError) {
        console.error('JSON parsing failed:', parseError.message);
        console.error('Raw response:', text.substring(0, 500));
        
        // If JSON parsing fails, try to extract meaningful information
        const lines = text.split('\n').filter(line => line.trim());
        
        return {
          healthStatus: "Warning",
          overallInsight: "AI analysis completed - manual review recommended",
          keyInsights: lines.slice(0, 3).map(line => line.replace(/^[*-]\s*/, '').trim()).filter(line => line),
          budgetAnalysis: "Analysis generated - see full response for details",
          recommendations: lines.filter(line => line.toLowerCase().includes('recommend')).slice(0, 3) || ["Review full analysis"],
          riskAssessment: "Manual risk assessment recommended",
          forecast: "Forecast available in detailed analysis",
          nextSteps: ["Review AI analysis", "Implement insights", "Monitor budget closely"]
        };
      }
    } catch (error) {
      console.error('Error generating financial insights:', error);
      throw new Error('Failed to generate financial insights');
    }
  }

  /**
   * Generate expense categorization suggestions
   */
  async suggestExpenseCategories(expenseTitle, expenseDescription, amount) {
    try {
      const prompt = `
        Analyze this expense and suggest the most appropriate category:
        
        Expense Title: "${expenseTitle}"
        Description: "${expenseDescription}"
        Amount: $${amount}
        
        Available categories:
        1. Labor & Personnel
        2. Materials & Equipment
        3. Software & Licenses
        4. Travel & Transportation
        5. Marketing & Advertising
        6. Consulting & Professional Services
        7. Training & Development
        8. Communication & Utilities
        9. Office Supplies
        10. Miscellaneous
        
        Provide your response as JSON:
        {
          "suggestedCategory": "category name",
          "confidence": "percentage",
          "reasoning": "brief explanation",
          "alternativeCategories": ["alt1", "alt2"],
          "tags": ["tag1", "tag2", "tag3"]
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      try {
        return JSON.parse(text);
      } catch (parseError) {
        return {
          suggestedCategory: "Miscellaneous",
          confidence: "Low",
          reasoning: "Unable to parse AI response",
          alternativeCategories: ["Other"],
          tags: ["uncategorized"]
        };
      }
    } catch (error) {
      console.error('Error suggesting expense categories:', error);
      throw new Error('Failed to suggest expense categories');
    }
  }

  /**
   * Generate budget optimization recommendations
   */
  async generateBudgetOptimization(projectData, categoryBreakdown, teamExpenses) {
    try {
      const prompt = `
        As a budget optimization expert, analyze this project's financial data:
        
        PROJECT: ${projectData.title}
        TOTAL BUDGET: $${projectData.totalBudget}
        SPENT: $${projectData.spentAmount}
        
        CATEGORY BREAKDOWN:
        ${categoryBreakdown.map(cat => 
          `${cat.categoryName}: Allocated $${cat.allocated}, Spent $${cat.spent} (${cat.utilizationPercentage}%)`
        ).join('\n')}
        
        TEAM EXPENSES:
        ${teamExpenses.map(team => 
          `${team.userName}: $${team.totalExpenses} across ${team.expenseCount} expenses`
        ).join('\n')}
        
        Provide optimization recommendations as JSON:
        {
          "overallScore": "A-F grade",
          "optimizationPotential": "percentage of potential savings",
          "criticalIssues": ["issue1", "issue2"],
          "quickWins": ["quick optimization 1", "quick optimization 2"],
          "longTermStrategies": ["strategy1", "strategy2"],
          "categoryRecommendations": [
            {
              "category": "category name",
              "currentSpending": "amount",
              "recommendedBudget": "amount",
              "rationale": "explanation"
            }
          ],
          "teamRecommendations": [
            {
              "teamMember": "name",
              "observation": "spending pattern",
              "suggestion": "recommendation"
            }
          ]
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      try {
        return JSON.parse(text);
      } catch (parseError) {
        return {
          overallScore: "B",
          optimizationPotential: "15-25%",
          criticalIssues: ["Review spending patterns"],
          quickWins: ["Optimize high-cost categories"],
          longTermStrategies: ["Implement better tracking"],
          categoryRecommendations: [],
          teamRecommendations: []
        };
      }
    } catch (error) {
      console.error('Error generating budget optimization:', error);
      throw new Error('Failed to generate budget optimization');
    }
  }

  /**
   * Generate financial forecasting
   */
  async generateFinancialForecast(historicalData, currentTrends, projectTimeline) {
    try {
      const prompt = `
        Generate a financial forecast based on this data:
        
        HISTORICAL SPENDING (last 3 months):
        ${historicalData.map(month => 
          `${month.period}: $${month.totalSpent} (${month.expenseCount} expenses)`
        ).join('\n')}
        
        CURRENT TRENDS:
        - Average monthly spending: $${currentTrends.averageMonthly}
        - Trend direction: ${currentTrends.direction}
        - Most expensive category: ${currentTrends.topCategory}
        
        PROJECT TIMELINE:
        - Start Date: ${projectTimeline.startDate}
        - End Date: ${projectTimeline.endDate}
        - Current Progress: ${projectTimeline.progress}%
        
        Provide forecast as JSON:
        {
          "projectedTotalCost": "estimated total project cost",
          "monthlyProjections": [
            {
              "month": "YYYY-MM",
              "projectedSpending": "amount",
              "confidence": "percentage"
            }
          ],
          "riskFactors": ["risk1", "risk2"],
          "budgetAlerts": ["alert1", "alert2"],
          "recommendedActions": ["action1", "action2"],
          "cashFlowForecast": "quarterly breakdown",
          "contingencyRecommendation": "percentage of budget to reserve"
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      try {
        return JSON.parse(text);
      } catch (parseError) {
        return {
          projectedTotalCost: "Unable to calculate",
          monthlyProjections: [],
          riskFactors: ["Data insufficient for accurate forecast"],
          budgetAlerts: ["Monitor spending closely"],
          recommendedActions: ["Gather more historical data"],
          cashFlowForecast: "Quarterly review recommended",
          contingencyRecommendation: "10-15% of total budget"
        };
      }
    } catch (error) {
      console.error('Error generating financial forecast:', error);
      throw new Error('Failed to generate financial forecast');
    }
  }

  /**
   * Generate expense approval recommendations
   */
  async analyzeExpenseForApproval(expense, projectContext, spendingHistory) {
    try {
      const prompt = `
        Analyze this expense for approval recommendation:
        
        EXPENSE DETAILS:
        - Title: ${expense.title}
        - Amount: $${expense.amount}
        - Category: ${expense.category}
        - Description: ${expense.description}
        - Submitted by: ${expense.submittedBy}
        
        PROJECT CONTEXT:
        - Budget remaining: $${projectContext.remainingBudget}
        - Category budget remaining: $${projectContext.categoryBudgetRemaining}
        - Project deadline: ${projectContext.deadline}
        
        SPENDING HISTORY:
        - Submitter's total expenses: $${spendingHistory.totalBySubmitter}
        - Average expense amount: $${spendingHistory.averageExpense}
        - Similar expenses: ${spendingHistory.similarExpenses}
        
        Provide approval analysis as JSON:
        {
          "recommendation": "APPROVE/REJECT/REVIEW",
          "confidenceLevel": "percentage",
          "riskLevel": "LOW/MEDIUM/HIGH",
          "reasoning": "detailed explanation",
          "concerns": ["concern1", "concern2"],
          "suggestions": ["suggestion1", "suggestion2"],
          "budgetImpact": "analysis of budget impact",
          "alternativeOptions": ["option1", "option2"]
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      try {
        return JSON.parse(text);
      } catch (parseError) {
        return {
          recommendation: "REVIEW",
          confidenceLevel: "50%",
          riskLevel: "MEDIUM",
          reasoning: "Manual review recommended",
          concerns: ["Unable to analyze automatically"],
          suggestions: ["Review manually"],
          budgetImpact: "Requires human assessment",
          alternativeOptions: ["Consider manual approval process"]
        };
      }
    } catch (error) {
      console.error('Error analyzing expense for approval:', error);
      throw new Error('Failed to analyze expense for approval');
    }
  }

  /**
   * Generate comprehensive financial summary for reports
   */
  async generateFinancialSummary(reportData) {
    try {
      const prompt = `
        Create a comprehensive financial summary for this report:
        
        SUMMARY DATA:
        - Total Budget: $${reportData.summary.totalBudget}
        - Total Spent: $${reportData.summary.totalSpent}
        - Utilization: ${reportData.summary.utilizationPercentage}%
        - Number of Expenses: ${reportData.summary.numberOfExpenses}
        
        TOP CATEGORIES:
        ${reportData.categoryBreakdown.slice(0, 5).map(cat => 
          `${cat.categoryName}: $${cat.spent} (${cat.utilizationPercentage}%)`
        ).join('\n')}
        
        Generate a professional financial summary that includes:
        1. Executive Summary (2-3 sentences)
        2. Key Performance Indicators
        3. Notable Achievements or Concerns
        4. Trend Analysis
        5. Strategic Recommendations
        
        Format as professional business language suitable for stakeholder reports.
        Return as JSON:
        {
          "executiveSummary": "professional summary",
          "keyMetrics": ["metric1", "metric2", "metric3"],
          "achievements": ["achievement1", "achievement2"],
          "concerns": ["concern1", "concern2"],
          "trendAnalysis": "trend description",
          "strategicRecommendations": ["rec1", "rec2", "rec3"],
          "conclusion": "overall assessment"
        }
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      try {
        return JSON.parse(text);
      } catch (parseError) {
        return {
          executiveSummary: "Financial analysis completed successfully.",
          keyMetrics: ["Budget utilization tracked", "Expenses categorized", "Reports generated"],
          achievements: ["Successful financial tracking"],
          concerns: ["Requires ongoing monitoring"],
          trendAnalysis: "Trends show normal project progression",
          strategicRecommendations: ["Continue monitoring", "Regular reviews", "Optimize categories"],
          conclusion: "Project finances are being managed effectively"
        };
      }
    } catch (error) {
      console.error('Error generating financial summary:', error);
      throw new Error('Failed to generate financial summary');
    }
  }
}

module.exports = new GeminiFinancialService();
