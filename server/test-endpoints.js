// test-endpoints.js
// This script tests the server endpoints independently of the frontend

const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');
const path = require('path');

const BASE_URL = 'http://localhost:3001';

// Test the health endpoint
async function testHealth() {
  try {
    console.log('\n=== Testing Health Endpoint ===');
    const response = await axios.get(`${BASE_URL}/health`);
    console.log('Health Status:', response.status);
    console.log('Response:', response.data);
    return true;
  } catch (error) {
    console.error('Health endpoint error:', error.message);
    return false;
  }
}

// Test the root endpoint
async function testRoot() {
  try {
    console.log('\n=== Testing Root Endpoint ===');
    const response = await axios.get(BASE_URL);
    console.log('Root Status:', response.status);
    console.log('Response:', response.data);
    return true;
  } catch (error) {
    console.error('Root endpoint error:', error.message);
    return false;
  }
}

// Test the documents API test endpoint
async function testDocumentsAPI() {
  try {
    console.log('\n=== Testing Documents API ===');
    const response = await axios.get(`${BASE_URL}/api/documents/test`);
    console.log('Documents API Status:', response.status);
    console.log('Response:', response.data);
    return true;
  } catch (error) {
    console.error('Documents API error:', error.message);
    return false;
  }
}

// Test file upload
async function testFileUpload() {
  try {
    console.log('\n=== Testing File Upload ===');
    
    // Check for a sample PDF
    const samplePdfPath = path.join(__dirname, 'sample.pdf');
    if (!fs.existsSync(samplePdfPath)) {
      console.log('Sample PDF not found, creating a simple one...');
      // Create simple dummy PDF content if no sample exists
      fs.writeFileSync(samplePdfPath, 'Dummy PDF content for testing');
    }
    
    const formData = new FormData();
    formData.append('pdf', fs.createReadStream(samplePdfPath));
    
    console.log('Sending file upload request...');
    const response = await axios.post(`${BASE_URL}/api/documents/upload`, formData, {
      headers: {
        ...formData.getHeaders()
      },
      timeout: 10000
    });
    
    console.log('Upload Status:', response.status);
    console.log('Response:', response.data);
    
    // Save document ID for further testing
    const documentId = response.data.documentId;
    console.log('Document ID for further testing:', documentId);
    return documentId;
  } catch (error) {
    console.error('File upload error:', error.message);
    if (error.response) {
      console.error('Error response data:', error.response.data);
      console.error('Error response status:', error.response.status);
    }
    return null;
  }
}

// Test document status
async function testDocumentStatus(documentId) {
  if (!documentId) {
    console.log('\n=== Skipping Document Status Test (no document ID) ===');
    return;
  }
  
  try {
    console.log(`\n=== Testing Document Status for ID: ${documentId} ===`);
    const response = await axios.get(`${BASE_URL}/api/documents/${documentId}/status`);
    console.log('Status Check Status:', response.status);
    console.log('Response:', response.data);
  } catch (error) {
    console.error('Document status error:', error.message);
  }
}

// Run all tests
async function runTests() {
  console.log('Starting endpoint tests...');
  
  // Test basic connectivity first
  const isHealthy = await testHealth();
  const rootWorks = await testRoot();
  
  if (!isHealthy && !rootWorks) {
    console.error('\n❌ SERVER IS NOT RESPONDING TO BASIC REQUESTS');
    console.log('Possible issues:');
    console.log('1. Server is not running on port 5000');
    console.log('2. Firewall is blocking connections');
    console.log('3. Server crashed on startup');
    console.log('\nTry running the test-server.js to verify basic Express functionality:');
    console.log('  node test-server.js');
    return;
  }
  
  // Test API endpoints
  await testDocumentsAPI();
  
  // Test file upload and document processing
  const documentId = await testFileUpload();
  await testDocumentStatus(documentId);
  
  console.log('\nTesting complete!');
}

// Execute the tests
runTests().catch(error => {
  console.error('Test runner error:', error);
});