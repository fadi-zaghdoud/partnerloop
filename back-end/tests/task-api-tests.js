/**
 * Basic API tests for Task endpoints
 * Run with: node tests/task-api-tests.js
 */

require('dotenv').config();
const axios = require('axios');

// Test configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api/v1';
const TEST_TOKEN = process.env.TEST_TOKEN || ''; // You'll need to provide a valid JWT token
const TEST_PROJECT_ID = process.env.TEST_PROJECT_ID || ''; // You'll need to provide a valid project ID

// Test data
const testTask = {
  title: 'Test Task for Gantt',
  description: 'This is a test task created by the API test suite',
  startAt: new Date().toISOString(),
  dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  priority: 'HIGH',
  estimatedHours: 20,
  tags: ['test', 'api', 'gantt'],
  project: TEST_PROJECT_ID
};

// HTTP client with auth
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Authorization': `Bearer ${TEST_TOKEN}`,
    'Content-Type': 'application/json'
  }
});

// Test results tracking
let testsRun = 0;
let testsPassedlocal = 0;
let testTaskId = null;

console.log('🚀 Starting Task API Tests...\n');
console.log(`📍 API Base URL: ${API_BASE_URL}`);
console.log(`🔑 Token provided: ${TEST_TOKEN ? 'Yes' : 'No'}`);
console.log(`📊 Test Project ID: ${TEST_PROJECT_ID || 'Not provided'}\n`);

// Helper functions
function logTest(testName, status, details = '') {
  testsRun++;
  if (status === 'PASS') {
    testsPassedlocal++;
    console.log(`✅ ${testName}`);
  } else {
    console.log(`❌ ${testName}`);
  }
  if (details) {
    console.log(`   ${details}`);
  }
}

function logSeparator() {
  console.log('\n' + '='.repeat(50) + '\n');
}

// Test 1: Create Task
async function testCreateTask() {
  console.log('🧪 Test 1: Create Task');
  
  if (!TEST_PROJECT_ID) {
    logTest('CREATE Task', 'SKIP', 'No project ID provided');
    return;
  }
  
  try {
    const response = await apiClient.post('/tasks', testTask);
    
    if (response.status === 201 && response.data.status === 'success') {
      testTaskId = response.data.data.task._id;
      logTest('CREATE Task', 'PASS', `Task created with ID: ${testTaskId}`);
      
      // Verify task properties
      const task = response.data.data.task;
      if (task.title === testTask.title && task.project === testTask.project) {
        logTest('CREATE Task - Data Validation', 'PASS', 'Task data matches input');
      } else {
        logTest('CREATE Task - Data Validation', 'FAIL', 'Task data doesn\'t match input');
      }
    } else {
      logTest('CREATE Task', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('CREATE Task', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 2: Get Tasks
async function testGetTasks() {
  console.log('🧪 Test 2: Get Tasks');
  
  if (!TEST_PROJECT_ID) {
    logTest('GET Tasks', 'SKIP', 'No project ID provided');
    return;
  }
  
  try {
    const response = await apiClient.get(`/tasks?projectId=${TEST_PROJECT_ID}`);
    
    if (response.status === 200 && response.data.status === 'success') {
      const tasks = response.data.data.tasks;
      logTest('GET Tasks', 'PASS', `Retrieved ${tasks.length} tasks`);
      
      // Check if our test task is in the list
      if (testTaskId) {
        const foundTask = tasks.find(task => task._id === testTaskId);
        if (foundTask) {
          logTest('GET Tasks - Test Task Found', 'PASS', 'Created task found in list');
        } else {
          logTest('GET Tasks - Test Task Found', 'FAIL', 'Created task not found in list');
        }
      }
    } else {
      logTest('GET Tasks', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('GET Tasks', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 3: Get Single Task
async function testGetSingleTask() {
  console.log('🧪 Test 3: Get Single Task');
  
  if (!testTaskId) {
    logTest('GET Single Task', 'SKIP', 'No test task ID available');
    return;
  }
  
  try {
    const response = await apiClient.get(`/tasks/${testTaskId}`);
    
    if (response.status === 200 && response.data.status === 'success') {
      const task = response.data.data.task;
      logTest('GET Single Task', 'PASS', `Retrieved task: ${task.title}`);
      
      // Verify task structure
      const requiredFields = ['_id', 'title', 'startAt', 'dueAt', 'progress', 'project'];
      const missingFields = requiredFields.filter(field => !(field in task));
      
      if (missingFields.length === 0) {
        logTest('GET Single Task - Structure', 'PASS', 'All required fields present');
      } else {
        logTest('GET Single Task - Structure', 'FAIL', `Missing fields: ${missingFields.join(', ')}`);
      }
    } else {
      logTest('GET Single Task', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('GET Single Task', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 4: Update Task
async function testUpdateTask() {
  console.log('🧪 Test 4: Update Task (Progress & Dates)');
  
  if (!testTaskId) {
    logTest('UPDATE Task', 'SKIP', 'No test task ID available');
    return;
  }
  
  try {
    const updateData = {
      progress: 50,
      priority: 'MEDIUM',
      description: 'Updated by API test suite'
    };
    
    const response = await apiClient.patch(`/tasks/${testTaskId}`, updateData);
    
    if (response.status === 200 && response.data.status === 'success') {
      const updatedTask = response.data.data.task;
      logTest('UPDATE Task', 'PASS', `Task updated: ${updatedTask.progress}% progress`);
      
      // Verify updates
      if (updatedTask.progress === 50 && updatedTask.priority === 'MEDIUM') {
        logTest('UPDATE Task - Data Validation', 'PASS', 'Updates applied correctly');
      } else {
        logTest('UPDATE Task - Data Validation', 'FAIL', 'Updates not applied correctly');
      }
    } else {
      logTest('UPDATE Task', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('UPDATE Task', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 5: Update Task Dates (Gantt drag & drop simulation)
async function testUpdateTaskDates() {
  console.log('🧪 Test 5: Update Task Dates (Gantt Drag & Drop)');
  
  if (!testTaskId) {
    logTest('UPDATE Task Dates', 'SKIP', 'No test task ID available');
    return;
  }
  
  try {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const nextWeek = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);
    
    const updateData = {
      startAt: tomorrow.toISOString(),
      dueAt: nextWeek.toISOString()
    };
    
    const response = await apiClient.patch(`/tasks/${testTaskId}`, updateData);
    
    if (response.status === 200 && response.data.status === 'success') {
      const updatedTask = response.data.data.task;
      logTest('UPDATE Task Dates', 'PASS', 'Task dates updated successfully');
      
      // Verify date updates
      const newStartAt = new Date(updatedTask.startAt);
      const newDueAt = new Date(updatedTask.dueAt);
      
      if (Math.abs(newStartAt - tomorrow) < 1000 && Math.abs(newDueAt - nextWeek) < 1000) {
        logTest('UPDATE Task Dates - Validation', 'PASS', 'Dates updated correctly');
      } else {
        logTest('UPDATE Task Dates - Validation', 'FAIL', 'Dates not updated correctly');
      }
    } else {
      logTest('UPDATE Task Dates', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('UPDATE Task Dates', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 6: Get Task Statistics
async function testGetTaskStats() {
  console.log('🧪 Test 6: Get Task Statistics');
  
  if (!TEST_PROJECT_ID) {
    logTest('GET Task Stats', 'SKIP', 'No project ID provided');
    return;
  }
  
  try {
    const response = await apiClient.get(`/tasks/stats/${TEST_PROJECT_ID}`);
    
    if (response.status === 200 && response.data.status === 'success') {
      const stats = response.data.data.stats;
      logTest('GET Task Stats', 'PASS', `Stats retrieved: ${stats.totalTasks} total tasks`);
      
      // Verify stats structure
      const requiredStats = ['totalTasks', 'completedTasks', 'inProgressTasks', 'avgProgress'];
      const missingStats = requiredStats.filter(stat => !(stat in stats));
      
      if (missingStats.length === 0) {
        logTest('GET Task Stats - Structure', 'PASS', 'All required stats present');
      } else {
        logTest('GET Task Stats - Structure', 'FAIL', `Missing stats: ${missingStats.join(', ')}`);
      }
    } else {
      logTest('GET Task Stats', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('GET Task Stats', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 7: Delete Task (Cleanup)
async function testDeleteTask() {
  console.log('🧪 Test 7: Delete Task (Cleanup)');
  
  if (!testTaskId) {
    logTest('DELETE Task', 'SKIP', 'No test task ID available');
    return;
  }
  
  try {
    const response = await apiClient.delete(`/tasks/${testTaskId}`);
    
    if (response.status === 204) {
      logTest('DELETE Task', 'PASS', 'Task deleted successfully');
      
      // Verify deletion
      try {
        await apiClient.get(`/tasks/${testTaskId}`);
        logTest('DELETE Task - Verification', 'FAIL', 'Task still exists after deletion');
      } catch (verifyError) {
        if (verifyError.response?.status === 404) {
          logTest('DELETE Task - Verification', 'PASS', 'Task properly deleted');
        } else {
          logTest('DELETE Task - Verification', 'FAIL', 'Unexpected error during verification');
        }
      }
    } else {
      logTest('DELETE Task', 'FAIL', `Unexpected response: ${response.status}`);
    }
  } catch (error) {
    logTest('DELETE Task', 'FAIL', `Error: ${error.response?.data?.message || error.message}`);
  }
}

// Test 8: Error Handling
async function testErrorHandling() {
  console.log('🧪 Test 8: Error Handling');
  
  try {
    // Test invalid task ID
    await apiClient.get('/tasks/invalid-task-id');
    logTest('Error Handling - Invalid ID', 'FAIL', 'Should have returned 404 or 400');
  } catch (error) {
    if (error.response?.status === 404 || error.response?.status === 400) {
      logTest('Error Handling - Invalid ID', 'PASS', `Properly returned ${error.response.status}`);
    } else {
      logTest('Error Handling - Invalid ID', 'FAIL', `Unexpected status: ${error.response?.status}`);
    }
  }
  
  try {
    // Test missing required fields
    await apiClient.post('/tasks', { title: 'Incomplete Task' }); // Missing project
    logTest('Error Handling - Missing Fields', 'FAIL', 'Should have returned validation error');
  } catch (error) {
    if (error.response?.status === 400) {
      logTest('Error Handling - Missing Fields', 'PASS', 'Properly returned 400 for validation error');
    } else {
      logTest('Error Handling - Missing Fields', 'FAIL', `Unexpected status: ${error.response?.status}`);
    }
  }
}

// Main test runner
async function runAllTests() {
  console.log('📋 Task API Test Suite');
  logSeparator();
  
  if (!TEST_TOKEN) {
    console.log('⚠️  Warning: No auth token provided. Set TEST_TOKEN environment variable.');
    console.log('   Some tests may fail due to authentication issues.\n');
  }
  
  if (!TEST_PROJECT_ID) {
    console.log('⚠️  Warning: No project ID provided. Set TEST_PROJECT_ID environment variable.');
    console.log('   Some tests will be skipped.\n');
  }
  
  try {
    // Run all tests
    await testCreateTask();
    logSeparator();
    
    await testGetTasks();
    logSeparator();
    
    await testGetSingleTask();
    logSeparator();
    
    await testUpdateTask();
    logSeparator();
    
    await testUpdateTaskDates();
    logSeparator();
    
    await testGetTaskStats();
    logSeparator();
    
    await testErrorHandling();
    logSeparator();
    
    await testDeleteTask();
    logSeparator();
    
    // Test summary
    console.log('📊 Test Results Summary:');
    console.log(`   Tests Run: ${testsRun}`);
    console.log(`   Tests Passed: ${testsPassedlocal}`);
    console.log(`   Tests Failed: ${testsRun - testsPassedlocal}`);
    console.log(`   Success Rate: ${Math.round((testsPassedlocal / testsRun) * 100)}%`);
    
    if (testsPassedlocal === testsRun) {
      console.log('\n🎉 All tests passed! Task API is working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the results above.');
    }
    
  } catch (error) {
    console.error('❌ Test suite failed with error:', error.message);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests().then(() => {
    console.log('\n✨ Test suite completed.');
    process.exit(0);
  }).catch(err => {
    console.error('❌ Test suite error:', err);
    process.exit(1);
  });
}

module.exports = {
  runAllTests,
  testCreateTask,
  testGetTasks,
  testUpdateTask,
  testDeleteTask
};
