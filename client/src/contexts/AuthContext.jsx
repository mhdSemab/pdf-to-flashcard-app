// client/src/contexts/AuthContext.jsx
import React, { createContext, useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  // Check if there's an existing token when the app starts
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          setLoading(false);
          return;
        }

        // Set the token on the API instance
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

        // Fetch current user
        const response = await api.get('/api/auth/me');
        setUser(response.data.user);
        setError(null);
      } catch (err) {
        // Handle invalid or expired token
        localStorage.removeItem('token');
        delete api.defaults.headers.common['Authorization'];
        setError('Authentication session expired');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Register with email and password
  const register = async (userData) => {
    try {
      setLoading(true);
      const response = await api.post('/api/auth/register', userData);
      const { token, user } = response.data;
      
      // Save token and user data
      localStorage.setItem('token', token);
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setUser(user);
      setError(null);
      navigate('/');
      return { success: true };
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
      return { success: false, error: err.response?.data?.error || 'Registration failed' };
    } finally {
      setLoading(false);
    }
  };

  // Login with email and password
  const login = async (email, password) => {
    try {
      setLoading(true);
      const response = await api.post('/api/auth/login', { email, password });
      const { token, user } = response.data;
      
      // Save token and user data
      localStorage.setItem('token', token);
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setUser(user);
      setError(null);
      navigate('/');
      return { success: true };
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
      return { success: false, error: err.response?.data?.error || 'Login failed' };
    } finally {
      setLoading(false);
    }
  };

  // Handle Google login success
  const handleGoogleSuccess = (token) => {
    try {
      // Save token
      localStorage.setItem('token', token);
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      // Fetch user data
      fetchUserData();
      navigate('/');
    } catch (err) {
      setError('Google login failed');
    }
  };

  // Fetch user data using the current token
  const fetchUserData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/auth/me');
      setUser(response.data.user);
      setError(null);
    } catch (err) {
      setError('Failed to fetch user data');
      logout();
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem('token');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
    navigate('/login');
  };

  const value = {
    user,
    loading,
    error,
    register,
    login,
    logout,
    handleGoogleSuccess,
    fetchUserData,
    isAuthenticated: !!user
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
