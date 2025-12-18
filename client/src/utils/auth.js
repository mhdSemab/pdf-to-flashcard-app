// client/src/utils/auth.js
import api from '../services/api';

/**
 * Ensures the authentication token is properly set in API headers
 * @returns {boolean} True if token was found and set, false otherwise
 */
export const ensureTokenInHeaders = () => {
  const token = localStorage.getItem('token');
  
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    console.log('Auth token found and set in API headers');
    return true;
  } 
  
  console.warn('No auth token found in localStorage');
  return false;
};

/**
 * Extract user data from JWT token
 * @returns {Object|null} User data or null if no valid token found
 */
export const getUserFromToken = () => {
  const token = localStorage.getItem('token');
  
  if (!token) return null;
  
  try {
    // Basic JWT structure is header.payload.signature
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
};