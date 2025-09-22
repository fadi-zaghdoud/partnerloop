const mongoose = require('mongoose');
require('dotenv').config();

console.log('🚀 Starting index migration script...');

async function fixBudgetAllocationIndex() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/partnerloop', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    const db = mongoose.connection.db;
    const collection = db.collection('budgetallocations');

    // Drop the existing unique index
    try {
      await collection.dropIndex({ project: 1, category: 1 });
      console.log('✅ Dropped existing index: { project: 1, category: 1 }');
    } catch (error) {
      console.log('ℹ️ Index may not exist or already dropped:', error.message);
    }

    // Create the new partial unique index
    await collection.createIndex(
      { project: 1, category: 1 }, 
      { 
        unique: true, 
        partialFilterExpression: { isActive: true },
        name: 'project_category_active_unique'
      }
    );
    console.log('✅ Created new partial unique index: { project: 1, category: 1 } where isActive: true');

    // List all indexes to verify
    const indexes = await collection.indexes();
    console.log('📋 Current indexes:');
    indexes.forEach(index => {
      console.log(`  - ${index.name}:`, index.key, index.partialFilterExpression ? `(partial: ${JSON.stringify(index.partialFilterExpression)})` : '');
    });

    console.log('🎉 Index migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Error during index migration:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
    process.exit(0);
  }
}

// Run the migration
fixBudgetAllocationIndex();
