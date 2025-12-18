// src/components/pdf/PDFUploader.jsx
import React, { useState } from 'react';
import { uploadPDF } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const PDFUploader = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [documentId, setDocumentId] = useState(null);
  const { isAuthenticated, user } = useAuth();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      setError('');
    } else {
      setFile(null);
      setError('Please select a valid PDF file');
    }
  };



// client/src/components/pdf/PDFUploader.jsx
const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Check if the user is authenticated
    if (!isAuthenticated) {
      setError('You must be logged in to upload files');
      return;
    }
    
    // Add console logs to debug
    console.log('Submit triggered, file:', file);
    console.log('User is authenticated:', isAuthenticated);
    console.log('User info:', user);
    
    if (!file) {
      setError('Please select a PDF file');
      return;
    }
    
    setUploading(true);
    setError('');
    
    try {
      console.log('Sending request to backend via API service...');
      // Using the API service which handles auth headers automatically
      const responseData = await uploadPDF(file);
      
      console.log('Upload response:', responseData);
      setUploadSuccess(true);
      setDocumentId(responseData.documentId);
    } catch (error) {
      console.error('Upload error:', error);
      const errorMessage = error.response?.data?.error || 'Error uploading file';
      setError(errorMessage);
      if (errorMessage.includes('Authentication required')) {
        setError('Authentication failed. Please log out and log in again.');
      }
    } finally {
      setUploading(false);
    }
  };


  return (
    <div className="upload-container">
      <h2>Upload PDF</h2>
      
      {uploadSuccess ? (
        <div className="success-message">
            <p>PDF uploaded successfully!</p>
            <p>Document ID: {documentId}</p>
            <div className="action-buttons">
            <button 
                className="button-primary"
                onClick={() => window.location.href = `/documents/${documentId}`}
            >
                View Document
            </button>
            <button 
                className="button-secondary"
                onClick={() => {
                setFile(null);
                setUploadSuccess(false);
                setDocumentId(null);
                }}
            >
                Upload Another PDF
            </button>
            </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>
              Select PDF File
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
              className="file-input"
            />
            {error && <p className="error-message">{error}</p>}
          </div>
          
          <div className="upload-button-container">
            <button
              type="submit"
              disabled={!file || uploading}
              className={!file || uploading ? 'button-disabled' : 'button-primary'}
            >
              {uploading ? 'Uploading...' : 'Upload PDF'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PDFUploader;