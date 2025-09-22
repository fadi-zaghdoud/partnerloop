const mongoose = require('mongoose');

// Add a googleAuth field to the User model
const googleAuthSchema = {
  googleAuth: {
    accessToken: String,
    refreshToken: String,
    expiresAt: Date,
    connected: {
      type: Boolean,
      default: false
    },
    lastSynced: Date
  }
};

// Export the schema for use in updating the User model
module.exports = googleAuthSchema;