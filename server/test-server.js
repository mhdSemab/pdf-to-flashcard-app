// test-server.js
// This is a minimal test server to verify basic Express functionality

const express = require('express');
const app = express();
const PORT = 5001;

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// Basic middleware
app.use(express.json());

// Basic route
app.get('/', (req, res) => {
  console.log('Root route accessed');
  res.status(200).send('Test server is running');
});

// Echo route
app.post('/echo', (req, res) => {
  console.log('Echo route accessed with body:', req.body);
  res.json({
    message: 'Echo response',
    receivedData: req.body,
    timestamp: new Date()
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Test server running on port ${PORT}`);
  console.log(`Test API is available at http://localhost:${PORT}`);
});