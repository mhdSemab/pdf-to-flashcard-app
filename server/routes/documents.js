// server/routes/documents.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Document = require('../models/Document');
const pdfService = require('../services/pdfService');
const { requireAuth } = require('../middleware/auth');

// Configure storage with absolute path
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadsDir = path.join(__dirname, '../uploads');
    console.log('Upload directory:', uploadsDir);
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const filename = Date.now() + path.extname(file.originalname);
    console.log('Generated filename:', filename);
    cb(null, filename);
  }
});

// Create file filter
const fileFilter = (req, file, cb) => {
  console.log('File received in filter:', file.originalname, 'Mimetype:', file.mimetype);
  if (file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed'), false);
  }
};

const upload = multer({ 
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Multer error handler middleware
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    console.error('Multer error:', err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File is too large. Maximum size is 10MB.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  } else if (err) {
    console.error('Non-Multer error during upload:', err);
    return res.status(500).json({ error: err.message });
  }
  next();
};

// Upload endpoint with error handling
router.post('/upload', requireAuth, (req, res, next) => {
  console.log('Upload route hit');
  console.log('Request headers:', req.headers);
  
  upload.single('pdf')(req, res, (err) => {
    if (err) {
      console.error('Multer upload error:', err);
      return res.status(400).json({ error: err.message });
    }
    
    // Continue to the next middleware if no error
    next();
  });
}, async (req, res) => {
  try {
    console.log('Processing upload after multer');
    console.log('Request body:', req.body);
    console.log('File:', req.file);
    console.log('User:', req.user);
    
    if (!req.file) {
      console.log('No file received in the request');
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      console.log('Unauthorized upload attempt - no user ID');
      return res.status(401).json({ error: 'Authentication required' });
    }

    console.log('File received:', req.file.originalname);
    console.log('File path:', req.file.path);
    console.log('Upload by user ID:', req.user.id);

    // Create document record
    const document = new Document({
      title: req.file.originalname,
      filePath: req.file.path,
      userId: req.user.id, // From the JWT token via requireAuth middleware
      processingStatus: 'pending'
    });

    await document.save();
    console.log('Document saved to database:', document._id);

    // Process the PDF in the background
    pdfService.extractTextFromPDF(req.file.path, document._id)
      .then(result => console.log('PDF processing completed'))
      .catch(err => console.error('Background PDF processing error:', err));

    console.log('Sending success response');
    // Return immediate response
    res.status(201).json({
      message: 'Document uploaded successfully',
      documentId: document._id
    });
  } catch (error) {
    console.error('Error in upload handling:', error);
    res.status(500).json({ error: 'Failed to upload document: ' + error.message });
  }
});

// Test endpoint to verify the API is working
router.get('/test', (req, res) => {
  console.log('Test endpoint accessed');
  res.json({ message: 'Document API is working correctly' });
});

// Get document status
router.get('/:id/status', requireAuth, async (req, res) => {
  try {
    console.log(`Status requested for document: ${req.params.id}`);
    const document = await Document.findOne({ _id: req.params.id, userId: req.user.id });
    
    if (!document) {
      console.log(`Document not found or unauthorized: ${req.params.id}`);
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    }
    
    console.log(`Returning status for document: ${req.params.id}`);
    res.json({
      documentId: document._id,
      title: document.title,
      status: document.processingStatus,
      createdAt: document.createdAt
    });
  } catch (error) {
    console.error('Error getting document status:', error);
    res.status(500).json({ error: 'Failed to get document status' });
  }
});

// Get document content
router.get('/:id/content', requireAuth, async (req, res) => {
  try {
    console.log(`Content requested for document: ${req.params.id}`);
    const document = await Document.findOne({ _id: req.params.id, userId: req.user.id });
    
    if (!document) {
      console.log(`Document not found or unauthorized: ${req.params.id}`);
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    }
    
    if (document.processingStatus === 'pending' || document.processingStatus === 'processing') {
      console.log(`Document still processing: ${req.params.id}`);
      return res.status(202).json({ 
        message: 'Document is still processing',
        status: document.processingStatus,
        title: document.title,
        createdAt: document.createdAt
      });
    }
    
    if (document.processingStatus === 'failed') {
      console.log(`Document processing failed: ${req.params.id}`);
      return res.status(500).json({ 
        error: 'Document processing failed',
        title: document.title,
        createdAt: document.createdAt
      });
    }
    
    console.log(`Returning content for document: ${req.params.id}`);
    res.json({
      documentId: document._id,
      title: document.title,
      content: document.extractedContent,
      createdAt: document.createdAt
    });
  } catch (error) {
    console.error('Error getting document content:', error);
    res.status(500).json({ error: 'Failed to get document content' });
  }
});

// Get flashcards for a document
router.get('/:id/flashcards', requireAuth, async (req, res) => {
  try {
    console.log(`Flashcards requested for document: ${req.params.id}`);
    const documentId = req.params.id;
    
    // Check if document exists and belongs to the user
    const document = await Document.findOne({ _id: documentId, userId: req.user.id });
    if (!document) {
      console.log(`Document not found or unauthorized: ${documentId}`);
      return res.status(404).json({ error: 'Document not found or unauthorized' });
    }
    
    // Check if document processing is complete
    if (document.processingStatus !== 'completed') {
      console.log(`Document not ready: ${documentId}, status: ${document.processingStatus}`);
      return res.status(202).json({ 
        message: 'Document is still processing',
        status: document.processingStatus
      });
    }
    
    // Retrieve flashcards for this document
    const Flashcard = require('../models/Flashcard');
    const flashcards = await Flashcard.find({ documentId: documentId });
    
    console.log(`Found ${flashcards.length} flashcards for document: ${documentId}`);
    
    // If no flashcards found but document is processed, try to generate them
    if (flashcards.length === 0 && document.extractedContent) {
      console.log(`No flashcards found, attempting to generate for document: ${documentId}`);
      const nlpService = require('../services/nlpService');
      
      try {
        // Generate flashcards using NLP service
        const generatedFlashcards = nlpService.generateFlashcards(document.extractedContent.text);
        console.log(`Generated ${generatedFlashcards.length} flashcards using NLP service`);
        
        // Save flashcards to database
        const savedFlashcards = await Promise.all(
          generatedFlashcards.map(async (flashcard) => {
            const newFlashcard = new Flashcard({
              documentId,
              userId: req.user.id,
              question: flashcard.question,
              answer: flashcard.answer,
              type: flashcard.type || 'custom',
              sourceText: flashcard.sourceText
            });
            
            await newFlashcard.save();
            return newFlashcard;
          })
        );
        
        return res.json({
          documentId: documentId,
          title: document.title,
          flashcards: savedFlashcards,
          generatedNow: true
        });
      } catch (genError) {
        console.error('Error generating flashcards with NLP service:', genError);
        // Continue to return empty flashcards if generation fails
      }
    }
    
    return res.json({
      documentId: documentId,
      title: document.title,
      flashcards: flashcards,
      generatedNow: false
    });
    
  } catch (error) {
    console.error('Error getting document flashcards:', error);
    res.status(500).json({ error: 'Failed to get flashcards: ' + error.message });
  }
});

module.exports = router;
// Get all documents for the current user
router.get('/user', requireAuth, async (req, res) => {
  try {
    console.log('Fetching documents for user:', req.user.id);
    const documents = await Document.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .select('-extractedContent'); // Don't include the large content field
    
    console.log();
    res.json(documents);
  } catch (error) {
    console.error('Error fetching user documents:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});
// Get all documents for the current user
router.get('/user', requireAuth, async (req, res) => {
  try {
    console.log('Fetching documents for user:', req.user.id);
    const documents = await Document.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .select('-extractedContent'); // Don't include the large content field
    
    console.log(`Found ${documents.length} documents for user ${req.user.id}`);
    res.json(documents);
  } catch (error) {
    console.error('Error fetching user documents:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});