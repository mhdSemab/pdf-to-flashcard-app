// src/pages/FlashcardsPage.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ensureTokenInHeaders } from '../utils/auth';
import { getUserDocuments } from '../services/api';
import FlashcardList from '../components/flashcards/FlashcardList';

const FlashcardsPage = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { isAuthenticated } = useAuth();
  
  useEffect(() => {
    // Ensure token is in headers
    ensureTokenInHeaders();
    
    const fetchUserDocuments = async () => {
      if (!isAuthenticated) {
        setError('You must be logged in to view flashcards');
        setLoading(false);
        return;
      }
      
      try {
        // Get all documents for the current user
        const userDocuments = await getUserDocuments();
        console.log('User documents:', userDocuments);
        setDocuments(userDocuments || []);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching documents:', err);
        setError('Failed to load documents: ' + (err.response?.data?.error || err.message));
        setLoading(false);
      }
    };
    
    fetchUserDocuments();
  }, [isAuthenticated]);
  
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading your flashcards...</p>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return (
      <div className="error-container">
        <h3>Authentication Required</h3>
        <p>Please log in to view your flashcards</p>
        <Link to="/login" className="button-primary">Log In</Link>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="error-container">
        <h3>Error</h3>
        <p>{error}</p>
      </div>
    );
  }
  
  return (
    <div className="container">
      <h1 className="page-title">My Flashcards</h1>
      
      {documents.length === 0 ? (
        <div className="empty-state">
          <h3>No Flashcards Yet</h3>
          <p>You haven't created any flashcards yet. Upload a document to get started!</p>
          <Link to="/upload" className="button-primary">Upload Document</Link>
        </div>
      ) : (
        <div className="documents-list">
          {documents.map(doc => (
            <div key={doc._id} className="document-card">
              <h3>{doc.title}</h3>
              <p>Created: {new Date(doc.createdAt).toLocaleDateString()}</p>
              <Link 
                to={`/documents/${doc._id}?tab=flashcards`} 
                className="button-primary"
              >
                View Flashcards
              </Link>
            </div>
          ))}
        </div>
      )}
      
      <div className="action-footer">
        <Link to="/upload" className="button-secondary">Upload New Document</Link>
      </div>
    </div>
  );
};

export default FlashcardsPage;