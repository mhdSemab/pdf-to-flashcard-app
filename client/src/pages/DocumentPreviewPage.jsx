import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getDocumentContent, getDocumentStatus } from '../services/api';
import PDFPreview from '../components/pdf/PDFPreview';
import FlashcardViewer from '../components/flashcards/FlashcardViewer';

const DocumentPreviewPage = () => {
  const { id } = useParams();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('preview');

  useEffect(() => {
    const checkDocumentStatus = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Check document status first
        const statusResponse = await getDocumentStatus(id);
        
        if (statusResponse.status === 'completed') {
          // If completed, get content
          const contentResponse = await getDocumentContent(id);
          setDocument(contentResponse);
        } else if (statusResponse.status === 'processing' || statusResponse.status === 'pending') {
          // If still processing, set document with status info
          setDocument({
            ...statusResponse,
            isProcessing: true
          });
          
          // Check again in 5 seconds
          setTimeout(() => checkDocumentStatus(), 5000);
        } else {
          // If failed
          setError('Document processing failed');
        }
      } catch (err) {
        console.error('Error fetching document:', err);
        if (err.response?.status === 401) {
          setError('Authentication required. Please log in to view this document.');
        } else {
          setError(err.response?.data?.error || err.message);
        }
      } finally {
        setLoading(false);
      }
    };
    
    if (id) {
      checkDocumentStatus();
    }
  }, [id]);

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
        <Link to="/upload" className="button-primary">
          Upload Another Document
        </Link>
      </div>
    );
  }

  if (document?.isProcessing) {
    return (
      <div className="processing-container">
        <div className="loading-spinner"></div>
        <h3>Processing Document</h3>
        <p>Your document is being processed. This may take a few moments.</p>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 className="page-title">{document?.title || 'Document Preview'}</h1>
      
      {/* Tab Navigation */}
      <div className="preview-tabs">
        <button 
          className={`tab-button ${activeTab === 'preview' ? 'active' : ''}`}
          onClick={() => setActiveTab('preview')}
        >
          Document Preview
        </button>
        <button 
          className={`tab-button ${activeTab === 'flashcards' ? 'active' : ''}`}
          onClick={() => setActiveTab('flashcards')}
        >
          Flashcards
        </button>
      </div>
      
      {/* Tab Content */}
      <div className="tab-content">
        {activeTab === 'preview' && (
          <PDFPreview document={document} />
        )}
        
        {activeTab === 'flashcards' && (
          <FlashcardViewer documentId={id} />
        )}
      </div>
      
      <div className="action-buttons">
        <Link to="/upload" className="button-secondary">
          Upload Another Document
        </Link>
        <Link to="/flashcards" className="button-primary">
          View All Flashcards
        </Link>
      </div>
    </div>
  );
};

export default DocumentPreviewPage;