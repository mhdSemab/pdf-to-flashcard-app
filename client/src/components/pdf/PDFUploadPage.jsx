import React from 'react';
import PDFUploader from '../components/pdf/PDFUploader';

const PDFUploadPage = () => {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold text-center mb-8">
        Upload PDF for Flashcard Conversion
      </h1>
      <PDFUploader />
    </div>
  );
};

export default PDFUploadPage;