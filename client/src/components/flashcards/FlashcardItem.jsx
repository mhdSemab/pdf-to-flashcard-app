// src/components/flashcards/FlashcardItem.jsx
import React, { useState } from 'react';

const FlashcardItem = ({ flashcard, onEdit, onDelete }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  
  // Determine card style based on type
  const getTypeStyles = () => {
    switch(flashcard.type) {
      case 'cloze':
        return {
          front: 'bg-secondary-50 text-secondary-900 border-l-4 border-secondary-500',
          back: 'bg-secondary-700 text-white',
          label: 'text-secondary-600'
        };
      case 'definition':
        return {
          front: 'bg-primary-50 text-primary-900 border-l-4 border-primary-500',
          back: 'bg-primary-700 text-white',
          label: 'text-primary-600'
        };
      default:
        return {
          front: 'bg-accent-50 text-accent-900 border-l-4 border-accent-500',
          back: 'bg-accent-700 text-white',
          label: 'text-accent-600'
        };
    }
  };
  
  const typeStyles = getTypeStyles();
  
  return (
    <div 
      className="h-[300px] my-8 cursor-pointer perspective-1000"
      onClick={() => setIsFlipped(!isFlipped)}
    >
      <div className={`relative w-full h-full text-center transition-transform duration-500 preserve-3d shadow-card rounded-lg ${isFlipped ? 'rotate-y-180' : ''}`}>
        {/* Front of card */}
        <div className={`absolute w-full h-full backface-hidden rounded-lg flex flex-col justify-center items-center p-6 ${typeStyles.front}`}>
          <p className="text-lg font-medium mb-4">{flashcard.question}</p>
          <span className="absolute bottom-4 text-xs uppercase tracking-wider font-semibold px-2 py-1 rounded-full bg-white bg-opacity-50 ${typeStyles.label}">
            {flashcard.type}
          </span>
          <div className="absolute bottom-4 right-4 text-xs opacity-50">Click to flip</div>
        </div>
        
        {/* Back of card */}
        <div className={`absolute w-full h-full backface-hidden rounded-lg flex flex-col justify-center items-center p-6 ${typeStyles.back} rotate-y-180`}>
          <p className="text-md mb-8 overflow-y-auto max-h-[180px] scrollbar-thin scrollbar-thumb-white scrollbar-thumb-opacity-20 px-2">{flashcard.answer}</p>
          
          <div className="absolute bottom-4 flex space-x-3">
            <button 
              className="px-3 py-1 bg-white bg-opacity-20 hover:bg-opacity-30 rounded text-sm transition-all duration-200 flex items-center"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(flashcard);
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              Edit
            </button>
            <button 
              className="px-3 py-1 bg-red-600 bg-opacity-80 hover:bg-opacity-100 rounded text-sm transition-all duration-200 flex items-center"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(flashcard._id);
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlashcardItem;