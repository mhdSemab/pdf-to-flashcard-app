// server/middleware/auth.js
const jwt = require('jsonwebtoken');

exports.requireAuth = (req, res, next) => {
  try {
    console.log('Auth middleware checking authentication');
    // Get token from header
    const authHeader = req.header('Authorization');
    console.log('Auth header:', authHeader ? `${authHeader.substring(0, 15)}...` : 'undefined');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('Auth failed: No Bearer token found in Authorization header');
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    const token = authHeader.split(' ')[1];
    
    if (!token) {
      console.log('Auth failed: Empty token after Bearer prefix');
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Verify token
    console.log('Verifying token with secret:', process.env.JWT_SECRET ? 'Secret is set' : 'SECRET NOT SET!');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Add user to request object
    req.user = decoded;
    console.log('Auth successful for user ID:', decoded.id);
    
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({ error: 'Authentication invalid' });
  }
};