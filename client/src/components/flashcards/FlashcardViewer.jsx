import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getDocumentFlashcards, generateFlashcards, generateAIFlashcards } from '../../services/api';
import { ensureTokenInHeaders } from '../../utils/auth';
import { useAuth } from '../../contexts/AuthContext';

const FlashcardViewer = ({ documentId }) => {
  const [flashcards, setFlashcards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generationMethod, setGenerationMethod] = useState('hybrid');
  const { isAuthenticated } = useAuth();
  
  // Remove debug log in production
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
        
        // Handle different response formats
        if (Array.isArray(response)) {
          // If response is already an array
          setFlashcards(response);
        } else if (response.flashcards && Array.isArray(response.flashcards)) {
          // If response has a flashcards property that's an array
          setFlashcards(response.flashcards);
        } else {
          console.error('Unexpected flashcards response format:', response);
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
      <div className="card p-8 max-w-xl mx-auto my-8 text-center">
        <div className="loading-spinner"></div>
        <p className="text-secondary-600 mt-4">Loading flashcards...</p>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return (
      <div className="card p-8 max-w-xl mx-auto my-8 border-l-4 border-red-500">
        <h3 className="text-xl font-medium text-secondary-900 mb-2">Authentication Required</h3>
        <p className="text-secondary-600 mb-4">Please log in to view flashcards</p>
        <Link to="/login" className="btn-primary">Log In</Link>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="card p-8 max-w-xl mx-auto my-8 border-l-4 border-red-500">
        <h3 className="text-xl font-medium text-secondary-900 mb-2">Error</h3>
        <p className="text-secondary-600 mb-4">{error}</p>
        <button 
          className="btn-primary"
          onClick={() => window.location.reload()}
        >
          Retry
        </button>
      </div>
    );
  }
  
  const handleGenerateFlashcards = async (method = 'hybrid') => {
    try {
      setGenerating(true);
      setError('');
      console.log(`Generating flashcards for document: ${documentId} using method: ${method}`);
      
      const result = await generateFlashcards(documentId, method);
      
      if (result.flashcards && Array.isArray(result.flashcards)) {
        setFlashcards(result.flashcards);
      } else if (Array.isArray(result)) {
        setFlashcards(result);
      } else {
        console.error('Unexpected flashcard generation response:', result);
        setError('Failed to generate flashcards: Unexpected response format');
      }
    } catch (err) {
      console.error(`Error generating ${method} flashcards:`, err);
      setError(`Failed to generate ${method} flashcards: ` + (err.response?.data?.error || err.message));
    } finally {
      setGenerating(false);
    }
  };

  if (generating) {
    return (
      <div className="card p-8 max-w-xl mx-auto my-8 text-center border-l-4 border-primary-500">
        <div className="loading-spinner"></div>
        <p className="text-secondary-600 mt-4">Generating flashcards...</p>
        <p className="text-sm text-secondary-500 mt-2">This may take a moment depending on document size</p>
      </div>
    );
  }
  
  const handleAIGeneration = async () => {
    try {
      setGenerating(true);
      setError('');
      console.log('Generating flashcards with AI for document:', documentId);
      
      const result = await generateAIFlashcards(documentId);
      
      if (result.flashcards && Array.isArray(result.flashcards)) {
        setFlashcards(result.flashcards);
      } else {
        console.error('Unexpected AI flashcard generation response:', result);
        setError('Failed to generate AI flashcards: Unexpected response format');
      }
    } catch (err) {
      console.error('Error generating AI flashcards:', err);
      setError('Failed to generate AI flashcards: ' + (err.response?.data?.error || err.message));
    } finally {
      setGenerating(false);
    }
  };
  
  if (flashcards.length === 0) {
    return (
      <div className="card p-8 max-w-xl mx-auto my-8 border-l-4 border-secondary-500">
        <h3 className="text-xl font-medium text-secondary-900 mb-4">No Flashcards Found</h3>
        <p className="text-secondary-600 mb-6">No flashcards have been generated for this document yet. Generate some now!</p>
        
        <div className="mb-6">
          <label className="label mb-2">Generation Method:</label>
          <select 
            value={generationMethod}
            onChange={(e) => setGenerationMethod(e.target.value)}
            className="input w-full max-w-md mx-auto"
            disabled={generating}
          >
            <option value="hybrid">Hybrid (AI + Rule-based)</option>
            <option value="ai">AI Only</option>
            <option value="rule-based">Rule-based Only</option>
          </select>
          <p className="text-xs text-secondary-500 mt-2 max-w-md mx-auto text-left">
            {generationMethod === 'hybrid' 
              ? 'Recommended: Combines AI understanding with pattern matching for best results'
              : generationMethod === 'ai' 
                ? 'Uses AI to create high-quality, context-aware flashcards' 
                : 'Uses pattern matching to quickly extract key terms and definitions'}
          </p>
        </div>
        
        <div className="flex justify-center">
          {generationMethod === 'ai' ? (
            <button 
              className="btn-primary flex items-center"
              onClick={handleAIGeneration}
              disabled={generating}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
              </svg>
              Generate AI Flashcards
            </button>
          ) : (
            <button 
              className="btn-primary flex items-center"
              onClick={() => handleGenerateFlashcards(generationMethod)}
              disabled={generating}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
              </svg>
              Generate {generationMethod === 'hybrid' ? 'Hybrid' : 'Rule-based'} Flashcards
            </button>
          )}
        </div>
        
        {generating && (
          <div className="mt-6 flex flex-col items-center">
            <div className="w-8 h-8 border-4 border-secondary-200 border-t-primary-500 rounded-full animate-spin"></div>
            <p className="text-sm text-secondary-600 mt-2">Generating flashcards using {generationMethod} method...</p>
          </div>
        )}
      </div>
    );
  }
  
  // Get the current flashcard
  const currentFlashcard = flashcards[currentIndex];
  
  // Determine card style based on type
  const getTypeStyles = () => {
    switch(currentFlashcard.type) {
      case 'cloze':
        return {
          front: 'bg-secondary-50 border-l-4 border-secondary-500',
          back: 'bg-secondary-700 text-white',
          badge: 'bg-secondary-500 text-white'
        };
      case 'definition':
        return {
          front: 'bg-primary-50 border-l-4 border-primary-500',
          back: 'bg-primary-700 text-white',
          badge: 'bg-primary-500 text-white'
        };
      default:
        return {
          front: 'bg-accent-50 border-l-4 border-accent-500',
          back: 'bg-accent-700 text-white',
          badge: 'bg-accent-500 text-white'
        };
    }
  };
  
  const typeStyles = getTypeStyles();
  
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-4 text-center">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-secondary-100 text-secondary-800">
          Card {currentIndex + 1} of {flashcards.length}
        </span>
      </div>
      
      {/* Flashcard */}
      <div 
        className="h-[350px] mb-8 cursor-pointer flip-card"
        onClick={handleFlip}
      >
        <div className={`flip-card-inner shadow-card rounded-lg overflow-hidden ${flipped ? 'flipped' : ''}`}>
          {/* Front of card */}
          <div className={`flip-card-front rounded-lg flex flex-col p-8 ${typeStyles.front}`}>
            <span className={`text-xs uppercase tracking-wider font-bold px-2 py-1 rounded-full self-start ${typeStyles.badge}`}>
              {currentFlashcard.type}
            </span>
            
            <div className="flex-grow flex flex-col justify-center items-center mt-4">
              <p className="text-xl font-medium text-secondary-900 text-center">{currentFlashcard.question}</p>
            </div>
            
            <div className="text-center text-sm text-secondary-500 mt-4">
              Click to flip
            </div>
          </div>
          
          {/* Back of card */}
          <div className={`flip-card-back rounded-lg flex flex-col p-8 ${typeStyles.back}`}>
            <h3 className="text-lg font-medium mb-6 text-white">Answer</h3>
            
            <div className="flex-grow overflow-y-auto pr-2">
              <p className="text-lg">{currentFlashcard.answer}</p>
            </div>
            
            <div className="mt-6 text-xs opacity-70">
              {currentFlashcard.sourcePageNumber && (
                <div>Source: Page {currentFlashcard.sourcePageNumber}</div>
              )}
              {currentFlashcard.sourceText && !currentFlashcard.sourcePageNumber && (
                <div className="truncate max-w-md">
                  Source: {currentFlashcard.sourceText.substring(0, 100)}
                  {currentFlashcard.sourceText.length > 100 ? '...' : ''}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Navigation */}
      <div className="flex justify-between items-center">
        <button 
          className="btn-secondary flex items-center"
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          Previous
        </button>
        
        <button 
          className="btn-primary mx-2 min-w-[120px]" 
          onClick={handleFlip}
        >
          {flipped ? 'Show Question' : 'Show Answer'}
        </button>
        
        <button 
          className="btn-secondary flex items-center"
          onClick={handleNext}
          disabled={currentIndex === flashcards.length - 1}
        >
          Next
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 ml-1" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default FlashcardViewer;