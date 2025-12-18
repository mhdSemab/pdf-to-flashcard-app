import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getDocumentContent } from '../../services/api';
import { ensureTokenInHeaders } from '../../utils/auth';
import { useAuth } from '../../contexts/AuthContext';

const PDFPreview = ({ document }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const { isAuthenticated } = useAuth();

  // Ensure token is in headers when component mounts
  useEffect(() => {
    ensureTokenInHeaders();
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="error-container">
        <h3>Authentication Required</h3>
        <p>Please log in to view this document</p>
        <Link to="/login" className="button-primary">Log In</Link>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="loading-container">
        <p>No document to preview</p>
      </div>
    );
  }

  // Extract content from the document
  const content = document.content?.text || '';
  
  // Handle pagination
  const totalPages = document.content?.numPages || 1;
  const pagesArray = content.split('\f').filter(page => page.trim()); // Form feed character often separates pages
  
  const pageCount = Math.max(totalPages, pagesArray.length);

  return (
    <div className="pdf-preview">
      <h2>Document Preview: {document.title}</h2>
      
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
        {pagesArray.length > 0 ? (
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
    </div>
  );
};

export default PDFPreview;