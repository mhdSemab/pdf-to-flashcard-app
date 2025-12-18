// server/services/flashcardService.js
const nlpService = require('./nlpService');
const aiService = require('./aiService');
const Flashcard = require('../models/Flashcard');
const { processFlashcards } = require('./enhancedFlashcardUtils');
const { debugLog } = require('./utils/flashcardCommon');

// Feature flag to control which processing pipeline to use - ALWAYS use enhanced processing
const USE_ENHANCED_PROCESSING = true;

/**
 * Service for orchestrating flashcard generation,
 * combining both rule-based and AI approaches
 */

/**
 * Detailed diagnostic logging function for debugging flashcard quality
 * @param {Array} flashcards - Array of flashcards to log
 * @param {string} stage - The generation stage being logged
 */
function logFlashcardDiagnostics(flashcards, stage) {
  console.log(`\n===== FLASHCARD DIAGNOSTICS: ${stage} =====`);
  console.log(`Total flashcards: ${flashcards.length}`);
  
  // Count card types
  const typeCount = {
    definition: flashcards.filter(card => card.type === 'definition').length,
    cloze: flashcards.filter(card => card.type === 'cloze').length,
    custom: flashcards.filter(card => card.type === 'custom').length,
    other: flashcards.filter(card => !['definition', 'cloze', 'custom'].includes(card.type)).length
  };
  
  console.log(`Card type distribution: Definition: ${typeCount.definition}, Cloze: ${typeCount.cloze}, Custom: ${typeCount.custom}, Other/Unspecified: ${typeCount.other}`);
  
  // Check for potentially problematic patterns
  const headingIssues = flashcards.filter(card => {
    // Look for patterns that might indicate heading/title contamination
    return card.question && (
      card.question.match(/^Section\s+/i) ||
      card.question.match(/^Chapter\s+/i) ||
      card.question.match(/^\d+\.\d+/) ||
      // Look for duplicate word patterns indicating concatenated headings
      card.question.match(/\b(\w{3,})\s+\1\b/i) ||
      card.question.match(/^([A-Za-z]+(?:\s+[A-Za-z]+){1,2})\s+\1\b/i)
    );
  }).length;
  
  const grammaticalIssues = flashcards.filter(card => {
    // Check for potential subject-verb agreement issues in definition cards
    return card.type === 'definition' && 
           card.question && 
           card.question.match(/^What is\s+(\w+s)\?$/i) && 
           !card.question.match(/^What is\s+(physics|mathematics|economics|news|series|species)/i);
  }).length;
  
  const duplicateContentIssues = flashcards.filter(card => {
    // Check for duplicate content in questions
    return card.question && card.question.match(/\b(\w{3,})\s+\1\b/i);
  }).length;
  
  console.log(`Potential issues detected:`);
  console.log(`- Heading/title contamination: ${headingIssues}`);
  console.log(`- Grammatical issues: ${grammaticalIssues}`);
  console.log(`- Duplicate content: ${duplicateContentIssues}`);
  
  // Log some example cards for each type
  if (typeCount.definition > 0) {
    const exampleDefinition = flashcards.find(card => card.type === 'definition');
    console.log(`\nDefinition card example:`);
    console.log(`Q: "${exampleDefinition.question}"`);
    console.log(`A: "${exampleDefinition.answer.substring(0, 100)}${exampleDefinition.answer.length > 100 ? '...' : ''}"`);
  }
  
  if (typeCount.cloze > 0) {
    const exampleCloze = flashcards.find(card => card.type === 'cloze');
    console.log(`\nCloze card example:`);
    console.log(`Q: "${exampleCloze.question}"`);
    console.log(`A: "${exampleCloze.answer}"`);
  }
  
  if (typeCount.custom > 0) {
    const exampleCustom = flashcards.find(card => card.type === 'custom');
    console.log(`\nCustom card example:`);
    console.log(`Q: "${exampleCustom.question}"`);
    console.log(`A: "${exampleCustom.answer.substring(0, 100)}${exampleCustom.answer.length > 100 ? '...' : ''}"`);
  }
  
  console.log("=====================================\n");
}

/**
 * Generate flashcards using a hybrid approach
 * First tries AI generation, falls back to rule-based if AI fails
 * 
 * @param {string} text - Document text content
 * @param {string} documentId - MongoDB document ID
 * @param {string} userId - User ID who owns the document
 * @param {Object} options - Generation options
 * @returns {Promise<Array>} - Generated flashcards
 */
const generateFlashcards = async (text, documentId, userId, options = {}) => {
  const { 
    method = 'hybrid', // 'ai', 'rule-based', or 'hybrid'
    saveToDb = true,   // Whether to save flashcards to database
    maxCards = 20      // Maximum number of flashcards to generate
  } = options;
  
  debugLog(`Generating flashcards with method: ${method}`);
  
  if (!text || text.trim().length === 0) {
    console.warn('No text provided for flashcard generation');
    return [];
  }
  
  let flashcards = [];
  
  // Try AI generation first for 'ai' or 'hybrid' methods
  if (method === 'ai' || method === 'hybrid') {
    try {
      console.log('Attempting AI-based flashcard generation');
      const aiFlashcards = await aiService.generateFlashcardsWithAI(text, documentId);
      
      if (aiFlashcards && aiFlashcards.length > 0) {
        console.log(`Successfully generated ${aiFlashcards.length} flashcards with AI`);
        flashcards = aiFlashcards;
        // Log diagnostics at AI generation stage
        logFlashcardDiagnostics(flashcards, "AI Generation (Before Post-Processing)");
      } else if (method === 'ai') {
        console.warn('AI returned no flashcards, but AI-only method was requested');
        return [];
      } else {
        console.warn('AI returned no flashcards, falling back to rule-based generation');
      }
    } catch (error) {
      console.error('AI flashcard generation failed:', error.message);
      
      if (method === 'ai') {
        throw new Error(`AI-only flashcard generation failed: ${error.message}`);
      }
      
      console.log('Falling back to rule-based generation');
    }
  }
  
  // Use rule-based generation if AI failed or 'rule-based' method was requested
  if ((method === 'hybrid' && flashcards.length === 0) || method === 'rule-based') {
    console.log('Using rule-based flashcard generation');
    const ruleBasedFlashcards = nlpService.generateFlashcards(text);
    
    if (ruleBasedFlashcards && ruleBasedFlashcards.length > 0) {
      console.log(`Generated ${ruleBasedFlashcards.length} flashcards with rule-based method`);
      flashcards = ruleBasedFlashcards;
      // Log diagnostics at rule-based generation stage
      logFlashcardDiagnostics(flashcards, "Rule-Based Generation (Before Post-Processing)");
    } else {
      console.warn('Rule-based generation returned no flashcards');
    }
  }
  
  // Apply post-processing to improve quality
  console.log('Applying quality improvements to flashcards');
  
  // Always use the enhanced processing pipeline for better quality
  console.log('Using enhanced flashcard quality processing');
  const preProcessCount = flashcards.length;
  flashcards = processFlashcards(flashcards, text);
  
  // Log diagnostics after post-processing
  logFlashcardDiagnostics(flashcards, "After Quality Processing");
  console.log(`Quality processing stats: ${preProcessCount} cards → ${flashcards.length} high-quality cards`);
  
  // Limit the number of flashcards if needed
  if (flashcards.length > maxCards) {
    console.log(`Limiting flashcards from ${flashcards.length} to ${maxCards}`);
    flashcards = flashcards.slice(0, maxCards);
  }
  
  // Save flashcards to database if requested
  if (saveToDb && flashcards.length > 0) {
    try {
      console.log(`Saving ${flashcards.length} flashcards to database`);
      
      // First remove any existing flashcards for this document
      await Flashcard.deleteMany({ documentId });
      
      // Save new flashcards
      const savedFlashcards = await Promise.all(
        flashcards.map(async (flashcard) => {
          const newFlashcard = new Flashcard({
            documentId,
            userId,
            question: flashcard.question,
            answer: flashcard.answer,
            type: flashcard.type || 'custom',
            sourceText: flashcard.sourceText
          });
          
          await newFlashcard.save();
          return newFlashcard;
        })
      );
      
      console.log(`Successfully saved ${savedFlashcards.length} flashcards to database`);
      // Final verification of type distribution in saved cards
      const typeCount = {
        definition: savedFlashcards.filter(card => card.type === 'definition').length,
        cloze: savedFlashcards.filter(card => card.type === 'cloze').length,
        custom: savedFlashcards.filter(card => card.type === 'custom' || !card.type).length
      };
      console.log(`Final saved card type distribution: Definition: ${typeCount.definition}, Cloze: ${typeCount.cloze}, Custom: ${typeCount.custom}`);
      
      return savedFlashcards;
    } catch (dbError) {
      console.error('Error saving flashcards to database:', dbError);
      throw new Error(`Failed to save flashcards: ${dbError.message}`);
    }
  }
  
  return flashcards;
};

module.exports = {
  generateFlashcards
};