// test-local-model.js
require('dotenv').config();
process.env.USE_LOCAL_MODEL = 'true';

// Import the services
const localModelService = require('./services/localModelService');
const aiService = require('./services/aiService');
const flashcardService = require('./services/flashcardService');
const { postProcessFlashcards } = require('./services/flashcardUtils');

// Simple text for testing
const testText = `
Transformers are neural network architectures that have become the foundation of modern natural language processing. 
Originally introduced in the paper "Attention Is All You Need" by Vaswani et al. (2017), transformers use a mechanism called self-attention to process sequential data.
Unlike earlier recurrent neural networks (RNNs) and long short-term memory networks (LSTMs), transformers process the entire sequence at once, allowing for more parallelization during training.
The key components of a transformer include multi-head attention, positional encoding, and feed-forward networks.
`;

// Test function
async function testLocalModel() {
  try {
    console.log("Testing local model service...");
    
    // Test direct text generation
    console.log("\n1. Testing direct text generation:");
    const prompt = "Generate a summary of the following text: " + testText;
    const generatedText = await localModelService.generateText(prompt);
    console.log("Generated text:", generatedText);
    
    // Test flashcard generation with each type (using flashcardService instead of direct aiService)
    console.log("\n2. Testing flashcard generation via flashcardService (hybrid approach):");
    const options = {
      method: 'hybrid',
      saveToDb: false,  // Don't save to DB for tests
      maxCards: 5       // Limit to 5 cards for testing
    };
    
    const hybridFlashcards = await flashcardService.generateFlashcards(
      testText, 
      'test-document-id', 
      'test-user-id',
      options
    );
    
    console.log(`Generated ${hybridFlashcards.length} hybrid flashcards:`, 
      JSON.stringify(hybridFlashcards, null, 2));
    
    // Test direct text generation for different flashcard types
    console.log("\n3. Testing direct text generation for definitions:");
    const defPrompt = `Create 3 definition flashcards from this text in JSON format. Each flashcard should have a "question" and "answer" field.
    
    Text: ${testText}
    
    FORMAT INSTRUCTIONS: Return a valid JSON array of objects. Each object must have a "question" and "answer" field. Example: [{"question": "What is X?", "answer": "X is Y"}]`;
    
    const defText = await localModelService.generateText(defPrompt);
    console.log("Definition generation result:", defText);
    
    // Extract flashcards from the generated text
    let definitionCards = [];
    try {
      // Try to directly parse as JSON
      definitionCards = JSON.parse(defText);
    } catch (e) {
      // If direct parsing fails, use our utility from aiService
      console.log("Direct JSON parsing failed, using createFlashcardsFromText utility");
      definitionCards = aiService.createFlashcardsFromText(defText, 'definition', testText);
    }
    
    // Apply post-processing improvements
    definitionCards = postProcessFlashcards(definitionCards, testText);
    console.log(`Extracted ${definitionCards.length} definition flashcards:`, 
      JSON.stringify(definitionCards, null, 2));
    
    // Test cloze generation
    console.log("\n4. Testing direct text generation for cloze questions:");
    const clozePrompt = `Create 3 cloze deletion flashcards from this text in JSON format. Each flashcard should have a "question" field with a blank (represented as "_______") and an "answer" field with the word that fills in the blank.
    
    Text: ${testText}
    
    FORMAT INSTRUCTIONS: Return a valid JSON array of objects. Each object must have a "question" and "answer" field. Example: [{"question": "A _______ is a type of neural network.", "answer": "transformer"}]`;
    
    const clozeText = await localModelService.generateText(clozePrompt);
    console.log("Cloze generation result:", clozeText);
    
    // Extract and process cloze flashcards
    let clozeCards = [];
    try {
      clozeCards = JSON.parse(clozeText);
    } catch (e) {
      clozeCards = aiService.createFlashcardsFromText(clozeText, 'cloze', testText);
    }
    clozeCards = postProcessFlashcards(clozeCards, testText);
    console.log(`Extracted ${clozeCards.length} cloze flashcards:`, 
      JSON.stringify(clozeCards, null, 2));
    
    console.log("\nAll tests completed!");
  } catch (error) {
    console.error("Test failed:", error);
  }
}

// Run the test
testLocalModel();