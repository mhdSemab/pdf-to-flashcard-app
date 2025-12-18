// server/services/nlpService.js
const { 
  validateFlashcardJSON, 
  debugLog,
  isValidFlashcard,
  sanitizeContent,
  PROBLEMATIC_PATTERNS
} = require('./utils/flashcardCommon');

const { 
  processFlashcards,
  deduplicateFlashcards,
  scoreAndSortFlashcards,
  analyzeDocumentStructure
} = require('./enhancedFlashcardUtils');

/**
 * Service for natural language processing of document text
 * to extract information and generate flashcards
 */

/**
 * Extract key terms and concepts from text
 * @param {string} text - Document text
 * @returns {Array} - Extracted key terms
 */
function extractKeyTerms(text) {
  if (!text || typeof text !== 'string') return [];
  
  debugLog(`Extracting key terms from ${text.length} characters of text`);
  
  // Extract potential key terms using various patterns
  const keyTermPatterns = [
    // Find "Term: definition" patterns
    /([A-Z][a-z]+(?:\s+[A-Za-z][a-z]+){0,3})(?:\s*[-–:]\s*)([^.!?]+[.!?])/g,
    
    // Find terms in quotes followed by definitions
    /"([^"]{3,30})"(?:\s+(?:is|are|refers to|means)\s+)([^.!?]+[.!?])/g,
    
    // Find "X is defined as..." patterns
    /([A-Z][a-z]+(?:\s+[A-Za-z][a-z]+){0,3})\s+is\s+defined\s+as\s+([^.!?]+[.!?])/g,
    
    // Find capitalized term + verb + definition patterns
    /([A-Z][a-z]+(?:\s+[A-Za-z][a-z]+){0,3})\s+(?:is|are|describes|refers to|means)\s+([^.!?]+[.!?])/g
  ];
  
  // Extract all matches
  const terms = [];
  
  for (const pattern of keyTermPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const term = match[1].trim();
      const definition = match[2].trim();
      
      // Only include if term is reasonable
      if (term.length >= 3 && term.length <= 50 && definition.length >= 10) {
        terms.push({
          term,
          definition,
          context: match[0]
        });
      }
    }
  }
  
  // Remove duplicates (based on term)
  const uniqueTerms = [];
  const seenTerms = new Set();
  
  for (const item of terms) {
    const lowerTerm = item.term.toLowerCase();
    if (!seenTerms.has(lowerTerm)) {
      seenTerms.add(lowerTerm);
      uniqueTerms.push(item);
    }
  }
  
  debugLog(`Extracted ${uniqueTerms.length} unique key terms`);
  return uniqueTerms;
}

/**
 * Extract main ideas and concepts from paragraphs
 * @param {string} text - Document text
 * @returns {Array} - Extracted concepts and ideas
 */
function extractMainIdeas(text) {
  if (!text || typeof text !== 'string') return [];
  
  debugLog(`Extracting main ideas from ${text.length} characters of text`);
  
  // Split text into paragraphs
  const paragraphs = text
    .split(/\n{2,}/)
    .filter(p => p.trim().length > 100)  // Skip very short paragraphs
    .filter(p => p.split(/[.!?]/).length >= 2); // Must have at least 2 sentences
  
  const mainIdeas = [];
  
  // Process each paragraph
  for (const paragraph of paragraphs) {
    // Extract first sentence (often contains main idea)
    const firstSentenceMatch = paragraph.match(/^([^.!?]+[.!?])/);
    
    if (firstSentenceMatch) {
      const firstSentence = firstSentenceMatch[1].trim();
      
      // Skip sentences that are too short or look like headings
      if (firstSentence.length > 30 && 
          !firstSentence.startsWith('Chapter') && 
          !firstSentence.startsWith('Section')) {
        
        // Look for "The X is Y" or "X are Y" patterns
        const keyphraseMatch = firstSentence.match(/(?:The\s+)?([A-Z][a-z]+(?:\s+[A-Za-z][a-z]+){0,3})\s+(?:is|are|refers to|means)\s+([^.!?]+)/i);
        
        if (keyphraseMatch) {
          mainIdeas.push({
            concept: keyphraseMatch[1].trim(),
            description: firstSentence,
            context: paragraph.substring(0, 150) + (paragraph.length > 150 ? '...' : '')
          });
        } else {
          // Include general first sentences that seem important
          const wordCount = firstSentence.split(/\s+/).length;
          
          if (wordCount >= 8 && wordCount <= 25) {
            mainIdeas.push({
              description: firstSentence,
              context: paragraph.substring(0, 150) + (paragraph.length > 150 ? '...' : '')
            });
          }
        }
      }
    }
  }
  
  debugLog(`Extracted ${mainIdeas.length} main ideas from ${paragraphs.length} paragraphs`);
  return mainIdeas;
}

/**
 * Generate flashcards from document text using NLP techniques
 * @param {string} text - Document text
 * @param {Object} options - Flashcard generation options 
 * @returns {Array} - Generated flashcards
 */
function generateFlashcards(text, options = {}) {
  if (!text) return [];
  
  // Default options
  const {
    maxCards = 20,
    focusOnKeyTerms = true,
    includeClozeCards = true,
    useTextSectioning = true
  } = options;
  
  debugLog(`Generating flashcards with NLP. Text length: ${text.length}, maxCards: ${maxCards}`);
  
  try {
    // Create raw flashcards from key terms and concepts
    const keyTerms = extractKeyTerms(text);
    const flashcards = [];
    
    // Convert key terms to flashcards
    keyTerms.forEach(item => {
      flashcards.push({
        question: `What is ${item.term}?`,
        answer: item.definition,
        type: 'definition',
        sourceText: item.context
      });
    });
    
    // Add some cloze deletions if requested
    if (includeClozeCards) {
      const sentences = text.match(/[^.!?]+[.!?]/g) || [];
      
      // Select sentences that are good candidates for cloze deletion
      const clozeWorthy = sentences.filter(s => {
        // Should be substantial but not too long
        return s.length > 40 && s.length < 200 && 
               // Should contain an important term
               (s.match(/[A-Z][a-z]{3,}/g) || []).length > 0;
      });
      
      for (let i = 0; i < Math.min(clozeWorthy.length, maxCards / 2); i++) {
        const sentence = clozeWorthy[i];
        
        // Find important terms in the sentence
        const terms = sentence.match(/[A-Z][a-z]{3,}(?:\s+[a-z]+){0,2}/g) || [];
        
        if (terms.length > 0) {
          const term = terms[0]; // Use the first term found
          
          // Create a cloze deletion
          try {
            const clozeQuestion = sentence.replace(new RegExp(`\\b${term}\\b`, 'i'), '_______');
            
            // Only create card if replacement worked correctly
            if (clozeQuestion !== sentence && clozeQuestion.includes('_______')) {
              flashcards.push({
                question: clozeQuestion,
                answer: term,
                type: 'cloze',
                sourceText: sentence
              });
            }
          } catch (e) {
            // Skip if regex fails
            continue;
          }
        }
      }
    }
    
    // Process and enhance the flashcards
    const processedFlashcards = processFlashcards(flashcards, text);
    
    // Apply additional filtering
    const filteredFlashcards = processedFlashcards
      .filter(card => {
        // Skip cards that don't pass validation
        if (!isValidFlashcard(card)) return false;
        
        // Filter out cards with problematic patterns
        const hasProblematicPattern = PROBLEMATIC_PATTERNS.some(pattern => 
          pattern.test(card.question) || pattern.test(card.answer)
        );
        
        return !hasProblematicPattern;
      });
    
    // Apply sanitization
    const finalFlashcards = sanitizeContent(filteredFlashcards);
    
    debugLog(`Returning ${finalFlashcards.length} NLP-generated flashcards`);
    
    return finalFlashcards.slice(0, maxCards);
  } catch (error) {
    console.error('Error in NLP flashcard generation:', error);
    return [];
  }
}

module.exports = {
  generateFlashcards,
  extractKeyTerms,
  extractMainIdeas,
  analyzeDocumentStructure
};