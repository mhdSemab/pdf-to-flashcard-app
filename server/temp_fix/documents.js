// server/routes/documents.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Document = require('../models/Document');
const pdfService = require('../services/pdfService');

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
  console.log('File mimetype:', file.mimetype);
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

router.post('/upload', upload.single('pdf'), async (req, res) => {
  console.log('Upload route hit');
  console.log('Request body:', req.body);
  console.log('File:', req.file);
  
  try {
    if (!req.file) {
      console.log('No file received');
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    console.log('File received:', req.file.originalname);
    console.log('File path:', req.file.path);

    // Create document record
    const document = new Document({
      title: req.file.originalname,
      filePath: req.file.path,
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
    console.error('Error uploading document:', error);
    res.status(500).json({ error: 'Failed to upload document: ' + error.message });
  }
});

// Get document status
router.get('/:id/status', async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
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
router.get('/:id/content', async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    
    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    if (document.processingStatus === 'pending' || document.processingStatus === 'processing') {
      return res.status(202).json({ 
        message: 'Document is still processing',
        status: document.processingStatus,
        title: document.title,
        createdAt: document.createdAt
      });
    }
    
    if (document.processingStatus === 'failed') {
      return res.status(500).json({ 
        error: 'Document processing failed',
        title: document.title,
        createdAt: document.createdAt
      });
    }
    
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

module.exports = router;