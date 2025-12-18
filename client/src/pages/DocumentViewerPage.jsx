// src/pages/DocumentViewerPage.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ensureTokenInHeaders } from '../utils/auth';
import { getDocumentContent } from '../services/api';

const DocumentViewerPage = () => {
  const { id } = useParams();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const loadDocument = async () => {
      try {
        setLoading(true);
        // Ensure the auth token is in the headers
        ensureTokenInHeaders();
        
        console.log('Loading document with ID:', id);
        const documentData = await getDocumentContent(id);
        console.log('Document loaded:', documentData);
        setDocument(documentData);
        setError(null);
      } catch (err) {
        console.error('Error loading document:', err);
        setError(err.message || 'Failed to load document');
      } finally {
        setLoading(false);
      }
    };

    loadDocument();
  }, [id, isAuthenticated, navigate]);

  if (!isAuthenticated) {
    return (
      <div className="error-container">
        <h3>Authentication Required</h3>
        <p>Please log in to view this document</p>
        <Link to="/login" className="button-primary">Log In</Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading document...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <h3>Error</h3>
        <p>{error}</p>
        <Link to="/upload" className="button-primary">Upload Another Document</Link>
      </div>
    );
  }

  if (!document || !document.content) {
    return (
      <div className="error-container">
        <h3>Document Not Found</h3>
        <p>The document could not be loaded or has no content.</p>
        <Link to="/upload" className="button-primary">Upload Another Document</Link>
      </div>
    );
  }

  // Extract content from the document
  const content = document.content?.text || '';
  
  // Handle pagination
  const totalPages = document.content?.numPages || 1;
  const pagesArray = content.split('\f').filter(page => page.trim()); // Form feed character often separates pages
  
  const pageCount = Math.max(totalPages, pagesArray.length || 1);

  return (
    <div className="container">
      <h1 className="page-title">Document Viewer: {document.title}</h1>
      
      <div className="document-info">
        <p><strong>Pages:</strong> {pageCount}</p>
      </div>
      
      <div className="pagination-controls">
        <button 
          className="button-secondary"
          disabled={currentPage === 1} 
          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}>
          Previous Page
        </button>
        <span className="page-indicator">Page {currentPage} of {pageCount}</span>
        <button 
          className="button-primary"
          disabled={currentPage === pageCount} 
          onClick={() => setCurrentPage(prev => Math.min(prev + 1, pageCount))}>
          Next Page
        </button>
      </div>
      
      <div className="content-display">
        {pagesArray && pagesArray.length > 0 ? (
          <div className="page-content">
            {pagesArray[currentPage - 1].split('\n').map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        ) : (
          <div className="pdf-empty">
            <p>No text content found in this document.</p>
          </div>
        )}
      </div>
      
      <div className="action-buttons">
        <Link to="/upload" className="button-secondary">
          Upload Another Document
        </Link>
        <Link to={`/documents/${id}`} className="button-primary">
          Generate Flashcards
        </Link>
      </div>
    </div>
  );
};

export default DocumentViewerPage;