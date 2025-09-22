const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const User = require('../models/User');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const axios = require('axios');

const resetTokens = {};

// JWT Helper functions
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  
  // Remove password from output
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

// Register new user
exports.signup = async (req, res) => {
  try {
    // ✅ 1) Verify reCAPTCHA
    const { 'g-recaptcha-response': recaptchaResponse } = req.body;
    if (!recaptchaResponse) {
      return res.status(400).json({
        status: 'error',
        message: 'Please complete the reCAPTCHA.',
      });
    }

    const { data } = await axios.post(
      'https://www.google.com/recaptcha/api/siteverify',
      null,
      {
        params: {
          secret: process.env.RECAPTCHA_SECRET_KEY,
          response: recaptchaResponse,
        },
      }
    );

    if (!data.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Failed reCAPTCHA verification.',
      });
    }

    // ✅ 2) Check for existing user
    const { username, email, password, firstName, lastName, phone, userType } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
    });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: existingUser.email === email
          ? 'Email already registered'
          : 'Username already taken',
      });
    }

    // ✅ 3) Create new user
    const newUser = await User.create({
      username,
      email,
      password,
      firstName,
      lastName,
      phone,
      userType: userType || 'EXTERNAL',
      avatar: '/images/avatar/d_avatar.png'
    });

    // ✅ 4) If EXTERNAL: generate OTP, hash, save, send email
    if (newUser.userType === 'EXTERNAL') {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');

      newUser.otpCode = hashedOtp;
      newUser.otpExpires = Date.now() + 10 * 60 * 1000; // 10 mins
      await newUser.save({ validateBeforeSave: false });

      // Send OTP email
      const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST, // e.g., smtp.gmail.com
        port: process.env.EMAIL_PORT, // 587 for TLS
        secure: false,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      await transporter.sendMail({
        from: `"YourApp" <${process.env.EMAIL_USER}>`,
        to: newUser.email,
        subject: 'Your OTP Code',
        text: `Your verification code is: ${otp}. It expires in 10 minutes.`,
      });

      return res.status(201).json({
        status: 'success',
        message: 'Registration successful! Please check your email for the verification code.',
        data: {
          user: {
            id: newUser._id,
            username: newUser.username,
            email: newUser.email,
            firstName: newUser.firstName,
            lastName: newUser.lastName,
            status: newUser.status,
          },
        },
      });
    }

    // ✅ 5) INTERNAL/ADMIN: send JWT
    createSendToken(newUser, 201, res);

  } catch (error) {
    console.error('Signup error:', error);
    res.status(400).json({
      status: 'error',
      message: error.message || 'Registration failed',
    });
  }
};


// Login user
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Check if email and password exist
    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and password'
      });
    }

    // Check if user exists && password is correct
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.correctPassword(password, user.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Incorrect email or password'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'Your account has been deactivated. Please contact support.'
      });
    }

    // ✅ Check if user is approved (for external users)
    if (user.userType === 'EXTERNAL' && user.status !== 'APPROVED') {
      let message = 'Your account is pending approval.';
      if (user.status === 'REJECTED') {
        message = 'Your account has been rejected. Please contact support for more information.';
      }
      return res.status(401).json({
        status: 'error',
        message
      });
    }

    // ✅ Check if OTP is verified (for external users)
    if (user.userType === 'EXTERNAL' && !user.isOtpVerified) {
      return res.status(401).json({
        status: 'error',
        message: 'Your OTP verification is not validated yet.'
      });
    }

    // Update last login
    await user.updateLastLogin();

    createSendToken(user, 200, res);
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Login failed'
    });
  }
};


// Protect routes - verify JWT token
exports.protect = async (req, res, next) => {
  try {
    console.log('=== AUTH MIDDLEWARE START ===');
    console.log('Request URL:', req.url);
    console.log('Request method:', req.method);
    
    // Getting token and check if it's there
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    console.log('Token present:', !!token);

    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'You are not logged in! Please log in to get access.'
      });
    }

    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'You are not logged in! Please log in to get access.'
      });
    }

    // Verification token
    const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);
    console.log('Token decoded successfully, user ID:', decoded.id);

    // Check if user still exists
    const currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      console.log('User not found for ID:', decoded.id);
      return res.status(401).json({
        status: 'error',
        message: 'The user belonging to this token does no longer exist.'
      });
    }

    console.log('User found:', currentUser.email, 'Type:', currentUser.userType, 'Status:', currentUser.status);

    // Check if user is active
    if (!currentUser.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'Your account has been deactivated.'
      });
    }

    // Grant access to protected route
    req.user = currentUser;
    console.log('=== AUTH MIDDLEWARE SUCCESS ===');
    next();
  } catch (error) {
    console.log('=== AUTH MIDDLEWARE ERROR ===');
    console.log('Protection middleware error:', error.message);
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token. Please log in again!'
      });
    } else if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Your token has expired! Please log in again.'
      });
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Authentication failed'
    });
  }
};

// Restrict to certain roles
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    console.log('Restriction middleware - Required roles:', roles);
    console.log('User type:', req.user?.userType);
    
    if (!roles.includes(req.user.userType)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to perform this action'
      });
    }
    next();
  };
};

// Get current user
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).populate('roles');
    
    res.status(200).json({
      status: 'success',
      data: {
        user
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not fetch user data'
    });
  }
};

// Update password
exports.updatePassword = async (req, res, next) => {
  try {
    const { passwordCurrent, password, passwordConfirm } = req.body;

    // Get user from collection
    const user = await User.findById(req.user.id).select('+password');

    // Check if POSTed current password is correct
    if (!(await user.correctPassword(passwordCurrent, user.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Your current password is incorrect.'
      });
    }

    // Check if new passwords match
    if (password !== passwordConfirm) {
      return res.status(400).json({
        status: 'error',
        message: 'New passwords do not match.'
      });
    }

    // Update password
    user.password = password;
    await user.save();

    createSendToken(user, 200, res);
  } catch (error) {
    console.error('Password update error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Password update failed'
    });
  }
};

// Logout (client-side will remove token)
exports.logout = (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Logged out successfully'
  });
};
// Request password reset (sends email with token)
// Request password reset (sends email with token)
exports.requestResetPassword = async (req, res) => {
  try {
    const { email } = req.body;

    // 1) Get user based on POSTed email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'There is no user with that email address.'
      });
    }

    // 2) Generate random reset token & hash it
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Store token & expiry in memory (consider DB for production)
    resetTokens[hashedToken] = {
      userId: user._id.toString(),
      expires: Date.now() + 10 * 60 * 1000, // 10 minutes
      originalToken: resetToken // Store for debugging
    };

    // 3) Build reset URL to frontend reset page
    const resetURL = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    // 4) Create nodemailer transporter using your Gmail SMTP
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,       // smtp.gmail.com
      port: process.env.EMAIL_PORT,       // 587
      secure: false,                      // TLS for 587
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    // 5) Send email
    await transporter.sendMail({
      from: `"PartnerLoop" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: 'Your password reset token (valid for 10 min)',
      text: `Forgot your password? Click the link to reset it: ${resetURL}`
    });

    res.status(200).json({
      status: 'success',
      message: 'Token sent to email!'
    });

  } catch (error) {
    console.error('Request reset error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error sending password reset email'
    });
  }
};

// Reset password using the token
exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.query; // token from URL query params
    const { password, passwordConfirm } = req.body;

    if (!token) {
      return res.status(400).json({
        status: 'error',
        message: 'Token is missing'
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Check token validity and expiry
    const savedToken = resetTokens[hashedToken];
    if (!savedToken || savedToken.expires < Date.now()) {
      return res.status(400).json({
        status: 'error',
        message: 'Token is invalid or has expired'
      });
    }

    // Find user by saved token userId
    const user = await User.findById(savedToken.userId).select('+password');
    if (!user) {
      return res.status(400).json({
        status: 'error',
        message: 'User no longer exists'
      });
    }

    // Check new passwords match
    if (password !== passwordConfirm) {
      return res.status(400).json({
        status: 'error',
        message: 'Passwords do not match'
      });
    }

    // Update password & save user
    user.password = password;
    await user.save();

    // Remove used token
    delete resetTokens[hashedToken];

    // Log the user in by sending JWT
    createSendToken(user, 200, res);

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not reset password'
    });
  }
};

// Debug endpoint to get reset tokens (remove in production)
exports.getDebugResetTokens = async (req, res) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(404).json({ message: 'Not found' });
  }
  
  res.json({
    status: 'success',
    resetTokens: Object.keys(resetTokens).map(hashedToken => ({
      hashedToken,
      originalToken: resetTokens[hashedToken].originalToken,
      userId: resetTokens[hashedToken].userId,
      expires: new Date(resetTokens[hashedToken].expires).toISOString(),
      isExpired: resetTokens[hashedToken].expires < Date.now(),
      resetUrl: `${process.env.FRONTEND_URL}/reset-password?token=${resetTokens[hashedToken].originalToken}`
    }))
  });
};
exports.googleAuthRedirect = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ status: 'error', message: 'User not authenticated' });
  }

  // ✅ Same checks as in normal login
  if (!req.user.isActive) {
    return res.status(401).json({ status: 'error', message: 'Your account has been deactivated. Please contact support.' });
  }

  if (req.user.userType === 'EXTERNAL' && req.user.status !== 'APPROVED') {
    let message = 'Your account is pending approval.';
    if (req.user.status === 'REJECTED') {
      message = 'Your account has been rejected. Please contact support for more information.';
    }
    return res.redirect(`${process.env.FRONTEND_URL}/pending-approval`);

  }

  const token = signToken(req.user._id);
  res.redirect(`${process.env.FRONTEND_URL}/oauth-success?token=${token}`);
};
exports.githubAuthRedirect = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ status: 'error', message: 'User not authenticated' });
  }

  if (!req.user.isActive) {
    return res.status(401).json({ status: 'error', message: 'Your account has been deactivated. Please contact support.' });
  }

  if (req.user.userType === 'EXTERNAL' && req.user.status !== 'APPROVED') {
    let message = 'Your account is pending approval.';
    if (req.user.status === 'REJECTED') {
      message = 'Your account has been rejected. Please contact support for more information.';
    }
    return res.redirect(`${process.env.FRONTEND_URL}/pending-approval`);
  }

  const token = signToken(req.user._id);
  res.redirect(`${process.env.FRONTEND_URL}/oauth-success?token=${token}`);
};
exports.verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and OTP.',
      });
    }

    // Find user by email
    const user = await User.findOne({ email }).select('+otpCode +otpExpires');

    if (!user) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid email address.',
      });
    }

    // Check if OTP has expired
    if (!user.otpCode || !user.otpExpires || Date.now() > user.otpExpires) {
      return res.status(400).json({
        status: 'error',
        message: 'OTP has expired. Please request a new one.',
      });
    }

    // Hash input OTP and compare (with trimming)
    const cleanedOtp = otp.trim();
    const hashedOtp = crypto.createHash('sha256').update(cleanedOtp).digest('hex');

    if (hashedOtp !== user.otpCode) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid OTP.',
      });
    }

    // ✅ Mark as verified ONLY — do NOT approve here
    user.isOtpVerified = true;
    user.otpCode = undefined;
    user.otpExpires = undefined;
    await user.save({ validateBeforeSave: false });

    // Send JWT token back
    createSendToken(user, 200, res);

  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      status: 'error',
      message: 'OTP verification failed.',
    });
  }
};


exports.resendOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide your email.',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'No user found with that email.',
      });
    }

    // Generate new OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');

    user.otpCode = hashedOtp;
    user.otpExpires = Date.now() + 10 * 60 * 1000;
    await user.save({ validateBeforeSave: false });

    // Send OTP email again
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"YourApp" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: 'Your new OTP Code',
      text: `Your new verification code is: ${otp}. It expires in 10 minutes.`,
    });

    res.status(200).json({
      status: 'success',
      message: 'A new OTP has been sent to your email.',
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Could not resend OTP.',
    });
  }
};




