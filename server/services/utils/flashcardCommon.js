// server/services/utils/flashcardCommon.js
/**
 * Common utility functions shared across flashcard services
 */

// Debug mode flag - set to true to enable verbose logging
const DEBUG = false;

/**
 * Conditionally log messages based on debug flag
 * @param {string} message - Message to log
 * @param {*} data - Optional data to log
 */
function debugLog(message, data = null) {
  if (DEBUG || process.env.DEBUG_FLASHCARDS) {
    if (data) {
      console.log(message, data);
    } else {
      console.log(message);
    }
  }
}

/**
 * Validates that a flashcard object has the proper structure
 * @param {Object} card - Flashcard object to validate
 * @returns {boolean} - Whether the card is valid
 */
function isValidFlashcard(card) {
  return card &&
    typeof card === 'object' &&
    typeof card.question === 'string' && 
    typeof card.answer === 'string' &&
    card.question.trim().length > 0 &&
    card.answer.trim().length > 0;
}

/**
 * Validates an array of flashcards
 * @param {Array} cards - Array of flashcard objects
 * @returns {boolean} - Whether all cards are valid
 */
function validateFlashcardJSON(cards) {
  if (!Array.isArray(cards)) return false;
  return cards.every(isValidFlashcard);
}

/**
 * Attempts to clean up and fix malformed JSON strings
 * @param {string} jsonString - Potentially malformed JSON string
 * @returns {string|null} - Cleaned JSON string or null if unfixable
 */
function sanitizeJSONString(jsonString) {
  if (!jsonString || typeof jsonString !== 'string') return null;
  
  // Replace unbalanced quotes, brackets
  let cleaned = jsonString
    .replace(/\[\s*"([^"]+)"\s*:/g, '[{"$1":') // Fix opening array objects
    .replace(/(['"])(\w+)(['"]):/g, '"$2":')   // Standardize property quotes
    .replace(/,\s*\]/g, ']')                  // Remove trailing commas
    .replace(/,\s*\}/g, '}');                 // Remove trailing commas in objects
  
  try {
    // Verify it's valid by parsing
    JSON.parse(cleaned);
    return cleaned;
  } catch (e) {
    return null;
  }
}

/**
 * Remove HTML tags and markdown syntax from text
 * @param {string} text - Text to sanitize
 * @returns {string} - Sanitized text
 */
function sanitizeText(text) {
  if (!text || typeof text !== 'string') return '';
  
  return text
    // Remove HTML tags
    .replace(/<[^>]*>/g, '')
    // Remove common markdown syntax
    .replace(/[_*~`#\[\]]/g, '')
    // Fix double quotes and brackets that might cause JSON issues
    .replace(/"""/g, '"')
    .replace(/'''/g, "'")
    .replace(/^"([^"]+)"$/, '$1')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize content in flashcards by removing HTML and markdown
 * @param {Array} flashcards - Array of flashcard objects
 * @returns {Array} - Sanitized flashcards
 */
function sanitizeContent(flashcards) {
  return flashcards.map(card => {
    if (!card) return null;
    
    return {
      ...card,
      question: sanitizeText(card.question),
      answer: sanitizeText(card.answer),
      sourceText: card.sourceText ? sanitizeText(card.sourceText) : undefined
    };
  }).filter(Boolean);
}

/**
 * Simple Jaccard similarity for quick text comparison
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @returns {number} - Similarity score (0-1)
 */
function calculateSimilarity(str1, str2) {
  if (!str1 || !str2) return 0;
  
  // Create sets of words
  const set1 = new Set(str1.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  const set2 = new Set(str2.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  
  if (set1.size === 0 || set2.size === 0) return 0;
  
  // Calculate intersection
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  
  // Calculate union
  const union = new Set([...set1, ...set2]);
  
  return intersection.size / union.size;
}

/**
 * Enhanced detection and removal of section titles and headings
 * @param {string} text - Text to clean
 * @returns {string} - Text with headings removed
 */
function removeHeadingsAndSectionTitles(text) {
  if (!text || typeof text !== 'string') return '';
  
  debugLog(`Heading/Title Removal - BEFORE: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`);
  
  let cleaned = text
    // Remove section/chapter patterns at the beginning
    .replace(/^(?:section|chapter|unit|module|part)\s+[\dIVXivx]+:?\s*/i, '')
    .replace(/^(?:section|chapter|unit|module|part)\s+[\w\s]+:?\s*/i, '')
    
    // Remove numbered sections and subsections (e.g., "1.2.3", "Chapter 5", "Section A")
    .replace(/^(?:\d+\.?)+\s+/i, '')                  // "1.2.3 "
    .replace(/^[A-Z](?:\.\d+)+\s+/i, '')              // "A.1.2 "
    .replace(/^(?:[IVXLCDM]+|[ivxlcdm]+)\.?\s+/i, '') // Roman numerals like "IV. "
    .replace(/^[A-Z](?:\.[A-Z])+\s+/i, '')            // "A.B.C "
    
    // Remove alphabetical section markers (e.g., "A. ", "a) ", etc.)
    .replace(/^[A-Za-z](?:[\):\.])+\s+/i, '')
    
    // Remove "Topic X:" style headers
    .replace(/^(?:topic|subject|theme|area)\s+[\dA-Za-z]+:?\s*/i, '')
    
    // Remove phrases that look like titles (capitalized words with colon)
    .replace(/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}:\s+/, '')
    
    // Remove cascading headers/titles (duplicated terms)
    .replace(/^(\w{3,})\s+\1\b/i, '$1')
    .replace(/^([A-Za-z]+(?:\s+[A-Za-z]+){1,2})\s+\1\b/i, '$1')
    
    // Clean up remaining section-like patterns within the text
    .replace(/\s+[\d.]+[\d.]+\s+/g, ' ')           // Numbers with multiple dots inside text
    .replace(/\s+(?:Section|Chapter)\s+\d+\b/gi, '')
    
    // Normalize spaces
    .replace(/\s+/g, ' ')
    .trim();
    
  debugLog(`Heading/Title Removal - AFTER: "${cleaned.substring(0, 50)}${cleaned.length > 50 ? '...' : ''}"`);
  return cleaned;
}

/**
 * Detect and remove duplicated words/phrases in text
 * @param {string} text - Text to clean
 * @returns {string} - Text with duplicates removed
 */
function removeDuplicatedContent(text) {
  if (!text || typeof text !== 'string') return '';
  
  debugLog(`Duplicate Removal - BEFORE: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`);
  
  // First check: exact word repetition (e.g., "the the", "plant plant")
  let cleaned = text.replace(/\b(\w{2,})\s+\1\b/gi, '$1');
  
  // Second check: phrase repetition with 2-3 words
  for (let phraseLength = 2; phraseLength <= 3; phraseLength++) {
    const words = cleaned.split(/\s+/);
    
    for (let i = 0; i <= words.length - 2 * phraseLength; i++) {
      const phrase1 = words.slice(i, i + phraseLength).join(' ').toLowerCase();
      const phrase2 = words.slice(i + phraseLength, i + 2 * phraseLength).join(' ').toLowerCase();
      
      if (phrase1 === phrase2) {
        // Found duplicated phrase, rebuild the string with just one instance
        const before = words.slice(0, i).join(' ');
        const middle = words.slice(i, i + phraseLength).join(' ');
        const after = words.slice(i + 2 * phraseLength).join(' ');
        
        debugLog(`Detected duplicate phrase: "${phrase1}"`);
        
        cleaned = [before, middle, after].filter(Boolean).join(' ');
        break; // Restart the loop with the cleaned text
      }
    }
  }

  debugLog(`Duplicate Removal - AFTER: "${cleaned.substring(0, 50)}${cleaned.length > 50 ? '...' : ''}"`);
  return cleaned;
}

/**
 * Ensure correct grammar for question-answer pairs
 * @param {Object} card - Flashcard to fix
 * @returns {Object} - Fixed flashcard
 */
function fixGrammarAndSyntax(card) {
  if (!isValidFlashcard(card)) return card;
  
  // For definition-type flashcards
  if (card.type === 'definition') {
    debugLog(`Grammar Check - BEFORE - Q: "${card.question}" A: "${card.answer.substring(0, 50)}${card.answer.length > 50 ? '...' : ''}"`);
    
    // Fix "What is [plural term]?" by changing to "What are [plural term]?"
    const whatIs = card.question.match(/^What is\s+(.+)\?$/i);
    if (whatIs) {
      const term = whatIs[1];
      
      // Check if term appears to be plural
      const isPlural = term.match(/s$/) && 
                     !term.match(/(?:is|us|ss|ics)$/) && // Exclude words that end with 's' but are singular
                     !term.match(/[A-Z]s$/); // Exclude abbreviations that end with 's'
      
      if (isPlural) {
        debugLog(`Subject-verb agreement issue detected: "${card.question}"`);
        card.question = `What are ${term}?`;
      }
      
      // Check answer for subject-verb agreement
      if (isPlural && card.answer.toLowerCase().startsWith('a ') || card.answer.toLowerCase().startsWith('an ')) {
        // An answer starting with "A" or "An" for a plural question is wrong
        debugLog(`Subject-verb agreement issue in answer: "${card.answer.substring(0, 50)}${card.answer.length > 50 ? '...' : ''}"`);
        card.answer = card.answer.replace(/^(A|An) /, 'These are ');
      } else if (!isPlural && card.answer.toLowerCase().startsWith('these are ')) {
        debugLog(`Subject-verb agreement issue in answer: "${card.answer.substring(0, 50)}${card.answer.length > 50 ? '...' : ''}"`);
        card.answer = card.answer.replace(/^These are /, 'This is ');
      }
    }
    
    // Fix answers that don't start with a capital letter
    if (card.answer && card.answer.length > 0 && /^[a-z]/.test(card.answer)) {
      card.answer = card.answer.charAt(0).toUpperCase() + card.answer.slice(1);
    }
    
    // Ensure answer ends with proper punctuation
    if (card.answer && !card.answer.match(/[.!?]$/)) {
      card.answer += '.';
    }
    
    debugLog(`Grammar Check - AFTER - Q: "${card.question}" A: "${card.answer.substring(0, 50)}${card.answer.length > 50 ? '...' : ''}"`);
  }
  
  return card;
}

/**
 * Try to expand truncated content by finding the full sentence in source text
 * @param {Array} flashcards - Array of flashcard objects
 * @returns {Array} - Improved flashcards with more complete content
 */
function ensureCompleteContent(flashcards) {
  return flashcards.map(card => {
    // Skip if card is invalid
    if (!isValidFlashcard(card)) return card;
    
    // Check for truncated content (ending with "...")
    if (card.answer.endsWith('...') || 
        (card.answer.split(' ').length < 3) ||
        card.answer.match(/[,:]\s*$/)) {
      
      // Try to find the complete sentence in the source text
      if (card.sourceText) {
        try {
          // Create a pattern from the beginning of the answer
          const answerStart = card.answer.replace(/\.\.\.$/, '')
                                      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                                      .substring(0, Math.min(card.answer.length, 50));
          
          if (answerStart.length > 5) {
            const pattern = new RegExp(`${answerStart}[^.!?]*[.!?]`);
            const match = card.sourceText.match(pattern);
            if (match) {
              card.answer = match[0].trim();
            }
          }
        } catch (e) {
          // Regex error - leave the card as is
          debugLog('Error expanding truncated content:', e);
        }
      }
    }
    
    return card;
  });
}

// Common patterns for detecting problematic content
const PROBLEMATIC_PATTERNS = [
  // JSON and programming artifacts
  /Explain\s+\w+\s+in the context of:/i,
  /\[.*"question".*\]/,
  /">/,               // HTML tag opening
  /<\//,              // HTML tag closing
  /undefined/i,       // JavaScript undefined
  /\[object Object\]/i, // JavaScript toString output
  /NaN/,              // Not a Number
  /error/i,           // Error messages
  /"answer[":]/i,     // Match fragments like "answer:" or "answer"
  /["']\s*,\s*["']/,  // Match fragments like '", "'
  /join\(['"]*\)/i,   // Match fragments like join("") 
  /^\s*['"]\s*$/,     // Match questions that are just quotes
  /^\s*:\s*['"]/,     // Match fragments starting with : "
  /['"]\s*=\s*/,      // Match fragments like " = "
  /^\s*,\s*['"]/,     // Match fragments starting with , "
  /transformer(?!\w)/i, // Filter out raw transformer mentions
  /\.join\(/i,        // Filter out Python join method references
  
  // Placeholder and template content
  /\bX is Y\b/i,      // Placeholder content
  /\bx is y\b/,       // Placeholder content
  /^the [a-z]+ is a concept/i, // Vague definitions
  /([Xx])\s+works by/i, // Template-like response
  /\[term\]/i,        // Placeholder term
  /\[concept\]/i,     // Placeholder concept
  /\[definition\]/i,  // Placeholder definition
  
  // Hallucinations and fabrications
  /supplies and demand/i,  // Catch common hallucination (should be "supply and demand")
  /consumption in the United States/i,  // Likely hallucinated content
  /\d+ words/i,       // Filter out meta-text about word count
  
  // Formatting issues
  /^\d+\.\d+/,        // Section numbers at start (e.g., "2.1 Single")
  /\d+\.\d+\s+/,       // Section numbers within text
  /\s\d+\.$/,         // Trailing numbers with periods
  /\s\d+$/,           // Trailing standalone numbers
  /^\s*This property\b/i, // Vague references without context
  /:\s+[\w\s]+\?$/,    // Colons in questions
  /What is This\b/i,   // Improper capitalization of "this"
  /\bthis\s+[^.?!]*\?$/i, // Questions ending with "this something?"
  /What is [^:?]*:/,  // Questions with colons after the subject
  /^(\d+\.)+\s/,      // Numbered list items (3.2.1, etc.)
  /^Figure \d+/i,     // Figure references
  /^Table \d+/i,      // Table references
  
  // Context issues
  /\bThis\s+(is|enables|allows|helps|means)\b/i, // "This is" without proper antecedent
  /\bis called\b/i,    // Fragments from middle of sentences
  /\bis defined as\b/i, // Fragments from middle of sentences
  /\bis known as\b/i,   // Fragments from middle of sentences
  /\bis referred to as\b/i, // Fragments from middle of sentences
  /\bIt is\b/i,        // "It is" without clear antecedent
  /\bThese are\b/i,    // "These are" without clear antecedent
  /\bThey are\b/i,     // "They are" without clear antecedent
];

module.exports = {
  isValidFlashcard,
  validateFlashcardJSON,
  sanitizeJSONString,
  sanitizeText,
  sanitizeContent,
  calculateSimilarity,
  removeHeadingsAndSectionTitles,
  removeDuplicatedContent,
  fixGrammarAndSyntax,
  ensureCompleteContent,
  PROBLEMATIC_PATTERNS,
  debugLog
};