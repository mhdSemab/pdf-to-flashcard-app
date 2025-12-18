// server/routes/auth.js
const express = require('express');
const passport = require('passport');
const authController = require('../controllers/authController');
const googleAuthController = require('../controllers/googleAuthController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Register route
router.post('/register', authController.register);

// Login route
router.post('/login', authController.login);

// Google OAuth routes
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/api/auth/failure' }),
  authController.googleCallback
);

// Google token verification (for client-side Google login)
router.post('/google/verify', googleAuthController.verifyGoogleToken);

// Auth failure route
router.get('/failure', (req, res) => {
  res.status(401).json({ error: 'Authentication failed' });
});

// Get current user profile (protected route)
router.get('/me', requireAuth, authController.getCurrentUser);

module.exports = router;