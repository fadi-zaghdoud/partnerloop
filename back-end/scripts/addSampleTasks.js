const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const Task = require('../models/Task');
const Projects = require('../models/Projects');
const User = require('../models/User');

async function addSampleTasks() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/partnerloop');
    console.log('✅ Connected to MongoDB');

    // Find first project and user
    const project = await Projects.findOne({});
    const user = await User.findOne({});

    if (!project) {
      console.log('❌ No projects found! Please create a project first.');
      process.exit(1);
    }

    if (!user) {
      console.log('❌ No users found! Please create a user first.');
      process.exit(1);
    }

    console.log(`📋 Found project: ${project.title} (${project._id})`);
    console.log(`👤 Found user: ${user.firstName} ${user.lastName} (${user._id})`);

    // Clear existing tasks for this project
    await Task.deleteMany({ project: project._id });
    console.log('🗑️  Cleared existing tasks');

    // Create sample tasks with realistic timeline
    const startDate = new Date();
    const tasks = [
      {
        title: 'Project Planning & Analysis',
        description: 'Define project scope, requirements, and create initial planning documents',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime()),
        dueAt: new Date(startDate.getTime() + 5 * 24 * 60 * 60 * 1000), // +5 days
        priority: 'HIGH',
        status: 'DONE',
        progress: 100,
        estimatedHours: 40,
        actualHours: 38,
        tags: ['planning', 'analysis'],
        dependencies: []
      },
      {
        title: 'UI/UX Design',
        description: 'Create wireframes, mockups, and design system for the application',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 3 * 24 * 60 * 60 * 1000), // +3 days
        dueAt: new Date(startDate.getTime() + 12 * 24 * 60 * 60 * 1000), // +12 days
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        progress: 75,
        estimatedHours: 60,
        actualHours: 45,
        tags: ['design', 'ui', 'ux'],
        dependencies: []
      },
      {
        title: 'Database Design',
        description: 'Design database schema, relationships, and data models',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 6 * 24 * 60 * 60 * 1000), // +6 days
        dueAt: new Date(startDate.getTime() + 14 * 24 * 60 * 60 * 1000), // +14 days
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        progress: 60,
        estimatedHours: 32,
        actualHours: 20,
        tags: ['database', 'backend'],
        dependencies: []
      },
      {
        title: 'Frontend Development',
        description: 'Develop React components, pages, and user interface',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 10 * 24 * 60 * 60 * 1000), // +10 days
        dueAt: new Date(startDate.getTime() + 25 * 24 * 60 * 60 * 1000), // +25 days
        priority: 'MEDIUM',
        status: 'TODO',
        progress: 0,
        estimatedHours: 80,
        actualHours: 0,
        tags: ['frontend', 'react', 'development'],
        dependencies: []
      },
      {
        title: 'Backend API Development',
        description: 'Build REST API endpoints, authentication, and business logic',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 12 * 24 * 60 * 60 * 1000), // +12 days
        dueAt: new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000), // +30 days
        priority: 'HIGH',
        status: 'TODO',
        progress: 0,
        estimatedHours: 100,
        actualHours: 0,
        tags: ['backend', 'api', 'nodejs'],
        dependencies: []
      },
      {
        title: 'Integration Testing',
        description: 'Test API endpoints, frontend-backend integration, and user flows',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 20 * 24 * 60 * 60 * 1000), // +20 days
        dueAt: new Date(startDate.getTime() + 32 * 24 * 60 * 60 * 1000), // +32 days
        priority: 'MEDIUM',
        status: 'TODO',
        progress: 0,
        estimatedHours: 40,
        actualHours: 0,
        tags: ['testing', 'integration'],
        dependencies: []
      },
      {
        title: 'User Acceptance Testing',
        description: 'Conduct UAT with stakeholders and gather feedback',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 25 * 24 * 60 * 60 * 1000), // +25 days
        dueAt: new Date(startDate.getTime() + 35 * 24 * 60 * 60 * 1000), // +35 days
        priority: 'MEDIUM',
        status: 'TODO',
        progress: 0,
        estimatedHours: 24,
        actualHours: 0,
        tags: ['testing', 'uat'],
        dependencies: []
      },
      {
        title: 'Deployment & Go-Live',
        description: 'Deploy to production environment and monitor initial launch',
        project: project._id,
        assignee: user._id,
        createdBy: user._id,
        startAt: new Date(startDate.getTime() + 32 * 24 * 60 * 60 * 1000), // +32 days
        dueAt: new Date(startDate.getTime() + 38 * 24 * 60 * 60 * 1000), // +38 days
        priority: 'HIGH',
        status: 'TODO',
        progress: 0,
        estimatedHours: 16,
        actualHours: 0,
        tags: ['deployment', 'production'],
        dependencies: []
      }
    ];

    // Insert tasks
    const createdTasks = await Task.insertMany(tasks);
    console.log(`✅ Created ${createdTasks.length} sample tasks`);

    // Now add dependencies (after tasks are created)
    const taskIds = createdTasks.map(task => task._id);
    
    // Set up task dependencies
    await Task.findByIdAndUpdate(taskIds[1], { dependencies: [taskIds[0]] }); // UI/UX depends on Planning
    await Task.findByIdAndUpdate(taskIds[2], { dependencies: [taskIds[0]] }); // DB Design depends on Planning
    await Task.findByIdAndUpdate(taskIds[3], { dependencies: [taskIds[1]] }); // Frontend depends on UI/UX
    await Task.findByIdAndUpdate(taskIds[4], { dependencies: [taskIds[2]] }); // Backend depends on DB Design
    await Task.findByIdAndUpdate(taskIds[5], { dependencies: [taskIds[3], taskIds[4]] }); // Integration Testing depends on Frontend & Backend
    await Task.findByIdAndUpdate(taskIds[6], { dependencies: [taskIds[5]] }); // UAT depends on Integration Testing
    await Task.findByIdAndUpdate(taskIds[7], { dependencies: [taskIds[6]] }); // Deployment depends on UAT

    console.log('✅ Set up task dependencies');
    console.log('\n📊 Task Summary:');
    console.log('- Tasks with realistic timelines spanning ~38 days');
    console.log('- Mix of completed, in-progress, and todo tasks');
    console.log('- Task dependencies creating a logical workflow');
    console.log('- Various priority levels and progress states');
    console.log('\n🎯 Your Gantt chart is now ready to test!');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('📤 Disconnected from MongoDB');
    process.exit(0);
  }
}

addSampleTasks();
