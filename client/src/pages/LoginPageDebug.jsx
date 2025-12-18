// client/src/pages/LoginPageDebug.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { jwtDecode } from 'jwt-decode';

const LoginPage = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [formError, setFormError] = useState('');
  const { login, handleGoogleSuccess, isAuthenticated, error } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Check for token in URL (from Google OAuth redirect)
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const token = searchParams.get('token');
    
    if (token) {
      console.log('Found token in URL params');
      handleGoogleSuccess(token);
      // Clear the URL params
      navigate('/login', { replace: true });
    }
  }, [location, navigate, handleGoogleSuccess]);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    
    // Basic validation
    if (!formData.email || !formData.password) {
      setFormError('Please fill in all fields');
      return;
    }
    
    try {
      const result = await login(formData.email, formData.password);
      if (!result.success) {
        setFormError(result.error);
      }
    } catch (err) {
      console.error('Login error:', err);
      setFormError('Login failed: ' + (err.message || 'Unknown error'));
    }
  };

  // Google login success handler
  const onGoogleSuccess = (credentialResponse) => {
    console.log('Google credential response:', credentialResponse);
    
    // For client-side verification only, server will verify the token
    try {
      const decoded = jwtDecode(credentialResponse.credential);
      console.log('Google login decoded token:', decoded);
      
      // Send the token to your backend to verify and complete the login
      console.log('Sending token to backend (first few chars):', 
        credentialResponse.credential.substr(0, 20) + '...');
      
      fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3001'}/api/auth/google/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ 
          token: credentialResponse.credential,
          // Include client time for debugging
          clientTime: Math.floor(Date.now() / 1000)
        })
      })
      .then(res => {
        console.log('Google verify response status:', res.status);
        return res.json();
      })
      .then(data => {
        console.log('Google verify response data:', data);
        if (data.token) {
          handleGoogleSuccess(data.token);
        } else {
          setFormError(data.error || 'Google login failed');
        }
      })
      .catch(err => {
        console.error('Google verification fetch error:', err);
        setFormError('Google login failed: ' + (err.message || 'Unknown error'));
      });
    } catch (err) {
      console.error('Error decoding Google token:', err);
      setFormError('Failed to process Google login response');
    }
  };

  const onGoogleError = (error) => {
    console.error('Google sign-in error:', error);
    setFormError('Google login failed: ' + (error?.details || error?.message || 'Unknown error'));
  };
  
  console.log('REACT_APP_GOOGLE_CLIENT_ID:', process.env.REACT_APP_GOOGLE_CLIENT_ID);

  return (
    <div className="flex justify-center items-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-6">Log In</h1>
        
        {(formError || error) && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {formError || error}
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your email"
            />
          </div>
          
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your password"
            />
          </div>
          
          <button
            type="submit"
            className="w-full bg-blue-500 text-white py-2 px-4 rounded-md hover:bg-blue-600 transition duration-300"
          >
            Log In
          </button>
        </form>
        
        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">Or continue with</span>
            </div>
          </div>
          
          <div className="mt-6">
            <GoogleOAuthProvider clientId={process.env.REACT_APP_GOOGLE_CLIENT_ID || ''}>
              <div className="flex justify-center">
                <GoogleLogin
                  onSuccess={onGoogleSuccess}
                  onError={onGoogleError}
                  size="large"
                  width="100%"
                  text="signin_with"
                  shape="rectangular"
                  useOneTap={false}
                />
              </div>
            </GoogleOAuthProvider>
          </div>
        </div>
        
        <p className="mt-6 text-center text-sm text-gray-600">
          Don't have an account?{' '}
          <Link to="/register" className="text-blue-500 hover:text-blue-700 font-medium">
            Register
          </Link>
        </p>

        <div className="mt-4 text-xs text-gray-500">
          <p>Client ID: {process.env.REACT_APP_GOOGLE_CLIENT_ID ? `${process.env.REACT_APP_GOOGLE_CLIENT_ID.substring(0, 10)}...` : 'Not set'}</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;