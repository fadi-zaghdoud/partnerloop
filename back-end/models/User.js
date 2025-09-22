const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');
const googleAuthSchema = require('./schemas/googleAuthSchema');

const userTypeEnum = ['INTERNAL', 'EXTERNAL', 'ADMIN'];
const userStatusEnum = ['PENDING', 'APPROVED', 'REJECTED'];

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    trim: true,
    minlength: [3, 'Username must be at least 3 characters'],
    maxlength: [30, 'Username cannot exceed 30 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  phone: {
    type: String,
    validate: {
      validator: function(v) {
        return !v || validator.isMobilePhone(v);
      },
      message: 'Please provide a valid phone number'
    }
  },
  userType: {
    type: String,
    enum: userTypeEnum,
    default: 'EXTERNAL',
    required: true
  },
  oauthProvider: {
    type: String,
    enum: [null, 'google', 'github'],
    default: null
  },
  status: {
    type: String,
    enum: userStatusEnum,
    default: function() {
      return this.userType === 'EXTERNAL' ? 'PENDING' : 'APPROVED';
    },
    required: true
  },
  rejectionReason: {
    type: String,
    default: null
  },
  otpCode: {
  type: String,
  select: false
},
otpExpires: Date,

  avatar: {
    type: String,
    default: 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'
  },
  // Profile statistics
  followers: {
    type: Number,
    default: 0
  },
  following: {
    type: Number,
    default: 0
  },
  posts: {
    type: Number,
    default: 0
  },
  reviews: {
    type: Number,
    default: 0
  },
  // Profile information
  location: {
    type: String,
    default: '',
    maxlength: [100, 'Location cannot exceed 100 characters']
  },
  website: {
    type: String,
    default: '',
    validate: {
      validator: function(v) {
        return !v || validator.isURL(v);
      },
      message: 'Please provide a valid URL'
    }
  },
  isOtpVerified: {
  type: Boolean,
  default: false
},

  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date,
    default: null
  },
  twoFactorEnabled: {
    type: Boolean,
    default: false
  },
  roles: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Role'
  }],
  projects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  }],
  aboutMe: {
    type: String,
    default: '',
    maxlength: [200, 'About Me cannot exceed 500 characters']
  },
  skills: {
    type: [String],
    default: []
  },
  // Google Calendar authentication details
  googleAuth: {
    accessToken: String,
    refreshToken: String,
    expiresAt: Date,
    connected: {
      type: Boolean,
      default: false
    },
    lastSynced: Date
  },
  languages: {
    type: [String],
    default: []
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Instance method to check password
userSchema.methods.correctPassword = async function(candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

// Instance method to update last login
userSchema.methods.updateLastLogin = function() {
  this.lastLogin = new Date();
  return this.save({ validateBeforeSave: false });
};

module.exports = mongoose.model('User', userSchema);
