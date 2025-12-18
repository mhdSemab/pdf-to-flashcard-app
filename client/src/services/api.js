import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_URL,
  timeout: 300000, // 5 minutes timeout for local model processing
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add a request interceptor to include auth token
api.interceptors.request.use(
  (config) => {
    console.log('API request interceptor', config.url);
    const token = localStorage.getItem('token');
    if (token) {
      // Ensure we preserve the Content-Type header
      config.headers = {
        ...config.headers,
        'Authorization': `Bearer ${token}`
      };
      console.log('Added auth token to request');
    } else {
      console.log('No auth token found in localStorage');
    }
    return config;
  },
  (error) => {
    console.error('Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Add a response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token and redirect to login on auth errors
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const registerUser = async (userData) => {
  try {
    const response = await api.post('/api/auth/register', userData);
    return response.data;
  } catch (error) {
    console.error('Registration error:', error);
    throw error;
  }
};

export const loginUser = async (credentials) => {
  try {
    const response = await api.post('/api/auth/login', credentials);
    return response.data;
  } catch (error) {
    console.error('Login error:', error);
    throw error;
  }
};

export const verifyGoogleToken = async (token) => {
  try {
    const response = await api.post('/api/auth/google/verify', { token });
    return response.data;
  } catch (error) {
    console.error('Google verification error:', error);
    throw error;
  }
};

export const getCurrentUser = async () => {
  try {
    const response = await api.get('/api/auth/me');
    return response.data;
  } catch (error) {
    console.error('Get current user error:', error);
    throw error;
  }
};

// Document APIs
export const uploadPDF = async (file) => {
  try {
    const formData = new FormData();
    formData.append('pdf', file);
    
    const response = await api.post('/api/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    
    return response.data;
  } catch (error) {
    console.error('Error uploading PDF:', error);
    throw error;
  }
};

// Get all documents for the current user
export const getUserDocuments = async () => {
  try {
    const response = await api.get('/api/documents/user');
    return response.data;
  } catch (error) {
    console.error('Error getting user documents:', error);
    throw error;
  }
};

export const getDocumentStatus = async (documentId) => {
  try {
    const response = await api.get(`/api/documents/${documentId}/status`);
    return response.data;
  } catch (error) {
    console.error('Error getting document status:', error);
    throw error;
  }
};

export const getDocumentContent = async (documentId) => {
  try {
    const response = await api.get(`/api/documents/${documentId}/content`);
    return response.data;
  } catch (error) {
    console.error('Error getting document content:', error);
    throw error;
  }
};

// Flashcard APIs
export const getDocumentFlashcards = async (documentId) => {
  try {
    const response = await api.get(`/api/flashcards/document/${documentId}`);
    return response.data;
  } catch (error) {
    console.error('Error getting document flashcards:', error);
    throw error;
  }
};

export const generateFlashcards = async (documentId, method = 'hybrid') => {
  try {
    const response = await api.post(`/api/flashcards/generate/${documentId}`, { method });
    return response.data;
  } catch (error) {
    console.error('Error generating flashcards:', error);
    throw error;
  }
};

export const generateAIFlashcards = async (documentId) => {
  try {
    const response = await api.post(`/api/flashcards/generate-ai/${documentId}`);
    return response.data;
  } catch (error) {
    console.error('Error generating AI flashcards:', error);
    throw error;
  }
};

export const createFlashcard = async (flashcardData) => {
  try {
    const response = await api.post('/api/flashcards', flashcardData);
    return response.data;
  } catch (error) {
    console.error('Error creating flashcard:', error);
    throw error;
  }
};

export const updateFlashcard = async (flashcardId, flashcardData) => {
  try {
    const response = await api.put(`/api/flashcards/${flashcardId}`, flashcardData);
    return response.data;
  } catch (error) {
    console.error('Error updating flashcard:', error);
    throw error;
  }
};

export const deleteFlashcard = async (flashcardId) => {
  try {
    const response = await api.delete(`/api/flashcards/${flashcardId}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting flashcard:', error);
    throw error;
  }
};

export default api; 
