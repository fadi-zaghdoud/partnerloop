const KanbanConfig = require('../models/KanbanConfig');

// Default column configuration
const DEFAULT_COLUMNS = [
  { id: 'TODO', title: 'To-Do List', color: '#6c757d', order: 1, isActive: true },
  { id: 'IN_PROGRESS', title: 'In Progress', color: '#007bff', order: 2, isActive: true },
  { id: 'REVIEW', title: 'Review', color: '#ffc107', order: 3, isActive: true },
  { id: 'DONE', title: 'Done', color: '#28a745', order: 4, isActive: true }
];

// Get Kanban configuration for a project or global
exports.getKanbanConfig = async (req, res) => {
  try {
    const { projectId } = req.params;
    let config;

    if (projectId && projectId !== 'global') {
      // Try to get project-specific config first
      config = await KanbanConfig.findOne({ project: projectId });
      
      if (!config) {
        // Fall back to global config
        config = await KanbanConfig.findOne({ isGlobal: true });
      }
    } else {
      // Get global config
      config = await KanbanConfig.findOne({ isGlobal: true });
    }

    // If no config exists, return default
    if (!config) {
      return res.status(200).json({
        status: 'success',
        data: {
          config: {
            columns: DEFAULT_COLUMNS,
            isDefault: true
          }
        }
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        config: {
          _id: config._id,
          columns: config.columns.sort((a, b) => a.order - b.order),
          isGlobal: config.isGlobal,
          project: config.project,
          isDefault: false
        }
      }
    });
  } catch (error) {
    console.error('Error getting Kanban config:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve Kanban configuration'
    });
  }
};

// Create or update Kanban configuration
exports.saveKanbanConfig = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { columns, isGlobal } = req.body;
    const userId = req.user.id;

    // Validate user permissions
    if (isGlobal && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Only administrators can modify global Kanban configuration'
      });
    }

    // Validate columns
    if (!columns || !Array.isArray(columns) || columns.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'At least one column is required'
      });
    }

    // Validate column structure
    for (let i = 0; i < columns.length; i++) {
      const column = columns[i];
      if (!column.id || !column.title || !column.color) {
        return res.status(400).json({
          status: 'error',
          message: `Column ${i + 1} is missing required fields (id, title, color)`
        });
      }
    }

    // Ensure order is set
    columns.forEach((column, index) => {
      if (!column.order) {
        column.order = index + 1;
      }
      if (column.isActive === undefined) {
        column.isActive = true;
      }
    });

    let config;
    const filter = isGlobal ? { isGlobal: true } : { project: projectId };

    config = await KanbanConfig.findOneAndUpdate(
      filter,
      {
        columns,
        isGlobal: !!isGlobal,
        project: isGlobal ? undefined : projectId,
        updatedBy: userId,
        ...(isGlobal ? {} : { project: projectId })
      },
      { 
        new: true, 
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    // Set createdBy if this was an insert
    if (!config.createdBy) {
      config.createdBy = userId;
      await config.save();
    }

    res.status(200).json({
      status: 'success',
      data: {
        config: {
          _id: config._id,
          columns: config.columns.sort((a, b) => a.order - b.order),
          isGlobal: config.isGlobal,
          project: config.project
        }
      }
    });
  } catch (error) {
    console.error('Error saving Kanban config:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to save Kanban configuration'
    });
  }
};

// Delete Kanban configuration (reset to default)
exports.deleteKanbanConfig = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { isGlobal } = req.query;

    // Validate user permissions
    if (isGlobal === 'true' && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Only administrators can delete global Kanban configuration'
      });
    }

    const filter = isGlobal === 'true' ? { isGlobal: true } : { project: projectId };
    await KanbanConfig.findOneAndDelete(filter);

    res.status(200).json({
      status: 'success',
      message: 'Kanban configuration reset to default'
    });
  } catch (error) {
    console.error('Error deleting Kanban config:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete Kanban configuration'
    });
  }
};

// Get available column templates
exports.getColumnTemplates = async (req, res) => {
  try {
    const templates = [
      {
        name: 'Default Software Development',
        columns: DEFAULT_COLUMNS
      },
      {
        name: 'Design Workflow',
        columns: [
          { id: 'BRIEFING', title: 'Briefing', color: '#6c757d', order: 1, isActive: true },
          { id: 'CONCEPT', title: 'Concept', color: '#007bff', order: 2, isActive: true },
          { id: 'DESIGN', title: 'Design', color: '#fd7e14', order: 3, isActive: true },
          { id: 'REVIEW', title: 'Client Review', color: '#ffc107', order: 4, isActive: true },
          { id: 'APPROVED', title: 'Approved', color: '#28a745', order: 5, isActive: true }
        ]
      },
      {
        name: 'Marketing Campaign',
        columns: [
          { id: 'IDEAS', title: 'Ideas', color: '#6c757d', order: 1, isActive: true },
          { id: 'PLANNING', title: 'Planning', color: '#007bff', order: 2, isActive: true },
          { id: 'CREATION', title: 'Creation', color: '#fd7e14', order: 3, isActive: true },
          { id: 'APPROVAL', title: 'Approval', color: '#ffc107', order: 4, isActive: true },
          { id: 'LIVE', title: 'Live', color: '#28a745', order: 5, isActive: true },
          { id: 'ANALYSIS', title: 'Analysis', color: '#6f42c1', order: 6, isActive: true }
        ]
      },
      {
        name: 'Simple Three-Column',
        columns: [
          { id: 'TODO', title: 'To Do', color: '#6c757d', order: 1, isActive: true },
          { id: 'DOING', title: 'Doing', color: '#007bff', order: 2, isActive: true },
          { id: 'DONE', title: 'Done', color: '#28a745', order: 3, isActive: true }
        ]
      }
    ];

    res.status(200).json({
      status: 'success',
      data: {
        templates
      }
    });
  } catch (error) {
    console.error('Error getting column templates:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve column templates'
    });
  }
};

module.exports = exports;
