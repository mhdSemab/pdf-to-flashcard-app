import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import HomePage from './pages/HomePage';
import PDFUploadPage from './pages/PDFUploadPage';
import FlashcardsPage from './pages/FlashcardsPage';
import DocumentPreviewPage from './pages/DocumentPreviewPageFixed';
import DocumentViewerPage from './pages/DocumentViewerPage';
import LoginPage from './pages/LoginPageDebug';
import RegisterPage from './pages/RegisterPage';
import { ensureTokenInHeaders } from './utils/auth';

// Protected route wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  // Ensure token is set in API headers for each protected route
  useEffect(() => {
    if (isAuthenticated) {
      ensureTokenInHeaders();
    }
  }, [isAuthenticated]);
  
  if (loading) {
    return <div className="flex justify-center items-center h-screen">Loading...</div>;
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }
  
  return children;
};

// Auth success callback route
const AuthCallback = () => {
  const { handleGoogleSuccess } = useAuth();
  const queryParams = new URLSearchParams(window.location.search);
  const token = queryParams.get('token');
  
  React.useEffect(() => {
    if (token) {
      handleGoogleSuccess(token);
    }
  }, [token, handleGoogleSuccess]);
  
  return <div className="flex justify-center items-center h-screen">Processing login...</div>;
};

function AppContent() {
  const { isAuthenticated } = useAuth();
  
  // Ensure token is set in API headers on app load
  useEffect(() => {
    if (isAuthenticated) {
      const token = localStorage.getItem('token');
      if (token) {
        console.log('Setting auth token in headers on app load');
      }
      ensureTokenInHeaders();
    }
  }, [isAuthenticated]);

  return (
    <div className="flex flex-col" style={{minHeight: '100vh'}}>
      <Header />
      <main className="container p-4" style={{flex: 1}}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/auth/success" element={<AuthCallback />} />
          <Route path="/auth/failure" element={<Navigate to="/login" />} />
          
          {/* Protected routes */}
          <Route 
            path="/upload" 
            element={
              <ProtectedRoute>
                <PDFUploadPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/flashcards" 
            element={
              <ProtectedRoute>
                <FlashcardsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/documents/:id" 
            element={
              <ProtectedRoute>
                <DocumentPreviewPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/view-document/:id" 
            element={
              <ProtectedRoute>
                <DocumentViewerPage />
              </ProtectedRoute>
            } 
          />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </Router>
  );
}

export default App;