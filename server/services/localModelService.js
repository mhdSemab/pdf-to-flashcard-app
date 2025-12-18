// server/services/localModelService.js
const { pipeline, env } = require('@xenova/transformers');
const { debugLog } = require('./utils/flashcardCommon');

// Configure model caching
env.cacheDir = './models_cache';

// Model state
let model = null;
let isModelLoading = false;
let modelLoadingPromise = null;

/**
 * Initialize the local model for inference
 * This is done lazily on first request to avoid loading the model on startup
 */
async function initializeModel() {
  if (model) return model;
  
  if (isModelLoading) {
    // If model is already loading, wait for it
    return modelLoadingPromise;
  }
  
  console.log('Initializing local text generation model...');
  console.log('This may take a minute or two for the first run as the model is being downloaded...');
  isModelLoading = true;
  
  // Create a promise for the model loading so multiple requests can await it
  modelLoadingPromise = new Promise(async (resolve, reject) => {
    try {
      // Use a model that's publicly accessible without authentication
      // Flan-T5-base is a good balance of quality and resource requirements
      const generator = await pipeline('text2text-generation', 'Xenova/flan-t5-base');
      
      model = generator;
      console.log('Local model initialized successfully!');
      isModelLoading = false;
      resolve(model);
    } catch (error) {
      console.error('Error initializing local model:', error);
      isModelLoading = false;
      reject(error);
    }
  });
  
  return modelLoadingPromise;
}

/**
 * Generate text using the local model
 * @param {string} prompt - The prompt to generate from
 * @param {Object} options - Generation options
 * @returns {Promise<string>} - Generated text
 */
async function generateText(prompt, options = {}) {
  try {
    const generator = await initializeModel();
    
    // Improve the default settings for better generation quality and JSON formatting
    const defaultOptions = {
      max_new_tokens: 1024,  // Generate longer responses to accommodate full JSON
      temperature: 0.2,     // Lower temperature for more structured, predictable responses
      top_p: 0.85,          // Slightly lower top_p for more consistent outputs
      top_k: 40,            // Slightly tighter token selection for more coherence
      do_sample: true,      // Use sampling for more diverse responses
      num_beams: 5,         // Increased beam search for better coherence
      no_repeat_ngram_size: 3,  // Avoid repetition of longer phrases
      early_stopping: true,  // Stop when all beams reach an end token
      length_penalty: 1.0   // No length penalty to allow for complete JSON
    };
    
    const mergedOptions = { ...defaultOptions, ...options };
    
    // Enhance the prompt with better instructions for structured JSON
    let enhancedPrompt = prompt;
    if (prompt.includes("JSON format") && !prompt.includes("FORMAT INSTRUCTIONS")) {
      enhancedPrompt = `${prompt}\n\nFORMAT INSTRUCTIONS: Return a valid JSON array of objects. Each object must have a "question" and "answer" field. Example: [{"question": "What is X?", "answer": "X is Y"}]`;
    }
    
    debugLog(`Generating text for prompt: ${enhancedPrompt.substring(0, 100)}...`);
    const result = await generator(enhancedPrompt, mergedOptions);
    
    // Extract the generated text from the result
    const generatedText = result[0].generated_text;
    debugLog(`Generated text: ${generatedText.substring(0, 100)}...`);
    
    return generatedText;
  } catch (error) {
    console.error('Error generating text with local model:', error);
    throw error;
  }
}

module.exports = {
  generateText,
  initializeModel
};