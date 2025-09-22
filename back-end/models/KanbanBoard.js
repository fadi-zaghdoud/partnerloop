const mongoose = require('mongoose');

const kanbanBoardSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Kanban board name is required'],
    trim: true,
    maxlength: [100, 'Board name cannot exceed 100 characters']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Kanban board must belong to a project']
  },
  columns: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'KanbanColumn'
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Board creator is required']
  }
}, {
  timestamps: true
});

// Instance method to add column
kanbanBoardSchema.methods.addColumn = function(columnId) {
  if (!this.columns.includes(columnId)) {
    this.columns.push(columnId);
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove column
kanbanBoardSchema.methods.removeColumn = function(columnId) {
  this.columns = this.columns.filter(id => !id.equals(columnId));
  return this.save();
};

// Instance method to reorder columns
kanbanBoardSchema.methods.reorderColumns = function(newOrder) {
  this.columns = newOrder;
  return this.save();
};

module.exports = mongoose.model('KanbanBoard', kanbanBoardSchema);
