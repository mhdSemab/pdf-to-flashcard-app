// server/controllers/authController.js
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const passport = require('passport');

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Register user with email/password
exports.register = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    
    // Create new user
    const user = await User.create({
      username,
      email,
      password,
      authProvider: 'local'
    });
    
    // Generate JWT token
    const token = generateToken(user);
    
    // Return user data (excluding password)
    const userData = {
      id: user._id,
      username: user.username,
      email: user.email,
      authProvider: user.authProvider,
      profileImage: user.profileImage
    };
    
    res.status(201).json({ user: userData, token });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Login with email/password
exports.login = (req, res, next) => {
  passport.authenticate('local', { session: false }, (err, user, info) => {
    if (err) {
      return next(err);
    }
    
    if (!user) {
      return res.status(401).json({ error: info.message || 'Authentication failed' });
    }
    
    // Generate JWT token
    const token = generateToken(user);
    
    // Return user data (excluding password)
    const userData = {
      id: user._id,
      username: user.username,
      email: user.email,
      authProvider: user.authProvider,
      profileImage: user.profileImage
    };
    
    res.json({ user: userData, token });
  })(req, res, next);
};

// Google OAuth login success handler
exports.googleCallback = (req, res) => {
  try {
    // Generate JWT token
    const token = generateToken(req.user);
    
    // Redirect to frontend with token
    res.redirect(`${process.env.CLIENT_URL}/auth/success?token=${token}`);
  } catch (error) {
    console.error('Google callback error:', error);
    res.redirect(`${process.env.CLIENT_URL}/auth/failure`);
  }
};

// Get current user profile
exports.getCurrentUser = async (req, res) => {
  try {
    // The user ID comes from the auth middleware
    const user = await User.findById(req.user.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({ user });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: error.message });
  }
};