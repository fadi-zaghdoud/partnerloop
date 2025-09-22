const express = require('express');
const router = express.Router();
const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');
const expenseController = require('../controllers/expenseController');
const { protect } = require('../controllers/authController');

// Configure Cloudinary storage for receipts
const receiptStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'expense-receipts',
    allowed_formats: ['jpg', 'jpeg', 'png', 'pdf'],
    transformation: [
      {
        width: 1000,
        height: 1000,
        crop: 'limit',
        quality: 'auto'
      }
    ]
  }
});

const receiptUpload = multer({ 
  storage: receiptStorage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow images and PDFs
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only image files and PDFs are allowed for receipts'), false);
    }
  }
});

// Apply authentication middleware to all routes
router.use(protect);

// Expense Management Routes
router.post('/projects/:projectId/expenses', receiptUpload.single('receipt'), expenseController.createExpense);
router.get('/projects/:projectId/expenses', expenseController.getProjectExpenses);
router.get('/expenses/:expenseId', expenseController.getExpense);
router.put('/expenses/:expenseId', receiptUpload.single('receipt'), expenseController.updateExpense);
router.delete('/expenses/:expenseId', expenseController.deleteExpense);

// Expense Approval Routes (Admin only)
router.post('/expenses/:expenseId/approve', expenseController.approveExpense);
router.post('/expenses/:expenseId/reject', expenseController.rejectExpense);
router.get('/expenses/pending', expenseController.getPendingExpenses);

// User Expenses
router.get('/my-expenses', expenseController.getUserExpenses);

module.exports = router;
