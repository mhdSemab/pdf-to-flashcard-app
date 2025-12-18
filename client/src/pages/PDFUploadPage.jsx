// src/pages/PDFUploadPage.jsx
import React from 'react';
import PDFUploader from '../components/pdf/PDFUploaderFixed';

const PDFUploadPage = () => {
  return (
    <div className="container">
      <h1 className="page-title">Upload PDF for Flashcard Conversion</h1>
      <p className="page-description">
        Upload your PDF documents and our system will automatically extract key information 
        and create flashcards to help you study more effectively.
      </p>
      <PDFUploader />
    </div>
  );
};

export default PDFUploadPage;