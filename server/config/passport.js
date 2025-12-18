// server/config/passport.js
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const LocalStrategy = require('passport-local').Strategy;
const User = require('../models/User');

// Serialize user ID for the session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from session ID
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Local Strategy (email/password)
passport.use(new LocalStrategy(
  { usernameField: 'email' },
  async (email, password, done) => {
    try {
      // Find user by email
      const user = await User.findOne({ email });
      
      // Check if user exists
      if (!user) {
        return done(null, false, { message: 'Invalid email or password' });
      }
      
      // Check if password is valid
      const isMatch = await user.comparePassword(password);
      
      if (!isMatch) {
        return done(null, false, { message: 'Invalid email or password' });
      }
      
      // Return user if valid
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }
));

// Google OAuth Strategy
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: "/api/auth/google/callback",
  scope: ['profile', 'email']
}, async (accessToken, refreshToken, profile, done) => {
  try {
    // Check if user already exists
    let user = await User.findOne({ googleId: profile.id });
    
    // If user doesn't exist, create a new one
    if (!user) {
      const email = profile.emails && profile.emails[0] ? profile.emails[0].value : '';
      
      // Check if email is already registered with a local account
      const existingUser = await User.findOne({ email });
      
      if (existingUser) {
        // Link Google ID to existing account
        existingUser.googleId = profile.id;
        existingUser.authProvider = 'google';
        existingUser.profileImage = profile.photos && profile.photos[0] ? profile.photos[0].value : '';
        await existingUser.save();
        return done(null, existingUser);
      }
      
      // Create new user
      user = await User.create({
        googleId: profile.id,
        email,
        displayName: profile.displayName,
        firstName: profile.name?.givenName || '',
        lastName: profile.name?.familyName || '',
        username: `user_${Date.now()}`, // Generate a temporary username
        profileImage: profile.photos && profile.photos[0] ? profile.photos[0].value : '',
        authProvider: 'google'
      });
    }
    
    done(null, user);
  } catch (error) {
    done(error, null);
  }
}));

module.exports = passport;