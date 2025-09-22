/**
 * Migration script to backfill Task dates and progress for existing projects
 * This script will create sample tasks for existing projects with appropriate
 * startAt, dueAt, and progress values
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const path = require('path');

// Import models
require('../models');
const Task = require('../models/Task');
const Project = require('../models/Projects');
const User = require('../models/User');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/partnerloop', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`🗄️  MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    process.exit(1);
  }
};

/**
 * Generate sample tasks for a project
 */
const generateSampleTasks = (project, admin) => {
  const now = new Date();
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const projectDuration = Math.abs(projectEnd - projectStart);
  
  // Sample task templates
  const taskTemplates = [
    {
      title: 'Project Planning & Requirements Analysis',
      description: 'Define project scope, requirements, and create initial project plan',
      progress: 100,
      priority: 'HIGH',
      estimatedHours: 40,
      actualHours: 35
    },
    {
      title: 'System Architecture Design',
      description: 'Design system architecture and technical specifications',
      progress: 85,
      priority: 'HIGH',
      estimatedHours: 32,
      actualHours: 30
    },
    {
      title: 'Database Design & Setup',
      description: 'Design database schema and set up initial database structure',
      progress: 90,
      priority: 'MEDIUM',
      estimatedHours: 24,
      actualHours: 26
    },
    {
      title: 'User Interface Development',
      description: 'Develop user interface components and layouts',
      progress: 60,
      priority: 'MEDIUM',
      estimatedHours: 80,
      actualHours: 45
    },
    {
      title: 'Backend API Development',
      description: 'Implement backend APIs and business logic',
      progress: 70,
      priority: 'HIGH',
      estimatedHours: 100,
      actualHours: 75
    },
    {
      title: 'Integration Testing',
      description: 'Test system integration and fix any issues',
      progress: 30,
      priority: 'MEDIUM',
      estimatedHours: 40,
      actualHours: 12
    },
    {
      title: 'User Acceptance Testing',
      description: 'Conduct user acceptance testing and gather feedback',
      progress: 0,
      priority: 'MEDIUM',
      estimatedHours: 30,
      actualHours: 0
    },
    {
      title: 'Documentation & Training',
      description: 'Create user documentation and provide training materials',
      progress: 10,
      priority: 'LOW',
      estimatedHours: 20,
      actualHours: 2
    },
    {
      title: 'Deployment & Go-Live',
      description: 'Deploy system to production and go live',
      progress: 0,
      priority: 'CRITICAL',
      estimatedHours: 16,
      actualHours: 0
    }
  ];

  const tasks = [];
  const taskCount = Math.min(taskTemplates.length, 7); // Create 5-7 tasks per project
  
  for (let i = 0; i < taskCount; i++) {
    const template = taskTemplates[i];
    
    // Calculate task dates based on project timeline
    const taskStartOffset = (projectDuration / taskCount) * i;
    const taskDurationMs = projectDuration / taskCount;
    
    const startAt = new Date(projectStart.getTime() + taskStartOffset);
    const dueAt = new Date(startAt.getTime() + taskDurationMs);
    
    // Ensure dates are within project bounds
    if (startAt < projectStart) startAt.setTime(projectStart.getTime());
    if (dueAt > projectEnd) dueAt.setTime(projectEnd.getTime());
    
    const task = {
      title: template.title,
      description: template.description,
      startAt: startAt,
      dueAt: dueAt,
      progress: template.progress,
      priority: template.priority,
      estimatedHours: template.estimatedHours,
      actualHours: template.actualHours,
      project: project._id,
      createdBy: admin._id,
      // Assign tasks to project members if available
      assignee: project.members && project.members.length > 0 
        ? project.members[i % project.members.length] 
        : null,
      // Add some variety in tags
      tags: i % 3 === 0 ? ['frontend'] : i % 3 === 1 ? ['backend'] : ['testing', 'documentation']
    };
    
    tasks.push(task);
  }
  
  return tasks;
};

/**
 * Create task dependencies
 */
const createTaskDependencies = async (tasks) => {
  // Create some logical dependencies
  if (tasks.length >= 4) {
    // Planning -> Architecture Design
    if (tasks[1]) {
      tasks[1].dependencies = [tasks[0]._id];
    }
    
    // Architecture -> Database Design
    if (tasks[2]) {
      tasks[2].dependencies = [tasks[1]._id];
    }
    
    // Database + Architecture -> Backend Development
    if (tasks[4] && tasks[1] && tasks[2]) {
      tasks[4].dependencies = [tasks[1]._id, tasks[2]._id];
    }
    
    // Backend -> Integration Testing
    if (tasks[5] && tasks[4]) {
      tasks[5].dependencies = [tasks[4]._id];
    }
    
    // Integration Testing -> User Acceptance Testing
    if (tasks[6] && tasks[5]) {
      tasks[6].dependencies = [tasks[5]._id];
    }
  }
  
  // Update tasks with dependencies
  for (const task of tasks) {
    if (task.dependencies && task.dependencies.length > 0) {
      await Task.findByIdAndUpdate(task._id, {
        dependencies: task.dependencies
      });
    }
  }
};

/**
 * Main migration function
 */
const runMigration = async () => {
  console.log('🚀 Starting task migration...\n');
  
  try {
    // Get existing projects and admin user
    const projects = await Project.find({}).populate('members');
    const admin = await User.findOne({ role: 'ADMIN' }) || await User.findOne({});
    
    if (!admin) {
      console.log('❌ No admin user found. Please create a user first.');
      return;
    }
    
    console.log(`📊 Found ${projects.length} projects to migrate`);
    
    let totalTasksCreated = 0;
    
    for (const project of projects) {
      console.log(`\n📁 Processing project: ${project.title}`);
      
      // Check if tasks already exist for this project
      const existingTasks = await Task.find({ project: project._id });
      if (existingTasks.length > 0) {
        console.log(`   ⏭️  Skipping - ${existingTasks.length} tasks already exist`);
        continue;
      }
      
      // Generate sample tasks
      const taskData = generateSampleTasks(project, admin);
      
      // Create tasks in database
      const createdTasks = await Task.insertMany(taskData);
      console.log(`   ✅ Created ${createdTasks.length} tasks`);
      
      // Create task dependencies
      await createTaskDependencies(createdTasks);
      console.log(`   🔗 Added task dependencies`);
      
      totalTasksCreated += createdTasks.length;
    }
    
    console.log(`\n🎉 Migration completed successfully!`);
    console.log(`📈 Total tasks created: ${totalTasksCreated}`);
    console.log(`📋 Total projects processed: ${projects.length}`);
    
    // Display some statistics
    const taskStats = await Task.aggregate([
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          avgProgress: { $avg: '$progress' },
          totalEstimatedHours: { $sum: '$estimatedHours' },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$progress', 100] }, 1, 0] }
          }
        }
      }
    ]);
    
    if (taskStats.length > 0) {
      const stats = taskStats[0];
      console.log(`\n📊 Task Statistics:`);
      console.log(`   Total Tasks: ${stats.totalTasks}`);
      console.log(`   Completed Tasks: ${stats.completedTasks}`);
      console.log(`   Average Progress: ${Math.round(stats.avgProgress)}%`);
      console.log(`   Total Estimated Hours: ${stats.totalEstimatedHours}`);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
  }
};

// Run the migration if script is executed directly
if (require.main === module) {
  connectDB().then(() => {
    runMigration().then(() => {
      console.log('\n✨ Migration script completed. Exiting...');
      process.exit(0);
    }).catch(err => {
      console.error('❌ Migration error:', err);
      process.exit(1);
    });
  });
}

module.exports = {
  runMigration,
  generateSampleTasks,
  createTaskDependencies
};
