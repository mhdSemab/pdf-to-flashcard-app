// server/services/pdfService.js
const pdfParse = require('pdf-parse');
const fs = require('fs');
const Document = require('../models/Document');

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
    
    // Parse the PDF
    const data = await pdfParse(dataBuffer);
    console.log(`PDF parsed successfully, ${data.numpages} pages`);
    
    // Extract content
    const extractedContent = {
      text: data.text,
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
    
    return extractedContent;
  } catch (error) {
    console.error('Error extracting text from PDF:', error);
    
    // Update document status to failed
    await Document.findByIdAndUpdate(documentId, { processingStatus: 'failed' });
    
    throw error;
  }
}

module.exports = {
  extractTextFromPDF
};