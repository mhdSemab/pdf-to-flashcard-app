// src/components/flashcards/FlashcardList.jsx
import React, { useState, useEffect } from 'react';
import { getDocumentFlashcards, deleteFlashcard } from '../../services/api';
import FlashcardItem from './FlashcardItem';

const FlashcardList = ({ documentId }) => {
  const [flashcards, setFlashcards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  useEffect(() => {
    const fetchFlashcards = async () => {
      try {
        const response = await getDocumentFlashcards(documentId);
        setFlashcards(response);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching flashcards:', error);
        setError('Failed to fetch flashcards');
        setLoading(false);
      }
    };
    
    fetchFlashcards();
  }, [documentId]);
  
  const handleEdit = (flashcard) => {
    // Implement edit functionality (can be expanded later)
    console.log('Edit flashcard:', flashcard);
  };
  
  const handleDelete = async (flashcardId) => {
    try {
      await deleteFlashcard(flashcardId);
      setFlashcards(flashcards.filter(card => card._id !== flashcardId));
    } catch (error) {
      console.error('Error deleting flashcard:', error);
      setError('Failed to delete flashcard');
    }
  };
  
  if (loading) {
    return <div className="loading">Loading flashcards...</div>;
  }
  
  if (error) {
    return <div className="error">{error}</div>;
  }
  
  if (flashcards.length === 0) {
    return <div className="no-flashcards">No flashcards available</div>;
  }
  
  return (
    <div className="flashcard-list">
      {flashcards.map(flashcard => (
        <FlashcardItem
          key={flashcard._id}
          flashcard={flashcard}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      ))}
    </div>
  );
};

export default FlashcardList;