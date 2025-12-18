// server/services/enhancedFlashcardUtils.js
const {
  isValidFlashcard,
  sanitizeContent,
  calculateSimilarity,
  removeHeadingsAndSectionTitles,
  removeDuplicatedContent,
  fixGrammarAndSyntax,
  ensureCompleteContent,
  PROBLEMATIC_PATTERNS,
  debugLog
} = require('./utils/flashcardCommon');

/**
 * Enhanced detection of document structure and context boundaries
 * @param {string} text - Full document text
 * @returns {Object} - Document structure information
 */
function analyzeDocumentStructure(text) {
  if (!text) return { sections: [] };
  
  // Extract headings and section boundaries
  const sections = [];
  const headingPatterns = [
    /^#{1,6}\s+(.+)$/mg,                                   // Markdown headings
    /^(?:Section|Chapter|Unit|Part)\s+[\dIVXivx]+:?\s+(.+)$/mgi, // Section/Chapter headings
    /^[\dIVXivx]+(?:\.\d+)*\s+(.+)$/mgi,                   // Numbered sections
    /^[A-Z]\.(?:\d+\.)*\s+(.+)$/mgi,                       // Outline format (A.1.2)
    /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})$/mg             // Title Case Lines without numbers
  ];
  
  debugLog("Analyzing document structure...");
  
  // Find all potential headings
  let matches = [];
  for (const pattern of headingPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const heading = match[1].trim();
      const position = match.index;
      matches.push({ heading, position, raw: match[0] });
    }
  }
  
  // Sort matches by position
  matches.sort((a, b) => a.position - b.position);
  
  // Extract sections
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const next = matches[i + 1];
    
    const start = current.position + current.raw.length;
    const end = next ? next.position : text.length;
    
    const content = text.substring(start, end).trim();
    
    // Only include meaningful sections
    if (content.length > 20) {
      sections.push({
        heading: current.heading,
        content: content,
        level: (current.raw.match(/^#+/) || ['#']).length // Estimate heading level
      });
    }
  }
  
  debugLog(`Document structure: ${sections.length} sections detected`);
  
  return { sections };
}

/**
 * Extract patterns for specialized content types like lists, steps, and comparisons
 * @param {string} text - Text to analyze
 * @returns {Object} - Extracted patterns
 */
function extractSpecializedPatterns(text) {
  if (!text) return { lists: [], steps: [], comparisons: [] };
  
  const result = {
    lists: [],
    steps: [],
    comparisons: []
  };
  
  // Extract bulleted and numbered lists
  const listPatterns = [
    /(?:(?:\n\s*[-•*+]\s+.+)+)/g,       // Bulleted lists
    /(?:(?:\n\s*\d+\.?\s+.+)+)/g,        // Numbered lists
    /(?:(?:\n\s*[a-z]\)\s+.+)+)/gi      // Letter lists (a), b), etc.)
  ];
  
  for (const pattern of listPatterns) {
    const matches = text.match(pattern) || [];
    matches.forEach(match => {
      const items = match.split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(line => line.replace(/^[-•*+\d\.]\s+/, '').trim());
        
      if (items.length >= 2) {
        result.lists.push({ items });
      }
    });
  }
  
  // Extract step-by-step instructions
  const stepPatterns = [
    /(?:(?:\n\s*Step\s*\d+:?\s+.+)+)/gi,  // Step 1: ...
    /(?:(?:\n\s*\d+\.\s+.+){3,})/g,       // 1. ... 2. ... 3. ... (require at least 3 steps)
    /(?:(?:\n\s*First,.*\n\s*(?:Then|Next|Second),.*\n\s*(?:Finally|Last|Third),.*)+)/gi // First... Then... Finally...
  ];
  
  for (const pattern of stepPatterns) {
    const matches = text.match(pattern) || [];
    matches.forEach(match => {
      const steps = match.split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(line => line.replace(/^(?:Step\s*\d+:?|\d+\.|(?:First|Then|Next|Second|Finally|Last|Third),)/i, '').trim());
        
      if (steps.length >= 2) {
        result.steps.push({ steps });
      }
    });
  }
  
  // Extract comparisons
  const comparisonPatterns = [
    /\b(compared to|versus|vs\.?|in contrast to|unlike)\b/gi,      // Direct comparison phrases
    /\b(advantages|disadvantages|pros|cons|benefits|drawbacks)\b/gi, // Evaluation terms
    /\b(better|worse|faster|slower|more|less|higher|lower)\b.*\b(than)\b/gi // Comparative statements
  ];
  
  for (const pattern of comparisonPatterns) {
    const matches = text.match(pattern) || [];
    matches.forEach(match => {
      // Get the sentence containing the comparison
      const sentencePattern = new RegExp(`[^.!?]*${match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.!?]*[.!?]`, 'i');
      const sentenceMatch = text.match(sentencePattern);
      
      if (sentenceMatch) {
        result.comparisons.push({ text: sentenceMatch[0].trim() });
      }
    });
  }
  
  debugLog(`Pattern extraction: Found ${result.lists.length} lists, ${result.steps.length} step sequences, ${result.comparisons.length} comparisons`);
  
  return result;
}

/**
 * Generate diverse flashcard types based on extracted patterns
 * @param {Object} patterns - Extracted patterns
 * @returns {Array} - Generated flashcards
 */
function generateSpecializedFlashcards(patterns) {
  const flashcards = [];
  
  // Generate multiple-choice questions from lists
  patterns.lists.forEach(list => {
    if (list.items.length >= 3) {
      // Create a "Which of the following..." question
      const question = `Which of the following is related to ${list.items[0]}?`;
      const answer = list.items[1]; // Use the second item as the answer
      
      flashcards.push({
        question,
        answer,
        type: 'custom',
        sourceText: list.items.join('. ')
      });
    }
  });
  
  // Generate sequence questions from steps
  patterns.steps.forEach(sequence => {
    if (sequence.steps.length >= 3) {
      // Create a "What comes after..." question
      const question = `What comes after "${sequence.steps[0]}" in the process?`;
      const answer = sequence.steps[1];
      
      flashcards.push({
        question,
        answer,
        type: 'custom',
        sourceText: sequence.steps.join('. ')
      });
      
      // Create a "What is the final step..." question
      const finalQuestion = `What is the final step in the process that begins with "${sequence.steps[0]}"?`;
      const finalAnswer = sequence.steps[sequence.steps.length - 1];
      
      flashcards.push({
        question: finalQuestion,
        answer: finalAnswer,
        type: 'custom',
        sourceText: sequence.steps.join('. ')
      });
    }
  });
  
  // Generate comparison questions
  patterns.comparisons.forEach(comparison => {
    // Create a "How does X compare to Y" question
    const compareParts = comparison.text.match(/\b([A-Za-z\s]+)\b\s*(?:compared to|versus|vs\.?|in contrast to|unlike)\s*\b([A-Za-z\s]+)\b/i);
    
    if (compareParts) {
      const [_, term1, term2] = compareParts;
      const question = `How does ${term1.trim()} compare to ${term2.trim()}?`;
      const answer = comparison.text;
      
      flashcards.push({
        question,
        answer,
        type: 'custom',
        sourceText: comparison.text
      });
    } else {
      // Create a more general comparison question
      const significantTerms = comparison.text.match(/\b[A-Z][a-z]{3,}\b/g) || 
                              comparison.text.match(/\b[a-z]{6,}\b/gi);
      
      if (significantTerms && significantTerms.length >= 1) {
        const term = significantTerms[0];
        const question = `What comparison is made regarding ${term}?`;
        const answer = comparison.text;
        
        flashcards.push({
          question,
          answer,
          type: 'custom',
          sourceText: comparison.text
        });
      }
    }
  });
  
  debugLog(`Generated ${flashcards.length} specialized flashcards from patterns`);
  return flashcards;
}

/**
 * Filter out cards with problematic question patterns and improve others
 * @param {Array} flashcards - Array of flashcard objects
 * @returns {Array} - Improved flashcards with better questions
 */
function improveQuestionQuality(flashcards) {
  const improvedFlashcards = flashcards
    .filter(card => {
      // Skip if card is invalid
      if (!isValidFlashcard(card)) return false;
      
      // Filter out cards with problematic patterns in question or answer
      const hasProblematicPattern = PROBLEMATIC_PATTERNS.some(pattern => 
        pattern.test(card.question) || pattern.test(card.answer)
      );
      
      if (hasProblematicPattern) {
        debugLog(`Filtered card with problematic pattern: "${card.question}"`);
        return false;
      }
      
      // Filter out cards where question or answer is too short
      if (card.question.trim().length < 10 || card.answer.trim().length < 5) return false;
      
      // Filter out extremely long questions (likely paragraph grabs)
      if (card.question.trim().length > 150) return false;
      
      // Filter out very long or very short answers
      if (card.answer.trim().length < 20 || card.answer.trim().length > 300) return false;
      
      // Filter out cards where question and answer are nearly identical
      const similarity = calculateSimilarity(card.question, card.answer);
      if (similarity > 0.8) return false;
      
      // Filter out cards that don't have actual content
      if (card.question.includes('x work') || card.question.includes('X work') || 
          card.answer.includes('X is Y') || card.answer.includes('x works by')) return false;
      
      // Check for JSON-looking fragments
      if (card.question.match(/["']question["']/) || 
          card.answer.match(/["']answer["']/) ||
          card.question.includes('...') ||
          card.question.includes('""') ||
          card.answer.includes('""')) return false;
      
      // Check for multiple concepts in a single question (likely too broad)
      if (((card.question.match(/,/g) || []).length > 2 || 
           (card.question.match(/\band\b/g) || []).length > 1) && 
          card.question.length > 80) return false;
      
      // Check for incomplete answers (definition cards should have complete definitions)
      if (card.type === 'definition' && 
          card.answer.trim().length < 40) return false;
      
      return true;
    })
    .map(card => {
      // Apply enhanced heading removal to both question and answer
      const originalQuestion = card.question;
      card.question = removeHeadingsAndSectionTitles(card.question);
      
      // Log the heading/title removal details  
      if (originalQuestion !== card.question) {
        debugLog(`Removed heading/section titles from question:`);
        debugLog(`  BEFORE: "${originalQuestion}"`);
        debugLog(`  AFTER:  "${card.question}"`);
      }
      
      // Remove duplicated content
      card.question = removeDuplicatedContent(card.question);
      
      // Improve questions that start with "What is the meaning of"
      if (card.question.startsWith('What is the meaning of')) {
        card.question = `Explain: "${card.question.replace('What is the meaning of the following statement: "', '').replace(/"\?$/, '')}"`;
      }
      
      // Clean up questions with raw JSON fragments or quotes
      card.question = card.question.replace(/^\s*["']|["']\s*$/g, '') // Remove quotes at start/end
                                  .replace(/^\[/g, '')
                                  .replace(/\]$/g, '')
                                  .replace(/":/g, ': ')
                                  .replace(/\\"/g, '"')
                                  .replace(/\\'/g, "'")
                                  .replace(/^"(.*)"$/, '$1'); // Remove surrounding quotes
      
      // Advanced cleanup for questions
      card.question = card.question
        // Remove section numbers more completely (including standalone numbers like "2 Quantum...")
        .replace(/^\d+(\.\d+)*\s+/g, '')    // Section numbers at start (e.g., "2.1 ")
        .replace(/\s+\d+(\.\d+)*\s+/g, ' ') // Section numbers within text
        .replace(/\s\d+\.$/g, '')           // Trailing numbers with periods
        .replace(/\s\d+$/g, '')             // Trailing standalone numbers
        
        // Fix colons in questions
        .replace(/:\s+([^?]+)\?$/, '?')
        .replace(/^([^:]+):\s+([^?]+)\?$/, '$1 $2?')
        
        // Remove ":" character entirely from definition questions
        .replace(/^(What is|Define|Explain)\s+([^:?]+):\s*([^?]*)(\??)$/, '$1 $2 $3$4')
        
        // Fix title duplication (e.g., "What is Bus Interface Unit The Bus Interface Unit?")
        .replace(/^(What is|Define|Explain)\s+([^?]+?)\s+\2\s*\??$/i, '$1 $2?')
        .replace(/^(What are|Define|Explain)\s+([^?]+?)\s+\2\s*\??$/i, '$1 $2?')
        
        // Fix capitalization 
        .replace(/What is This/i, 'What is this')
        
        // Fix capitalization at start of question
        .replace(/^([a-z])/, match => match.toUpperCase());
      
      // Clean up answers
      card.answer = card.answer.replace(/^\s*["']|["']\s*$/g, '')
                            .replace(/\\"/g, '"')
                            .replace(/\\'/g, "'")
                            .replace(/^"(.*)"$/, '$1')
                            // Remove section numbers
                            .replace(/\s\d+\.\s*/g, ' ')
                            .replace(/\s\d+$/g, '')
                            // Remove trailing periods from numbered lists
                            .replace(/\.\d+\.$/g, '.')
                            .replace(/\s\d+\.$/g, '.')
                            // Capitalize first letter
                            .replace(/^([a-z])/, match => match.toUpperCase());
      
      // For definition cards, ensure questions have proper format
      if (card.type === 'definition') {
        // If question doesn't start with correct word, try to fix it
        if (!card.question.match(/^(What|Define|Explain|Describe)/i)) {
          // Try to extract a term
          const matches = card.question.match(/^([^?:.]+)(?::|\.|\?)?/);
          if (matches && matches[1]) {
            const term = matches[1].trim();
            card.question = `What is ${term}?`;
          }
        }
        
        // Ensure answer doesn't end with a question mark (common LLM error)
        if (card.answer.endsWith('?')) {
          card.answer = card.answer.substring(0, card.answer.length - 1) + '.';
        }
        
        // Ensure answer ends with proper punctuation
        if (!card.answer.match(/[.!?]$/)) {
          card.answer += '.';
        }
      }
      
      // For cloze cards, ensure proper formatting with blank
      if (card.type === 'cloze' && !card.question.includes('_______')) {
        // If this is a malformed cloze card without blanks, 
        // try to create a proper cloze by finding the answer in the question or context
        if (card.answer && card.answer.trim().length > 0 && 
            card.sourceText && card.sourceText.includes(card.answer)) {
          
          // Try to find a complete sentence containing the answer
          const sentences = card.sourceText.match(/[^.!?]+[.!?]/g) || [];
          for (const sentence of sentences) {
            if (sentence.includes(card.answer)) {
              try {
                // Replace the answer with a blank
                card.question = sentence.replace(
                  new RegExp(`\\b${card.answer}\\b`, 'i'), 
                  '_______'
                );
                break;
              } catch (e) {
                // If regex fails, try simple string replace
                card.question = sentence.replace(card.answer, '_______');
              }
            }
          }
        }
        
        // Standardize blank format
        card.question = card.question
          .replace(/_{3,6}/g, '_______')
          .replace(/\[BLANK\]/g, '_______')
          .replace(/\(\s*blank\s*\)/gi, '_______');
      }
      
      // Ensure questions end with a question mark if they're not cloze
      if (card.type !== 'cloze' && !card.question.endsWith('?')) {
        card.question = card.question.trim() + '?';
      }
      
      // Fix cloze cards with insufficient context
      if (card.type === 'cloze' && card.question.includes('_______')) {
        // Ensure the blank doesn't appear at the very beginning or end
        const parts = card.question.split('_______');
        if (parts[0].trim().length < 5 || (parts[1] && parts[1].trim().length < 5)) {
          // This cloze has poor context - mark it for improvement later
          card._needsClozeImprovement = true;
        }
      }
      
      // Apply grammar fixes
      card = fixGrammarAndSyntax(card);
      
      // Final validation - check for trivial or irrelevant questions
      if (
        // Check for company/organization questions that aren't definitions
        (card.type === 'definition' && 
         card.question.match(/^What is (Microsoft|Google|IBM|Amazon|Intel)\?$/i) && 
         card.answer.length < 100) ||
        // Check for generic questions with "This" without context
        card.question.match(/^What is this\b/i) ||
        // Check for extremely short definitions
        (card.type === 'definition' && card.answer.length < 40)
      ) {
        // Mark card for filtering
        card._shouldFilter = true;
      }
      
      return card;
    })
    .filter(card => !card._shouldFilter); // Remove cards marked for filtering
    
  return improvedFlashcards;
}

/**
 * Improve cloze deletion cards to have better context
 * @param {Array} flashcards - Array of flashcard objects
 * @returns {Array} - Improved flashcards with better cloze deletions
 */
function improveClozeCards(flashcards) {
  return flashcards
    .map(card => {
      // Check if this is a cloze card
      if (card.type !== 'cloze') {
        return card;
      }
      
      // Standardize blank format
      card.question = card.question
        .replace(/_{3,6}/g, '_______')
        .replace(/\[BLANK\]/g, '_______')
        .replace(/\(\s*blank\s*\)/gi, '_______');
      
      // Check if this is a malformed cloze card (no blanks after standardization)
      if (!card.question.includes('_______')) {
        // Try to create a proper cloze if we have both answer and source text
        if (card.answer && card.answer.trim().length > 0 && 
            card.sourceText && card.sourceText.includes(card.answer)) {
          
          // Extract complete sentences from source text
          const sentences = [];
          card.sourceText.replace(/([^.!?]+[.!?])/g, (match, sentence) => {
            sentences.push(sentence.trim());
            return match; // Return unchanged
          });
          
          // Find a sentence containing the answer
          for (const sentence of sentences) {
            if (sentence.toLowerCase().includes(card.answer.toLowerCase())) {
              // Replace the answer with a blank
              try {
                const answerRegex = new RegExp(`\\b${card.answer}\\b`, 'i');
                card.question = sentence.replace(answerRegex, '_______');
                
                // Mark if the new question has insufficient context
                const parts = card.question.split('_______');
                if (parts[0].trim().length < 10 || (parts[1] && parts[1].trim().length < 10)) {
                  card._needsClozeImprovement = true;
                }
                break;
              } catch (e) {
                // If regex fails, try a simpler approach
                card.question = sentence.replace(card.answer, '_______');
              }
            }
          }
        }
        
        // If we still don't have a proper cloze, mark for removal
        if (!card.question.includes('_______')) {
          card._shouldRemove = true;
          return card;
        }
      }
      
      // Handle cards marked for improvement or that need context check
      if (card._needsClozeImprovement || 
          // Check if blanks are too close to beginning or end
          card.question.startsWith('_______ ') || 
          card.question.endsWith(' _______')) {
        
        delete card._needsClozeImprovement; // Clean up our marker
        
        // Try to improve the cloze card if we have source text
        if (card.sourceText && card.answer) {
          try {
            // Find the answer in the source text
            const answerRegex = new RegExp(`\\b${card.answer}\\b`, 'i');
            
            // Find sentences containing the answer
            const sentences = [];
            card.sourceText.replace(/([^.!?]+[.!?])/g, (match, sentence) => {
              if (sentence.match(answerRegex)) {
                sentences.push(sentence.trim());
              }
              return match; // Return unchanged
            });
            
            // If we found any sentences with the answer
            if (sentences.length > 0) {
              // Look for the best sentence (with good context on both sides)
              let bestSentence = null;
              let bestScore = 0;
              
              for (const sentence of sentences) {
                const withBlank = sentence.replace(answerRegex, '_______');
                const parts = withBlank.split('_______');
                
                // Skip malformed replacements
                if (parts.length !== 2) continue;
                
                // Score this sentence based on context length
                let score = Math.min(parts[0].trim().length, parts[1].trim().length);
                
                // Prefer sentences with context on both sides
                if (parts[0].trim().length >= 10 && parts[1].trim().length >= 10) {
                  score += 50; // Big bonus for good context
                }
                
                if (score > bestScore) {
                  bestScore = score;
                  bestSentence = withBlank;
                }
              }
              
              // If we found a better sentence, use it
              if (bestSentence && bestScore > 0) {
                card.question = bestSentence;
              }
              // Otherwise, keep trying to improve the current question
              else {
                // Use a context window around the blank
                const parts = card.question.split('_______');
                if (parts.length === 2) {
                  // Find a reasonable snippet that includes context before and after
                  const maxContextLength = 120; // characters
                  
                  let beforeContext = parts[0].trim();
                  let afterContext = parts[1].trim();
                  
                  // If either context is too short, try to expand using source text
                  if (beforeContext.length < 10 || afterContext.length < 10) {
                    // Try to find the answer in context to rebuild the cloze
                    for (const sentence of sentences) {
                      if (sentence.length > 20 && sentence.length < 200) {
                        card.question = sentence.replace(answerRegex, '_______');
                        break;
                      }
                    }
                  }
                  // Otherwise just truncate if needed
                  else if ((beforeContext.length + afterContext.length) > maxContextLength) {
                    // Balance both sides
                    const halfLength = Math.floor(maxContextLength / 2);
                    beforeContext = beforeContext.length > halfLength 
                      ? '...' + beforeContext.substring(beforeContext.length - halfLength)
                      : beforeContext;
                    afterContext = afterContext.length > halfLength
                      ? afterContext.substring(0, halfLength) + '...'
                      : afterContext;
                    
                    card.question = beforeContext + ' _______ ' + afterContext;
                  }
                }
              }
            }
          } catch (e) {
            // If anything goes wrong, leave the card as is
            debugLog('Error improving cloze card:', e);
          }
        }
      }
      
      // Ensure the answer isn't too long for a cloze card
      if (card.answer && card.answer.split(' ').length > 4) {
        // If answer is very long (more than 4 words), probably a misformatted cloze
        // Try to find the most important term to use as the answer
        const words = card.answer.split(/\s+/);
        
        // Look for important terms in the answer (longer words, capitalized words)
        let bestWord = '';
        let bestScore = 0;
        
        for (const word of words) {
          const cleanWord = word.replace(/[^\w]/g, '');
          if (cleanWord.length < 3) continue; // Skip very short words
          
          let wordScore = cleanWord.length; // Longer words score higher
          
          // Bonus for capitalized words (often important terms)
          if (/^[A-Z][a-z]/i.test(cleanWord)) {
            wordScore += 5;
          }
          
          // Bonus for technical-looking terms
          if (/[A-Z][a-z]+[A-Z]/.test(cleanWord)) { // CamelCase
            wordScore += 3;
          }
          
          if (wordScore > bestScore) {
            bestScore = wordScore;
            bestWord = cleanWord;
          }
        }
        
        // If we found a good candidate word, use it as the answer
        if (bestWord && bestWord.length > 3) {
          // Check that this word appears in the question
          if (card.question.toLowerCase().includes(bestWord.toLowerCase())) {
            card.answer = bestWord;
          }
        }
      }
      
      // Final check on cloze card quality
      if (card.type === 'cloze') {
        const parts = card.question.split('_______');
        
        // Mark cloze cards for removal if they:
        // 1. Don't have a blank
        // 2. Have a blank at the very beginning or end with no context
        // 3. Have blanks that are too close to the beginning or end
        if (!card.question.includes('_______') || 
            parts[0].trim().length < 5 || 
            (parts[1] && parts[1].trim().length < 5)) {
          card._shouldRemove = true;
        }
        
        // Ensure cloze card has a single blank (some models output multiple blanks)
        if ((card.question.match(/_______/g) || []).length > 1) {
          // Find the first blank and remove others
          const firstBlank = card.question.indexOf('_______');
          const lastPart = card.question.substring(firstBlank + 7);
          card.question = card.question.substring(0, firstBlank + 7) + lastPart.replace(/_______/g, card.answer);
        }
      }
      
      return card;
    })
    .filter(card => !card._shouldRemove); // Remove cards marked for removal
}

/**
 * Remove duplicate or very similar flashcards
 * @param {Array} flashcards - Array of flashcard objects
 * @returns {Array} - Deduplicated flashcards
 */
function deduplicateFlashcards(flashcards) {
  const uniqueFlashcards = [];
  const questionMap = new Map();
  
  // Simple deduplication by question similarity
  flashcards.forEach(card => {
    // Skip invalid cards
    if (!isValidFlashcard(card)) return;
    
    // Create a normalized version of the question for comparison
    const normalizedQ = card.question
      .toLowerCase()
      .replace(/[^\w\s]/g, '')  // Remove punctuation
      .replace(/\s+/g, ' ')     // Normalize whitespace
      .trim();
    
    // Check if we already have a very similar question
    let isDuplicate = false;
    
    for (const [existingQ, index] of questionMap.entries()) {
      // Calculate similarity
      const similarity = calculateSimilarity(existingQ, normalizedQ);
      
      if (similarity > 0.7) {  // 70% similarity threshold
        isDuplicate = true;
        
        // Keep the better card (prefer longer, more detailed answers that aren't truncated)
        const existingCard = uniqueFlashcards[index];
        const existingEndsWithEllipsis = existingCard.answer.endsWith('...');
        const newEndsWithEllipsis = card.answer.endsWith('...');
        
        // Prefer non-truncated answers
        if ((!newEndsWithEllipsis && existingEndsWithEllipsis) || 
            (!newEndsWithEllipsis && !existingEndsWithEllipsis && card.answer.length > existingCard.answer.length)) {
          uniqueFlashcards[index] = card;
        }
        break;
      }
    }
    
    if (!isDuplicate) {
      questionMap.set(normalizedQ, uniqueFlashcards.length);
      uniqueFlashcards.push(card);
    }
  });
  
  return uniqueFlashcards;
}

/**
 * Score flashcards by quality
 * @param {Object} card - Flashcard to score
 * @returns {number} - Quality score (0-100)
 */
function scoreFlashcard(card) {
  if (!isValidFlashcard(card)) return 0;
  
  let score = 40; // Start with a lower baseline score to be more selective
  
  // Question quality factors
  if (card.question.length > 15 && card.question.length < 150) score += 10;
  if (card.question.includes('?') && card.type !== 'cloze') score += 8;
  if (!card.question.includes('...')) score += 5;
  
  // Content quality - check for proper question structure
  if (card.type !== 'cloze' && 
      card.question.match(/^(What|How|Why|Define|Explain|Describe|Compare|When|Where)/i)) {
    score += 10; // Good question starts with an interrogative word
  }
  
  // Check for interrogative structure
  if (card.type !== 'cloze' && 
      card.question.match(/^(What is|How does|Why do|How can|What are|How did)/i)) {
    score += 5; // More specific, well-formed question structure
  }
  
  // Answer quality factors
  if (card.answer.length > 10 && card.answer.length < 250) score += 10;
  if (card.answer.length > 25) score += 5; // Prefer more detailed answers
  if (card.answer.match(/[.!?]$/)) score += 5; // Complete sentence
  if (!card.answer.includes('...')) score += 5;
  
  // Type-specific scoring
  if (card.type === 'definition') {
    // Definition cards should explain a clear term
    if (card.question.match(/^What is [A-Z][a-z]/)) score += 10;
    if (card.answer.length > 40) score += 5;
    // Check for completeness - good definition answers should include purpose/significance
    if (card.answer.match(/\b(used|purpose|enables|allows|important|significance)\b/i)) {
      score += 5; // Has purpose or significance explanation
    }
  } else if (card.type === 'cloze') {
    // Cloze cards should have good context around blank
    const parts = card.question.split('_______');
    if (parts.length === 2 && parts[0].trim().length > 15 && parts[1].trim().length > 15) {
      score += 15;
    }
    // Ensure answer is a significant term
    if (card.answer && card.answer.length > 4) {
      score += 5;
    }
    // Penalize answers that are too long for cloze cards
    if (card.answer && card.answer.split(' ').length > 3) {
      score -= 15;
    }
  }
  
  // Penalize certain patterns
  if (card.question.length < 15 || card.answer.length < 10) score -= 30;
  if (card.question.includes('undefined') || card.answer.includes('undefined')) score -= 50;
  if (card.question.includes('[object Object]') || card.answer.includes('[object Object]')) score -= 50;
  if (card.question.includes('"') || card.answer.includes('"')) score -= 20; // Leftover quotes
  if (card.question.includes("'") || card.answer.includes("'")) score -= 20; // Leftover quotes
  if (card.question.includes(',') && card.answer.includes(',')) score -= 10; // Likely JSON fragments
  if (card.question.includes('{') || card.answer.includes('{')) score -= 30;
  if (card.question.includes('}') || card.answer.includes('}')) score -= 30;
  
  // Penalize for generic placeholder content
  if (card.question.match(/\b[xX]\b/) || card.answer.match(/\b[xX]\b/)) score -= 20; // Likely a placeholder "X"
  
  // Calculate similarity between question and answer
  const similarity = calculateSimilarity(card.question, card.answer);
  if (similarity > 0.7) score -= 30; // Penalize high similarity
  
  // Cap score between 0-100
  return Math.max(0, Math.min(100, score));
}

/**
 * Score and sort flashcards by quality
 * @param {Array} flashcards - Array of flashcard objects
 * @param {number} minScore - Minimum acceptable score (0-100)
 * @returns {Array} - Scored and sorted flashcards
 */
function scoreAndSortFlashcards(flashcards, minScore = 60) {
  // Score each card
  const scoredCards = flashcards
    .map(card => ({
      ...card,
      _qualityScore: scoreFlashcard(card)
    }))
    .filter(card => card._qualityScore >= minScore);
  
  debugLog(`Quality scoring: ${flashcards.length} cards scored, ${scoredCards.length} passed the minimum threshold of ${minScore}`);
  
  // Log score distribution for debugging
  if (flashcards.length > 0 && debugLog) {
    const scores = flashcards.map(card => scoreFlashcard(card)).sort((a, b) => a - b);
    const min = scores[0];
    const max = scores[scores.length - 1];
    const avg = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    debugLog(`Score distribution - Min: ${min}, Max: ${max}, Avg: ${avg.toFixed(2)}`);
  }
  
  // Log card type distribution
  const typeCount = {
    definition: scoredCards.filter(card => card.type === 'definition').length,
    cloze: scoredCards.filter(card => card.type === 'cloze').length,
    custom: scoredCards.filter(card => card.type === 'custom').length
  };
  
  debugLog(`Card type distribution: Definition: ${typeCount.definition}, Cloze: ${typeCount.cloze}, Custom: ${typeCount.custom}`);
  
  // Sort by score (highest first)
  scoredCards.sort((a, b) => b._qualityScore - a._qualityScore);
  
  // Balance card types in the final selection
  let balancedCards = [];
  
  // Aim for at least 30% of each type if possible
  const minTypePercentage = 0.3;
  const totalCards = Math.min(scoredCards.length, 20); // Maximum 20 cards
  const minCardsPerType = Math.floor(totalCards * minTypePercentage);
  
  // First, add minimum cards of each type
  const definitionCards = scoredCards.filter(card => card.type === 'definition').slice(0, minCardsPerType);
  const clozeCards = scoredCards.filter(card => card.type === 'cloze').slice(0, minCardsPerType);
  const customCards = scoredCards.filter(card => card.type === 'custom').slice(0, minCardsPerType);
  
  balancedCards = [...definitionCards, ...clozeCards, ...customCards];
  
  // Then add remaining cards by quality score until we reach totalCards
  const remainingSlots = totalCards - balancedCards.length;
  if (remainingSlots > 0) {
    // Create a set of IDs we already included
    const includedCardIds = new Set(balancedCards.map(card => card._id ? card._id.toString() : card.question));
    
    // Add remaining top-quality cards
    const remainingCards = scoredCards
      .filter(card => {
        const cardId = card._id ? card._id.toString() : card.question;
        return !includedCardIds.has(cardId);
      })
      .slice(0, remainingSlots);
    
    balancedCards = [...balancedCards, ...remainingCards];
  }
  
  // Log final card distribution
  const finalTypeCount = {
    definition: balancedCards.filter(card => card.type === 'definition').length,
    cloze: balancedCards.filter(card => card.type === 'cloze').length,
    custom: balancedCards.filter(card => card.type === 'custom').length
  };
  
  debugLog(`Final card type distribution: Definition: ${finalTypeCount.definition}, Cloze: ${finalTypeCount.cloze}, Custom: ${finalTypeCount.custom}`);
  
  // Remove the score property from the final output
  return balancedCards.map(card => {
    const { _qualityScore, ...cleanCard } = card;
    return cleanCard;
  });
}

/**
 * Verify flashcard content against source text to avoid hallucinations
 * @param {Array} flashcards - Array of flashcard objects
 * @param {string} sourceText - The original source text
 * @returns {Array} - Flashcards verified against source
 */
function verifyContentAgainstSource(flashcards, sourceText = '') {
  // Skip verification if no source text is provided
  if (!sourceText || sourceText.trim().length === 0) {
    debugLog('No source text provided for content verification');
    return flashcards;
  }
  
  // Normalize source text for matching
  const normalizedSource = sourceText.toLowerCase();
  
  // Extract important technical terms from the source
  const potentialTerms = new Set();
  
  // Find proper nouns (often important in academic/technical text)
  const properNouns = normalizedSource.match(/\b[A-Z][a-z]{2,}\b/g) || [];
  properNouns.forEach(term => potentialTerms.add(term.toLowerCase()));
  
  // Find compound technical terms (often hyphenated or multi-word)
  const compoundTerms = normalizedSource.match(/\b[a-zA-Z][\w-]{2,}(?:\s+[\w-]{2,}){1,3}\b/g) || [];
  compoundTerms.forEach(term => {
    if (term.length > 7) { // Only longer compound terms
      potentialTerms.add(term.toLowerCase());
    }
  });
  
  debugLog(`Found ${potentialTerms.size} potential technical terms in the source document`);
  
  return flashcards.filter(card => {
    // Skip if card is invalid
    if (!isValidFlashcard(card)) return false;
    
    // Different verification strategies for different card types
    if (card.type === 'definition') {
      // For definition cards, extract the term being defined
      let keyTerms = [];
      if (card.question.match(/what is|define|explain/i)) {
        const matches = card.question.match(/(?:what is|define|explain)\s+([^?]+)\??$/i);
        if (matches && matches[1]) {
          const term = matches[1].trim().toLowerCase();
          keyTerms.push(term);
          
          // Also add individual words for multi-word terms
          if (term.includes(' ')) {
            const words = term.split(/\s+/);
            for (const word of words) {
              if (word.length > 4) keyTerms.push(word);
            }
          }
        }
      }
      
      // If we couldn't extract terms from question, look for significant words
      if (keyTerms.length === 0) {
        // Extract significant words from question (length > 4 characters)
        keyTerms = card.question.toLowerCase()
          .replace(/[^\w\s]/g, ' ')
          .split(/\s+/)
          .filter(word => word.length > 4);
      }
      
      // Check if key terms are present in source text
      const termFoundInSource = keyTerms.some(term => 
        normalizedSource.includes(term)
      );
      
      // For technical terms, check if they're in our extracted potential terms
      const isRecognizedTerm = keyTerms.some(term => 
        potentialTerms.has(term) || 
        [...potentialTerms].some(potentialTerm => 
          potentialTerm.includes(term) && term.length > 4
        )
      );
      
      // For answers, check if significant portions appear in source
      // Extract chunks of 4+ consecutive words from the answer
      const answerText = card.answer.toLowerCase();
      const answerChunks = [];
      
      // Create sliding window of 4-word chunks from the answer
      const answerWords = answerText.split(/\s+/);
      for (let i = 0; i <= answerWords.length - 4; i++) {
        const chunk = answerWords.slice(i, i + 4).join(' ');
        if (chunk.length > 15) { // Only chunks with substantial content
          answerChunks.push(chunk);
        }
      }
      
      // Check if any chunk is in the source text
      const answerContentInSource = 
        answerChunks.length === 0 || // Skip check if no chunks
        answerChunks.some(chunk => normalizedSource.includes(chunk));
      
      // Definition cards need both term verification and answer content verification
      return (termFoundInSource || isRecognizedTerm) && answerContentInSource;
    }
    else if (card.type === 'cloze') {
      // For cloze cards, check if the complete question with the answer filled in 
      // appears in the source text
      const questionWithAnswer = card.question.replace('_______', card.answer);
      
      // Try to find the complete sentence or most of it in the source
      const completeMatch = normalizedSource.includes(questionWithAnswer.toLowerCase());
      
      // If complete match found, this is ideal
      if (completeMatch) {
        return true;
      }
      
      // Otherwise, check if significant portions match
      // Split into parts before and after the blank
      const parts = card.question.split('_______');
      if (parts.length !== 2) return false; // Malformed cloze
      
      // Check for matches of text around the blank
      const beforeBlank = parts[0].trim().toLowerCase();
      const afterBlank = parts[1].trim().toLowerCase();
      
      // Check for 5+ word chunks around the blank
      const beforeWords = beforeBlank.split(/\s+/);
      const afterWords = afterBlank.split(/\s+/);
      
      // If we have sufficient context on both sides
      const hasSubstantialContext = beforeWords.length >= 3 && afterWords.length >= 3;
      
      // Check for context in source text
      const beforeChunk = beforeWords.slice(-Math.min(5, beforeWords.length)).join(' ');
      const afterChunk = afterWords.slice(0, Math.min(5, afterWords.length)).join(' ');
      
      const contextInSource = 
        (beforeChunk.length > 10 && normalizedSource.includes(beforeChunk)) ||
        (afterChunk.length > 10 && normalizedSource.includes(afterChunk));
      
      // Check if answer is a recognized term
      const answerInSource = normalizedSource.includes(card.answer.toLowerCase());
      
      // Cloze cards pass if they have substantial context that appears in source
      // and the answer word is also in the source text
      return hasSubstantialContext && contextInSource && answerInSource;
    }
    else {
      // For conceptual cards, check for content match in source
      const questionWords = card.question.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 4);
      
      // Consider matches from question words in source
      const questionContentMatch = questionWords.some(word => 
        normalizedSource.includes(word)
      );
      
      // Extract chunks from answer to verify in source
      const answerText = card.answer.toLowerCase();
      const answerChunks = [];
      
      // Create sliding window of 5-word chunks from the answer
      const answerWords = answerText.split(/\s+/);
      for (let i = 0; i <= answerWords.length - 5; i++) {
        const chunk = answerWords.slice(i, i + 5).join(' ');
        if (chunk.length > 20) { // Only chunks with substantial content
          answerChunks.push(chunk);
        }
      }
      
      // Check if any answer chunk is in the source text
      const answerContentInSource = 
        answerChunks.length === 0 || // Skip check if no chunks
        answerChunks.some(chunk => normalizedSource.includes(chunk));
      
      // Custom/conceptual cards need both question and answer verification
      return questionContentMatch && answerContentInSource;
    }
  });
}

/**
 * Master function to post-process and improve flashcard quality
 * @param {Array} flashcards - Raw flashcards to improve
 * @param {string} sourceText - Source document text
 * @returns {Array} - Improved, high-quality flashcards
 */
function processFlashcards(flashcards, sourceText = '') {
  debugLog(`Processing ${flashcards.length} flashcards for comprehensive quality improvement`);
  
  // Document structure analysis
  const documentStructure = analyzeDocumentStructure(sourceText);
  
  // Pattern extraction for specialized flashcards
  const patterns = extractSpecializedPatterns(sourceText);
  
  // Generate additional specialized flashcards
  const specializedFlashcards = generateSpecializedFlashcards(patterns);
  
  // Combine with original flashcards
  let allFlashcards = [...flashcards, ...specializedFlashcards];
  
  // Ensure we're working with an array
  if (!Array.isArray(allFlashcards)) {
    debugLog('Expected flashcards array, got:', typeof allFlashcards);
    allFlashcards = [];
  }
  
  // Apply each quality improvement step in sequence
  let improved = [...allFlashcards];
  
  // 1. Basic filtering - remove null/undefined cards
  improved = improved.filter(Boolean);
  
  // 2. Basic validation - ensure question and answer are strings
  improved = improved.map(card => ({
    ...card,
    question: String(card.question || '').trim(),
    answer: String(card.answer || '').trim(),
    type: card.type || 'custom',
    sourceText: card.sourceText || sourceText.substring(0, 500)
  }));
  
  // 3. Apply content sanitization
  improved = sanitizeContent(improved);
  
  // 4. Filter out empty or very short cards
  improved = improved.filter(card => 
    card.question && card.question.length > 5 &&
    card.answer && card.answer.length > 2
  );
  
  // 5. Ensure complete answers
  improved = ensureCompleteContent(improved);
  
  // 6. Improve question quality including header removal and duplicate detection
  improved = improveQuestionQuality(improved);
  
  // 7. Improve cloze cards
  improved = improveClozeCards(improved);
  
  // 8. Apply grammar and syntax fixes
  improved = improved.map(card => fixGrammarAndSyntax(card));
  
  // 9. Verify content against source text to avoid hallucinations
  improved = verifyContentAgainstSource(improved, sourceText);
  
  // 10. Deduplicate similar cards
  improved = deduplicateFlashcards(improved);
  
  // 11. Final check - score and sort by quality with type balancing
  improved = scoreAndSortFlashcards(improved);
  
  debugLog(`Quality improvement complete: ${allFlashcards.length} raw cards → ${improved.length} high-quality cards`);
  return improved;
}

module.exports = {
  processFlashcards,
  validateFlashcard: isValidFlashcard,
  sanitizeContent,
  ensureCompleteContent,
  improveQuestionQuality,
  improveClozeCards,
  deduplicateFlashcards,
  scoreAndSortFlashcards,
  calculateSimilarity,
  verifyContentAgainstSource,
  removeHeadingsAndSectionTitles,
  removeDuplicatedContent,
  fixGrammarAndSyntax,
  analyzeDocumentStructure,
  extractSpecializedPatterns,
  generateSpecializedFlashcards
};