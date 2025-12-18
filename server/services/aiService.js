// server/services/aiService.js
const localModelService = require('./localModelService');
const { processFlashcards } = require('./enhancedFlashcardUtils');
const { 
  isValidFlashcard, 
  validateFlashcardJSON, 
  sanitizeJSONString,
  debugLog 
} = require('./utils/flashcardCommon');

// Feature flag to control which processing pipeline to use
const USE_ENHANCED_PROCESSING = true;

/**
 * Create flashcards from text when direct JSON parsing fails
 * @param {string} text - Text response from API
 * @param {string} type - Flashcard type
 * @param {string} chunk - Original text chunk
 * @returns {Array} - Generated flashcards
 */
function createFlashcardsFromText(text, type, chunk) {
  // First attempt: Try to find and parse JSON in the text
  try {
    // Look for JSON patterns in the response text
    const jsonPatterns = [
      // Common patterns to detect JSON content in the response
      /\[\s*\{.*?\}\s*\]/s,           // Standard array pattern [{ ... }]
      /\{\s*"question".*?"answer".*?\}/s,  // Single object pattern
      /\[\s*\{\s*"question".*?}/s,    // Partial array pattern
      /\[.*?"question".*?\]/s         // Array with quoted properties
    ];
    
    // Try each pattern to find potential JSON
    for (const pattern of jsonPatterns) {
      const match = text.match(pattern);
      if (match) {
        // Try to fix common JSON formatting issues
        let jsonText = match[0]
          .replace(/'/g, '"')          // Replace single quotes with double quotes
          .replace(/,\s*\]/g, ']')     // Remove trailing commas in arrays
          .replace(/,\s*\}/g, '}')     // Remove trailing commas in objects
          .replace(/(['"])(\w+)(['"]):/g, '"$2":'); // Standardize property quotes
        
        try {
          const parsed = JSON.parse(jsonText);
          
          if (Array.isArray(parsed)) {
            const validCards = parsed.filter(card => 
              card && typeof card === 'object' && card.question && card.answer);
            
            if (validCards.length > 0) {
              // Make sure each card has the specified type
              return validCards.map(card => ({
                ...card,
                type: card.type || type
              }));
            }
          } else if (parsed && parsed.question && parsed.answer) {
            return [{
              ...parsed,
              type: parsed.type || type
            }];
          }
        } catch (e) {
          console.log(`JSON parsing attempt failed: ${e.message}`);
          // Continue to next pattern
        }
      }
    }
  } catch (error) {
    console.log("Error in JSON extraction attempts:", error);
    // Continue to text-based approaches
  }
  
  // Second attempt: Parse structured text formats
  const lines = text.split(/\n+/).filter(line => line.trim().length > 0);
  const flashcards = [];
  
  // Look for different Q&A patterns in the text
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Skip empty or too short lines
    if (line.length < 3) continue;
    
    // Pattern: "Q: ... A: ..." or "Question: ... Answer: ..." on the same line
    const singleLineQA = line.match(/^(?:Q|Question):\s*(.*?)\s*(?:A|Answer):\s*(.*)$/i);
    if (singleLineQA) {
      const [_, question, answer] = singleLineQA;
      if (question && answer) {
        flashcards.push({ 
          question: question.trim(), 
          answer: answer.trim(),
          type: type,
          sourceText: chunk.substring(0, 150) + '...'
        });
        continue;
      }
    }
    
    // Pattern: Q/Question on one line, A/Answer on next line
    if (line.match(/^(?:Q|Question):\s*(.*)/i) && i + 1 < lines.length) {
      const question = line.replace(/^(?:Q|Question):/i, '').trim();
      const nextLine = lines[i+1].trim();
      
      if (nextLine.match(/^(?:A|Answer):/i)) {
        const answer = nextLine.replace(/^(?:A|Answer):/i, '').trim();
        if (question && answer) {
          flashcards.push({ 
            question, 
            answer,
            type: type,
            sourceText: chunk.substring(0, 150) + '...'
          });
          i++; // Skip the answer line
          continue;
        }
      }
    }
    
    // Pattern: Numbered questions with answers
    const numberedQuestion = line.match(/^(\d+)[.)]?\s*(.*)/);
    if (numberedQuestion && i + 1 < lines.length) {
      const question = numberedQuestion[2].trim();
      if (question && !lines[i+1].match(/^\d+[.)]?\s*/)) {
        // Next line is probably the answer if it's not another numbered item
        const answer = lines[i+1].trim();
        if (answer) {
          flashcards.push({ 
            question, 
            answer,
            type: type,
            sourceText: chunk.substring(0, 150) + '...'
          });
          i++; // Skip the answer line
          continue;
        }
      }
    }
    
    // Pattern: Term: Definition format (for definition cards)
    if (type === 'definition' && line.includes(':')) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0 && colonIndex < line.length - 1) {
        const term = line.substring(0, colonIndex).trim();
        const definition = line.substring(colonIndex + 1).trim();
        
        if (term && definition && term.length > 1 && definition.length > 3) {
          flashcards.push({
            question: `What is ${term}?`,
            answer: definition,
            type: 'definition',
            sourceText: line
          });
          continue;
        }
      }
    }
    
    // Pattern: Cloze format with blanks (for cloze cards)
    if (type === 'cloze' && 
        (line.includes('_____') || line.includes('[BLANK]') || line.includes('____'))) {
      let question = line;
      let answer = '';
      
      // Look for the answer pattern
      const answerPattern = line.match(/Answer:\s*([^.]+)/) || 
                           line.match(/\[([^\]]+)\]/) ||
                           line.match(/ANSWER:\s*([^.]+)/i);
      
      if (answerPattern) {
        answer = answerPattern[1].trim();
        // Remove the answer from the question
        question = question.replace(/Answer:\s*[^.]+/i, '')
                         .replace(/\[[^\]]+\]/, '_______')
                         .replace(/ANSWER:\s*[^.]+/i, '');
      } else if (i + 1 < lines.length) {
        // Check if next line contains the answer
        const nextLine = lines[i+1].trim();
        if (nextLine.match(/^(Answer|A):/i)) {
          answer = nextLine.replace(/^(Answer|A):/i, '').trim();
          i++; // Skip the answer line
        } else if (!nextLine.match(/^Q:|^Question:/i) && 
                  !nextLine.includes('____') && 
                  nextLine.length < 50) {
          // If next line is short and not a question, it might be the answer
          answer = nextLine;
          i++;
        }
      }
      
      // Standardize blank format
      question = question
        .replace(/_{3,6}/g, '_______')
        .replace(/\[BLANK\]/g, '_______');
      
      if (question && answer) {
        flashcards.push({ 
          question, 
          answer,
          type: 'cloze',
          sourceText: chunk.substring(0, 300) // Include more context for verification
        });
        continue;
      }
    }
  }
  
  // If we still don't have enough flashcards, generate them from content
  if (flashcards.length < 2) {
    // Extract meaningful sentences
    const sentences = text.split(/[.\!?]/).filter(s => s.trim().length > 10);
    
    for (let i = 0; i < Math.min(sentences.length, 3); i++) {
      let sentence = sentences[i].trim();
      
      if (type === 'definition') {
        // Look for definitional statements
        if (sentence.match(/\b(is|are|means|refers to|defined as)\b/i)) {
          const match = sentence.match(/([^,;:]+?)\s+(is|are|means|refers to|defined as)\s+([^,;:]+)/i);
          if (match) {
            flashcards.push({
              question: `What is ${match[1].trim()}?`,
              answer: match[3].trim(),
              type: 'definition',
              sourceText: sentence
            });
            continue;
          }
        }
        // Default definition card if no pattern matched
        flashcards.push({
          question: `Define the concept described in: "${sentence.substring(0, 60)}..."`,
          answer: sentence,
          type: 'definition',
          sourceText: sentence
        });
      } else if (type === 'cloze') {
        // Create cloze by hiding an important word
        const words = sentence.split(/\s+/)
          .filter(w => w.length > 4 && !w.match(/^(the|and|that|this|with|from|it's|its|their|there|than)/i));
        
        if (words.length > 0) {
          const wordToHide = words[Math.floor(Math.random() * words.length)];
          try {
            flashcards.push({
              question: sentence.replace(new RegExp(`\\b${wordToHide}\\b`, 'i'), '_______'),
              answer: wordToHide,
              type: 'cloze',
              sourceText: sentence
            });
          } catch (e) {
            // If regex fails, use a simpler approach
            flashcards.push({
              question: sentence.replace(wordToHide, '_______'),
              answer: wordToHide,
              type: 'cloze',
              sourceText: sentence
            });
          }
        }
      } else { // custom
        // Create a conceptual question
        try {
          // Try to find capitalized terms like "Transformer" or "Neural Network"
          const capitalizedTerms = chunk.match(/\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})*\b/g) || [];
          const longWords = sentence.match(/\b[a-z]{5,}\b/g) || [];
          
          let keyTerms = [];
          if (capitalizedTerms.length > 0) {
            keyTerms = capitalizedTerms;
          } else if (longWords.length > 0) {
            keyTerms = longWords;
          } else {
            keyTerms = ['this concept'];
          }
          
          // Use a random key term from the content
          const term = keyTerms[Math.floor(Math.random() * keyTerms.length)];
          
          flashcards.push({
            question: `Explain ${term} in the context of this document`,
            answer: sentence,
            type: 'custom',
            sourceText: sentence
          });
        } catch (e) {
          // If regex error, use a simpler approach
          flashcards.push({
            question: `Explain the concept in this document`,
            answer: sentence,
            type: 'custom',
            sourceText: sentence
          });
        }
      }
    }
  }
  
  return flashcards;
}

/**
 * Creates enhanced, more specific AI prompts for flashcard generation
 * @param {string} type - The flashcard type to generate
 * @param {string} chunk - The text chunk to create flashcards from
 * @returns {string} - The optimized prompt
 */
function createEnhancedPrompt(type, chunk) {
  // Common instructions that apply to all flashcard types
  const commonInstructions = `
CORE INSTRUCTIONS:
1. Create EXACTLY 3 ${type}-style flashcards from the text below
2. NEVER use placeholder text or template language (e.g., "X is Y")
3. ONLY create cards for content that actually appears in the text (do not hallucinate or invent)
4. NEVER include section numbers, titles, or headers in questions or answers
5. NEVER duplicate text within a question (e.g., "What is Plant Basics Plant Basics?")
6. NEVER combine multiple separate concepts into one flashcard
7. NEVER include markup or formatting in content
8. ENSURE question and answer have proper grammar and syntax
9. Your output MUST be in valid JSON format as shown in examples
  `;

  // Type-specific instructions
  let specificInstructions = '';
  let examples = '';

  if (type === 'definition') {
    specificInstructions = `
DEFINITION CARD INSTRUCTIONS:
1. Each question must isolate a SINGLE key term or concept from the text
2. Format questions as "What is [term]?" or "What are [terms]?" with proper singular/plural agreement
3. If term is plural (e.g., "methods"), use "What are methods?" NOT "What is methods?"
4. Answer must provide a COMPLETE definition with essential components (2-3 sentences)
5. Include both WHAT the term is and its PURPOSE or SIGNIFICANCE
6. Remove any section titles that may appear before the term (e.g., "Chapter 5: Photosynthesis" → "What is photosynthesis?")
7. Check that terms actually appear verbatim in the source text
    `;

    examples = `
EXAMPLES:
[
  {"question": "What is photosynthesis?", "answer": "The process by which plants convert light energy into chemical energy to fuel their activities. It uses sunlight, water, and carbon dioxide to produce glucose and oxygen, and is essential for plant survival and oxygen production on Earth.", "type": "definition"},
  {"question": "What are perennials?", "answer": "Plants that live for more than two years, returning each spring from the same root system. Unlike annuals, perennials don't need to be replanted each year, making them a low-maintenance option for gardens with established borders and beds.", "type": "definition"},
  {"question": "What is soil pH?", "answer": "A measure of soil acidity or alkalinity on a scale from 0-14, with 7 being neutral. Soil pH affects nutrient availability to plants, with most garden plants preferring slightly acidic to neutral soil (pH 6-7) for optimal growth and development.", "type": "definition"}
]`;
  } else if (type === 'cloze') {
    specificInstructions = `
CLOZE DELETION INSTRUCTIONS:
1. Create fill-in-the-blank sentences using "_______" (exactly 7 underscores) as the blank
2. Choose complete, grammatically correct sentences that appear in the text
3. Replace ONE important term (usually 1-2 words) with the blank
4. Ensure sufficient context before AND after the blank (at least 5-10 words on both sides)
5. Never place blanks at the very beginning or end of sentences
6. The answer must be EXACTLY the single word/term that fills the blank
7. Choose terms that are central to understanding the main concepts
8. Avoid blanking out basic/common words - focus on meaningful technical terms
    `;

    examples = `
EXAMPLES:
[
  {"question": "The process of _______ allows plants to convert sunlight into chemical energy stored in glucose molecules.", "answer": "photosynthesis", "type": "cloze"},
  {"question": "During protein synthesis, _______ carries the genetic code from DNA in the nucleus to ribosomes in the cytoplasm.", "answer": "mRNA", "type": "cloze"},
  {"question": "Soil with a pH below 7 is considered _______, while soil with a pH above 7 is considered alkaline.", "answer": "acidic", "type": "cloze"}
]`;
  } else { // custom
    specificInstructions = `
CONCEPTUAL QUESTION INSTRUCTIONS:
1. Create higher-order questions focusing on "how", "why", or relationships between concepts
2. Questions should test understanding, not just recall of definitions
3. Format as open-ended questions (e.g., "How does X affect Y?", "Why is X important for Y?")
4. Questions must be CONCISE (under 80 characters) and focused on ONE specific concept
5. Answers must include a COMPLETE explanation (2-3 sentences) with essential components
6. Answers should explain the underlying mechanisms, significance, or functional relationships
7. Prefer questions about processes, comparisons, cause-effect, or practical applications
    `;

    examples = `
EXAMPLES:
[
  {"question": "How do plants adapt to drought conditions?", "answer": "Plants adapt to drought by developing deeper root systems to access water in lower soil layers. Many species also reduce water loss by closing stomata, developing waxy leaf coatings, or shedding leaves entirely during extreme drought periods.", "type": "custom"},
  {"question": "Why is crop rotation important for soil health?", "answer": "Crop rotation prevents soil nutrient depletion by alternating plants with different nutritional needs. It also interrupts pest and disease cycles by changing host plants, reducing the need for chemical interventions while maintaining soil structure and organic matter content.", "type": "custom"},
  {"question": "How does temperature affect seed germination?", "answer": "Temperature affects germination by influencing enzyme activity and metabolic rates within the seed. Most seeds have an optimal temperature range for germination, with temperatures that are too low slowing the process and temperatures that are too high potentially damaging essential proteins.", "type": "custom"}
]`;
  }
  
  // Negative examples - the types of output we want to avoid
  const negativeExamples = `
NEGATIVE EXAMPLES (DO NOT CREATE CARDS LIKE THESE):
- "What is Chapter 5 Plant Growth and Development?" (includes section title)
- "What is Photosynthesis The Process of Energy Conversion?" (duplicated content)
- "What is [term]?" (template language)
- "The _______ is a structure that..." (blank at beginning)
- "Plants require sunlight, water, and _______." (insufficient context after blank)
`;

  // Create the full prompt
  return `${commonInstructions}${specificInstructions}${negativeExamples}

Text: ${chunk}

${examples}`;
}

/**
 * Generate flashcards with AI using local model or external API
 * @param {string} text - Text to generate flashcards from
 * @param {string} documentId - Optional document ID
 * @returns {Promise<Array>} - Generated flashcards
 */
async function generateFlashcardsWithAI(text, documentId = '') {
  try {
    console.log('Generating flashcards with AI...');
    
    // Check if text is valid
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      console.warn('Invalid or empty text provided for flashcard generation');
      return [];
    }
    
    // For large texts, we'll process chunks to avoid token limits
    const MAX_CHUNK_LENGTH = 1500;
    let flashcards = [];
    
    // Split text into manageable chunks if needed
    let chunks = [];
    if (text.length > MAX_CHUNK_LENGTH) {
      // Split by paragraphs first
      const paragraphs = text.split(/\n\s*\n/);
      
      let currentChunk = '';
      for (const paragraph of paragraphs) {
        if ((currentChunk + paragraph).length < MAX_CHUNK_LENGTH) {
          currentChunk += paragraph + '\n\n';
        } else {
          if (currentChunk) chunks.push(currentChunk.trim());
          
          // If a single paragraph is too long, split it
          if (paragraph.length > MAX_CHUNK_LENGTH) {
            // Split by sentences
            const sentences = paragraph.split(/(?<=[.\!?])\s+/);
            currentChunk = '';
            
            for (const sentence of sentences) {
              if ((currentChunk + sentence).length < MAX_CHUNK_LENGTH) {
                currentChunk += sentence + ' ';
              } else {
                if (currentChunk) chunks.push(currentChunk.trim());
                currentChunk = sentence + ' ';
              }
            }
          } else {
            currentChunk = paragraph + '\n\n';
          }
        }
      }
      
      if (currentChunk) chunks.push(currentChunk.trim());
    } else {
      chunks = [text];
    }
    
    console.log(`Processing ${chunks.length} text chunks for flashcard generation`);
    
    // Process each chunk with different flashcard types
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      console.log(`Processing chunk ${i+1}/${chunks.length} (${chunk.length} chars)`);
      
      // Generate different types of flashcards for variety
      const types = ['definition', 'cloze', 'custom'];
      
      for (const type of types) {
        try {
          // Use the enhanced prompts for better quality and diversity
          const prompt = createEnhancedPrompt(type, chunk);
          
          // Log prompt sample for debugging
          console.log(`Using enhanced prompt for ${type} flashcards. Prompt sample: ${prompt.substring(0, 200)}...`);
          
          // Generate text using local model
          const generatedText = await localModelService.generateText(prompt);
          
          // Parse flashcards from generated text
          let chunkFlashcards = [];
          
          try {
            // First try direct JSON parsing
            const parsed = JSON.parse(generatedText);
            if (Array.isArray(parsed)) {
              chunkFlashcards = parsed;
            } else if (parsed && typeof parsed === 'object') {
              chunkFlashcards = [parsed];
            }
          } catch (parseError) {
            // If JSON parsing fails, use our text parsing utility
            chunkFlashcards = createFlashcardsFromText(generatedText, type, chunk);
          }
          
          // Add metadata to each flashcard
          chunkFlashcards = chunkFlashcards.map(card => ({
            ...card,
            type: card.type || type,  // Ensure type is included, preferring any explicitly set type
            documentId: documentId,
            sourceText: card.sourceText || chunk.substring(0, 300) // More context for better verification
          }));
          
          // Add to our collection
          flashcards = [...flashcards, ...chunkFlashcards];
          
          console.log(`Generated ${chunkFlashcards.length} ${type} flashcards from chunk ${i+1}`);
        } catch (typeError) {
          console.error(`Error generating ${type} flashcards for chunk ${i+1}:`, typeError);
        }
      }
    }
    
    // Apply post-processing to improve quality
    console.log('Applying quality improvements to flashcards');
    
    // Use the enhanced quality processing if enabled
    if (USE_ENHANCED_PROCESSING) {
      console.log('Using enhanced flashcard quality processing');
      flashcards = processFlashcards(flashcards, text);
    } else {
      console.log('Using standard flashcard quality processing');
      // Create basic flashcards directly from the text if enhanced processing is disabled
      const keyTerms = [];
      for (const term of keyTerms) {
        flashcards.push({
          question: `What is ${term.term}?`,
          answer: term.definition,
          type: 'definition',
          sourceText: term.context
        });
      }
    }
    
    // Log card type distribution
    const typeCount = {
      definition: flashcards.filter(card => card.type === 'definition').length,
      cloze: flashcards.filter(card => card.type === 'cloze').length,
      custom: flashcards.filter(card => card.type === 'custom').length
    };
    
    console.log(`Final card type distribution: Definition: ${typeCount.definition}, Cloze: ${typeCount.cloze}, Custom: ${typeCount.custom}`);
    console.log(`Successfully generated ${flashcards.length} flashcards with AI`);
    
    return flashcards;
  } catch (error) {
    console.error('Error in AI flashcard generation:', error);
    throw error;
  }
}

module.exports = {
  createFlashcardsFromText,
  generateFlashcardsWithAI
};