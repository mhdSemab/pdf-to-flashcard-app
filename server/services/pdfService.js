// server/services/pdfService.js
const pdfParse = require('pdf-parse');
const fs = require('fs');
const Document = require('../models/Document');
const Flashcard = require('../models/Flashcard');
const { debugLog } = require('./utils/flashcardCommon');

// Function to extract text from PDF
async function extractTextFromPDF(filePath, documentId) {
  try {
    console.log(`Processing PDF at ${filePath} for document ${documentId}`);
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      console.error(`File not found at path: ${filePath}`);
      await Document.findByIdAndUpdate(documentId, { processingStatus: 'failed' });
      throw new Error('PDF file not found');
    }
    
    // Update document status to processing
    await Document.findByIdAndUpdate(documentId, { processingStatus: 'processing' });
    
    // Read the PDF file
    const dataBuffer = fs.readFileSync(filePath);
    console.log(`Successfully read file, size: ${dataBuffer.length} bytes`);
    
    // Parse options for pdf-parse
    const options = {
      // Specify page ranges, default is all pages
      // max: 10, // process only first 10 pages
      pagerender: renderPage
    };
    
    // Parse the PDF with options
    const data = await pdfParse(dataBuffer, options);
    console.log(`PDF parsed successfully, ${data.numpages} pages`);
    
    // Process the text to extract structured content
    const structuredContent = processExtractedText(data.text, data.numpages);
    
    // Extract content
    const extractedContent = {
      text: data.text,
      structuredContent: structuredContent,
      info: data.info,
      metadata: data.metadata,
      numpages: data.numpages
    };
    
    // Update document with extracted content
    await Document.findByIdAndUpdate(documentId, {
      extractedContent,
      processingStatus: 'completed'
    });
    console.log(`Document ${documentId} updated with extracted content`);
    
    // Generate flashcards from the extracted content
    await generateFlashcards(documentId, extractedContent);
    
    return extractedContent;
  } catch (error) {
    console.error('Error extracting text from PDF:', error);
    
    // Update document status to failed
    await Document.findByIdAndUpdate(documentId, { processingStatus: 'failed' });
    
    throw error;
  }
}

// Custom page renderer to improve text extraction
function renderPage(pageData) {
  // Check if the PDF has content
  if (pageData && pageData.getTextContent) {
    return pageData.getTextContent()
      .then(function(textContent) {
        let lastY, text = '';
        
        // Process each text item
        for (let item of textContent.items) {
          // Add newline for different Y positions (new paragraph)
          if (lastY !== item.transform[5] && lastY !== undefined) {
            text += '\n';
          }
          text += item.str + ' ';
          lastY = item.transform[5];
        }
        
        return text;
      });
  }
  
  // Default rendering if no special handling is possible
  return null;
}

// Process extracted text to identify sections, headers, and key concepts
function processExtractedText(text, numPages) {
  // Split text into pages and paragraphs
  const pages = text.split('\f').filter(page => page.trim() !== '');
  
  // Process each page
  const structuredContent = pages.map((pageText, pageIndex) => {
    // Split into paragraphs (rough estimation)
    const paragraphs = pageText.split(/\n\s*\n/).filter(para => para.trim() !== '');
    
    // Identify potential headers (uppercase lines or short lines)
    const processedParagraphs = paragraphs.map(para => {
      const lines = para.split('\n');
      const isHeader = lines.length <= 2 && 
        (lines[0].toUpperCase() === lines[0] || lines[0].length < 50);
      
      return {
        text: para,
        isHeader: isHeader,
        // Identify key concepts based on formatting or keywords
        keyTerms: extractKeyTerms(para)
      };
    });
    
    return {
      pageNumber: pageIndex + 1,
      content: processedParagraphs
    };
  });
  
  return structuredContent;
}

// Extract key terms and concepts from text
function extractKeyTerms(text) {
  const keyTerms = [];
  
  // Match patterns like "Key: Value" or "Term - Definition"
  const definitionPatterns = [
    /([A-Z][a-zA-Z\s]{3,50}):\s*([^.!?:]*[.!?])/g,  // "Term: Definition."
    /([A-Z][a-zA-Z\s]{3,50})\s*-\s*([^.!?:]*[.!?])/g, // "Term - Definition."
    /([A-Z][a-zA-Z\s]{3,50})\s*–\s*([^.!?:]*[.!?])/g  // "Term – Definition."
  ];
  
  // Apply each pattern
  for (const pattern of definitionPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[1] && match[2]) {
        keyTerms.push({
          term: match[1].trim(),
          definition: match[2].trim()
        });
      }
    }
  }
  
  // Also detect bolded or otherwise emphasized text (difficult without HTML)
  // For plain text, we can try to detect based on context clues
  const emphasisPatterns = [
    /\*([^*]+)\*/g,  // *emphasized text*
    /_([^_]+)_/g,    // _emphasized text_
    /\b([A-Z]{2,})\b/g // ALL CAPS words
  ];
  
  for (const pattern of emphasisPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[1] && !keyTerms.some(kt => kt.term === match[1])) {
        keyTerms.push({
          term: match[1].trim(),
          definition: '' // No definition for these
        });
      }
    }
  }
  
  return keyTerms;
}

// Generate flashcards from the extracted content
async function generateFlashcards(documentId, extractedContent) {
  try {
    debugLog(`Generating flashcards for document ${documentId}`);
    
    // Get the document to access userId (assuming it exists)
    const document = await Document.findById(documentId);
    if (!document) {
      throw new Error(`Document ${documentId} not found`);
    }
    
    // Use the actual userId from the document
    const userId = document.userId;
    
    // Use the flashcard service for generation with a hybrid approach
    const flashcardService = require('./flashcardService');
    const options = {
      method: 'hybrid', // Use both AI and rule-based approaches
      saveToDb: true,
      maxCards: 20
    };
    
    // Generate flashcards using our service
    const generatedFlashcards = await flashcardService.generateFlashcards(
      extractedContent.text, 
      documentId, 
      userId, 
      options
    );
    
    console.log(`Generated ${generatedFlashcards.length} flashcards using hybrid approach`);
    
    return generatedFlashcards;
  } catch (error) {
    console.error('Error generating flashcards:', error);
    // Don't fail the entire process if flashcard generation fails
    return [];
  }
}

module.exports = {
  extractTextFromPDF,
  processExtractedText,
  generateFlashcards
};