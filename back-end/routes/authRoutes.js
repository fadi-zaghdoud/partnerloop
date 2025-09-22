const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();
const passport = require('passport');


// Public routes (no authentication required)
router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.post('/request-reset-password', authController.requestResetPassword); // Password Reset Feature
router.post('/reset-password', authController.resetPassword); // Password Reset Feature
router.get('/debug-tokens', authController.getDebugResetTokens);
router.post('/verify-otp', authController.verifyOtp);
router.post('/resend-otp', authController.resendOtp);
// Google OAuth login start (redirect to Google)
// From:
// Add this route to start OAuth login flow (redirect user to Google consent screen)
router.get('/google', 
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);


// To:
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/login', session: false }),
  authController.googleAuthRedirect
);
// Start GitHub OAuth login flow (redirect user to GitHub consent screen)
router.get('/github', 
  passport.authenticate('github', { scope: ['user:email'], session: false })
);

// GitHub OAuth callback URL
router.get('/github/callback',
  passport.authenticate('github', { failureRedirect: '/login', session: false }),
  authController.githubAuthRedirect
);


 // Debug endpoint

// Protected routes (authentication required)
router.use(authController.protect); // All routes after this middleware are protected

router.get('/me', authController.getMe);
router.patch('/updateMyPassword', authController.updatePassword);

module.exports = router;
