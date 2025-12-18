import React from 'react';
import { Link } from 'react-router-dom';

const HomePage = () => {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">PDF to Flashcards Converter</h1>
        <p className="text-xl text-gray-600">
          Upload your PDF documents and automatically generate study flashcards
        </p>
      </div>
      
      <div className="flex justify-center mb-12">
        <Link
          to="/upload"
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg text-lg transition duration-300"
        >
          Get Started
        </Link>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-bold mb-3">Upload PDF</h3>
          <p className="text-gray-600">
            Simply upload your PDF documents - textbooks, lecture notes, articles, and more.
          </p>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-bold mb-3">Generate Flashcards</h3>
          <p className="text-gray-600">
            Our system automatically extracts key information and creates study flashcards.
          </p>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-bold mb-3">Study Effectively</h3>
          <p className="text-gray-600">
            Review your flashcards, organize them into decks, and track your progress.
          </p>
        </div>
      </div>
    </div>
  );
};

export default HomePage;