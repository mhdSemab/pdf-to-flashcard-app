// src/components/flashcards/FlashcardViewerFixed.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getDocumentFlashcards } from '../../services/api';
import { ensureTokenInHeaders } from '../../utils/auth';
import { useAuth } from '../../contexts/AuthContext';

const FlashcardViewer = ({ documentId }) => {
  const [flashcards, setFlashcards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { isAuthenticated } = useAuth();
  
  useEffect(() => {
    // Ensure token is set in headers
    ensureTokenInHeaders();
    
    const fetchFlashcards = async () => {
      if (!isAuthenticated) {
        setError('You must be logged in to view flashcards');
        setLoading(false);
        return;
      }
      
      try {
        setLoading(true);
        setError('');
        
        console.log('Fetching flashcards for document:', documentId);
        const response = await getDocumentFlashcards(documentId);
        console.log('Flashcards response:', response);
        
        if (response.flashcards && response.flashcards.length > 0) {
          setFlashcards(response.flashcards);
        } else {
          setError('No flashcards found for this document');
        }
      } catch (err) {
        console.error('Error fetching flashcards:', err);
        if (err.response?.status === 401) {
          setError('Authentication required. Please log in to view flashcards.');
        } else {
          setError('Failed to load flashcards: ' + (err.response?.data?.error || err.message));
        }
      } finally {
        setLoading(false);
      }
    };
    
    if (documentId) {
      fetchFlashcards();
    }
  }, [documentId, isAuthenticated]);
  
  const handleNext = () => {
    if (currentIndex < flashcards.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setFlipped(false);
    }
  };
  
  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setFlipped(false);
    }
  };
  
  const handleFlip = () => {
    setFlipped(!flipped);
  };
  
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading flashcards...</p>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return (
      <div className="error-container">
        <h3>Authentication Required</h3>
        <p>Please log in to view flashcards</p>
        <Link to="/login" className="button-primary">Log In</Link>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="error-container">
        <h3>Error</h3>
        <p>{error}</p>
        <Link to="/upload" className="button-secondary">Upload a Document</Link>
      </div>
    );
  }
  
  if (flashcards.length === 0) {
    return (
      <div className="no-flashcards-container">
        <h3>No Flashcards</h3>
        <p>No flashcards have been generated for this document yet.</p>
        <button className="button-primary" onClick={() => window.location.reload()}>
          Refresh
        </button>
      </div>
    );
  }
  
  const currentFlashcard = flashcards[currentIndex];
  
  return (
    <div className="flashcard-viewer">
      <div className="flashcard-count">
        Card {currentIndex + 1} of {flashcards.length}
      </div>
      
      <div className="flashcard" onClick={handleFlip}>
        <div className={`flashcard-inner ${flipped ? 'flipped' : ''}`}>
          <div className="flashcard-front">
            <h3>Question</h3>
            <p>{currentFlashcard.question}</p>
            <div className="flashcard-hint">Click to reveal answer</div>
          </div>
          <div className="flashcard-back">
            <h3>Answer</h3>
            <p>{currentFlashcard.answer}</p>
            <div className="source-info">
              {currentFlashcard.sourcePageNumber && (
                <small>Source: Page {currentFlashcard.sourcePageNumber}</small>
              )}
            </div>
          </div>
        </div>
      </div>
      
      <div className="flashcard-navigation">
        <button 
          className="button-secondary" 
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          Previous
        </button>
        <button 
          className="button-primary" 
          onClick={handleNext}
          disabled={currentIndex === flashcards.length - 1}
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default FlashcardViewer;