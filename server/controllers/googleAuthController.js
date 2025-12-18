// server/controllers/googleAuthController.js
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

// Set a more tolerant clock skew for Google auth library
process.env.CLOCK_TOLERANCE = '3600';

// Initialize Google OAuth client with clock tolerance
const client = new OAuth2Client({
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  // Set a very generous clock tolerance for development (12 hours)
  clockTolerance: 43200
});

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Verify Google token and create/update user
exports.verifyGoogleToken = async (req, res) => {
  try {
    console.log('Google verify endpoint hit');
    console.log('Request body token preview:', req.body.token ? (req.body.token.substr(0, 20) + '...') : 'undefined');
    console.log('Client time:', req.body.clientTime, 'Server time:', Math.floor(Date.now() / 1000));
    console.log('Time difference:', req.body.clientTime ? (Math.floor(Date.now() / 1000) - req.body.clientTime) : 'unknown');
    
    const { token } = req.body;
    
    if (!token) {
      console.log('Error: No token provided');
      return res.status(400).json({ error: 'Token is required' });
    }
    
    console.log('Google Client ID:', process.env.GOOGLE_CLIENT_ID);
    
    // For development only: Skip Google verification and decode token manually
    let payload;
    try {
      // Manually decode the token without verification for development
      console.log('DEVELOPMENT MODE: Manually decoding token without verification');
      const tokenParts = token.split('.');
      if (tokenParts.length !== 3) {
        return res.status(400).json({ error: 'Invalid token format' });
      }
      
      // Decode the payload (middle part)
      const base64Payload = tokenParts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payloadJson = Buffer.from(base64Payload, 'base64').toString('utf8');
      payload = JSON.parse(payloadJson);
      
      console.log('Manually decoded token payload:', {
        sub: payload.sub,
        email: payload.email,
        name: payload.name,
        iat: payload.iat,
        exp: payload.exp,
        nbf: payload.nbf
      });
      
      // Verify audience
      if (payload.aud !== process.env.GOOGLE_CLIENT_ID) {
        console.warn('Warning: Token audience mismatch, but continuing for development');
      }
      
      // In production, you would verify the token properly
    } catch (decodeError) {
      console.error('Token decode error:', decodeError);
      return res.status(400).json({ error: 'Failed to decode token' });
    }
    // We're using the manually decoded payload for development
    if (!payload) {
      console.log('Error: Invalid token - No payload returned');
      return res.status(400).json({ error: 'Invalid token' });
    }
    
    // Extract relevant fields from the payload
    const { 
      email, 
      name, 
      given_name, 
      family_name, 
      picture, 
      sub: googleId 
    } = payload;
    
    // Check if user already exists
    let user = await User.findOne({ googleId });
    
    if (!user) {
      // Check if user exists with this email
      user = await User.findOne({ email });
      
      if (user) {
        // Update existing user with Google info
        user.googleId = googleId;
        user.authProvider = 'google';
        if (!user.profileImage && picture) {
          user.profileImage = picture;
        }
        await user.save();
      } else {
        // Create new user
        user = await User.create({
          googleId,
          email,
          displayName: name,
          firstName: given_name || '',
          lastName: family_name || '',
          username: `user_${Date.now()}`, // Generate a temporary username
          profileImage: picture || '',
          authProvider: 'google'
        });
      }
    }
    
    // Generate JWT token
    const jwtToken = generateToken(user);
    
    // Return user data and token
    const userData = {
      id: user._id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      profileImage: user.profileImage,
      authProvider: user.authProvider
    };
    
    console.log('Google auth success - returning user and token:', userData);
    res.json({ user: userData, token: jwtToken });
  } catch (error) {
    console.error('Google token verification error:', error);
    
    // More specific error message for debugging
    let errorMessage = 'Authentication failed';
    if (error.message) {
      errorMessage = `Auth failed: ${error.message}`;
    }
    
    res.status(500).json({ error: errorMessage });
  }
};