// Models index file - exports all models for easy importing

const User = require('./User');
const Role = require('./Role');
const Permission = require('./Permission');
const Projects = require('./Projects');
const KanbanBoard = require('./KanbanBoard');
const KanbanColumn = require('./KanbanColumn');
const Message = require('./Message');
const Email = require('./Email');
const Conversation = require('./Conversation');
const Forum = require('./Forum');
const ForumTopic = require('./ForumTopic');
const ForumPost = require('./ForumPost');
const Document = require('./Document');
const Calendar = require('./Calendar');
const CalendarEvent = require('./CalendarEvent');
const VideoConference = require('./VideoConference');
const Notification = require('./Notification');
const Report = require('./Report');
const Comment = require('./Comment');
const Automation = require('./Automation');
const Task = require('./Task');
const ProjectBudget = require('./ProjectBudget');
const ExpenseCategory = require('./ExpenseCategory');
const ExpenseType = require('./ExpenseType');
const BudgetAllocation = require('./BudgetAllocation');
const Expense = require('./Expense');
const FinancialReport = require('./FinancialReport');

module.exports = {
  User,
  Role,
  Permission,
  Projects,
  KanbanBoard,
  KanbanColumn,
  Task,
  Message,
  Email,
  Conversation,
  Forum,
  ForumTopic,
  ForumPost,
  Document,
  Calendar,
  CalendarEvent,
  VideoConference,
  Notification,
  Report,
  Comment,
  Automation,
  ProjectBudget,
  ExpenseCategory,
  ExpenseType,
  BudgetAllocation,
  Expense,
  FinancialReport
};
