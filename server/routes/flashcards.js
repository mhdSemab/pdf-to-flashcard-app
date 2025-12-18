// server/routes/flashcards.js
const express = require('express');
const router = express.Router();
const Flashcard = require('../models/Flashcard');
const Document = require('../models/Document');
const flashcardService = require('../services/flashcardService');
const { requireAuth } = require('../middleware/auth');

// Generate flashcards from a document
router.post('/generate/:documentId', requireAuth, async (req, res) => {
  try {
    const { documentId } = req.params;
    const { method = 'hybrid' } = req.body; // Can be 'ai', 'rule-based', or 'hybrid'
    
    console.log(`Manually generating flashcards for document: ${documentId} using method: ${method}`);
    
    // Use authenticated user's ID
    const userId = req.user.id;
    
    // Find the document and verify ownership
    const document = await Document.findOne({ _id: documentId, userId: req.user.id });
    
    if (!document) {
      console.log(`Document not found or unauthorized: ${documentId}`);
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    }
    
    if (document.processingStatus !== 'completed') {
      console.log(`Document processing not completed: ${documentId}, status: ${document.processingStatus}`);
      return res.status(400).json({ 
        error: 'Document processing not completed',
        status: document.processingStatus
      });
    }
    
    // Check if document has extracted content
    if (!document.extractedContent || !document.extractedContent.text) {
      console.log(`Document has no extracted text: ${documentId}`);
      return res.status(400).json({ error: 'Document has no extracted text' });
    }
    
    // Set options for flashcard generation
    const options = {
      method: method,
      saveToDb: true,
      maxCards: 20
    };
    
    // Generate flashcards using the flashcard service
    const savedFlashcards = await flashcardService.generateFlashcards(
      document.extractedContent.text,
      documentId,
      userId,
      options
    );
    
    if (!savedFlashcards || savedFlashcards.length === 0) {
      return res.status(500).json({ 
        error: 'No flashcards could be generated from the document content' 
      });
    }
    
    res.status(201).json({
      message: 'Flashcards generated successfully',
      method: method,
      count: savedFlashcards.length,
      flashcards: savedFlashcards
    });
  } catch (error) {
    console.error('Error generating flashcards:', error);
    res.status(500).json({ error: `Failed to generate flashcards: ${error.message}` });
  }
});

// Dedicated endpoint for AI-only flashcard generation
router.post('/generate-ai/:documentId', requireAuth, async (req, res) => {
  try {
    const { documentId } = req.params;
    
    console.log(`Generating AI-only flashcards for document: ${documentId}`);
    
    // Use authenticated user's ID
    const userId = req.user.id;
    
    // Find the document and verify ownership
    const document = await Document.findOne({ _id: documentId, userId: req.user.id });
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    }
    
    if (document.processingStatus !== 'completed') {
      return res.status(400).json({ 
        error: 'Document processing not completed',
        status: document.processingStatus
      });
    }
    
    // Check if document has extracted content
    if (!document.extractedContent || !document.extractedContent.text) {
      return res.status(400).json({ error: 'Document has no extracted text' });
    }
    
    // Set options for AI-only flashcard generation
    const options = {
      method: 'ai',
      saveToDb: true,
      maxCards: 20
    };
    
    // Generate flashcards using the AI service
    const savedFlashcards = await flashcardService.generateFlashcards(
      document.extractedContent.text,
      documentId,
      userId,
      options
    );
    
    if (!savedFlashcards || savedFlashcards.length === 0) {
      return res.status(500).json({ 
        error: 'AI could not generate flashcards from the document content' 
      });
    }
    
    res.status(201).json({
      message: 'AI flashcards generated successfully',
      count: savedFlashcards.length,
      flashcards: savedFlashcards
    });
  } catch (error) {
    console.error('Error generating AI flashcards:', error);
    res.status(500).json({ error: `Failed to generate AI flashcards: ${error.message}` });
  }
});

// Get flashcards for a document
router.get('/document/:documentId', requireAuth, async (req, res) => {
  try {
    const { documentId } = req.params;
    
    // First verify document belongs to user
    const document = await Document.findOne({ _id: documentId, userId: req.user.id });
    if (!document) {
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    }
    
    const flashcards = await Flashcard.find({ documentId, userId: req.user.id })
      .sort({ createdAt: -1 });
    
    res.json(flashcards);
  } catch (error) {
    console.error('Error fetching flashcards:', error);
    res.status(500).json({ error: 'Failed to fetch flashcards' });
  }
});

module.exports = router;