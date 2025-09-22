const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const crypto = require('crypto');
const User = require('../models/User'); // adjust path if needed

// Google strategy (unchanged)
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL
},
async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails[0].value;

    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        username: profile.id,
        email,
        firstName: profile.name.givenName,
        lastName: profile.name.familyName,
        password: crypto.randomBytes(32).toString('hex'),
        userType: 'EXTERNAL',
        status: 'PENDING',
        oauthProvider: 'google'
      });
    }

    return done(null, user);

  } catch (err) {
    console.error('Passport Google Strategy error:', err);
    return done(err, null);
  }
}));

// GitHub strategy (updated to handle firstName & lastName safely)
passport.use(new GitHubStrategy({
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL,
  scope: ['user:email'] // request access to user emails
}, 
async (accessToken, refreshToken, profile, done) => {
  try {
    // GitHub might return multiple emails or none
    let email = null;
    if (profile.emails && profile.emails.length > 0) {
      // Try to get a verified email or just the first one
      email = profile.emails.find(e => e.verified)?.value || profile.emails[0].value;
    }

    if (!email) {
      return done(null, false, { message: 'No email found from GitHub.' });
    }

    let user = await User.findOne({ email });

    if (!user) {
      // Safely extract firstName and lastName from displayName
      const fullName = profile.displayName || profile.username || 'GitHubUser';
      const nameParts = fullName.trim().split(' ');
      const firstName = nameParts.shift() || 'GitHubUser';
      const lastName = nameParts.join(' ') || 'Unknown';

      user = await User.create({
        username: profile.username,
        email,
        firstName,
        lastName,  // <-- added lastName here
        password: crypto.randomBytes(32).toString('hex'), // random password, unused by user
        userType: 'EXTERNAL',
        status: 'PENDING',
        oauthProvider: 'github'
      });
    }

    return done(null, user);

  } catch (err) {
    console.error('Passport GitHub Strategy error:', err);
    return done(err, null);
  }
}));
