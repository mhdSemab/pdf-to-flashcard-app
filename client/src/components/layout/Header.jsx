import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const Header = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);

  const toggleDropdown = () => setShowDropdown(!showDropdown);
  const closeDropdown = () => setShowDropdown(false);

  return (
    <header className="bg-primary-600 text-white shadow-md sticky top-0 z-50">
      <div className="container py-4 flex justify-between items-center">
        <Link to="/" className="text-xl font-bold flex items-center group">
          <span className="mr-2 transform group-hover:rotate-12 transition-transform duration-300">📚</span>
          <span>PDF to Flashcards</span>
        </Link>
        <nav>
          <ul className="flex space-x-2 md:space-x-6 items-center">
            <li>
              <Link to="/" className="hover:text-primary-100 px-3 py-2 rounded-md hover:bg-primary-700 transition-colors duration-200">
                Home
              </Link>
            </li>
            
            {isAuthenticated ? (
              <>
                <li>
                  <Link to="/upload" className="hover:text-primary-100 px-3 py-2 rounded-md hover:bg-primary-700 transition-colors duration-200">
                    Upload PDF
                  </Link>
                </li>
                <li>
                  <Link to="/flashcards" className="hover:text-primary-100 px-3 py-2 rounded-md hover:bg-primary-700 transition-colors duration-200">
                    My Flashcards
                  </Link>
                </li>
                <li className="relative">
                  <button 
                    onClick={toggleDropdown}
                    className="flex items-center space-x-2 hover:text-primary-100 focus:outline-none focus:ring-2 focus:ring-primary-300 
                    focus:ring-offset-2 focus:ring-offset-primary-600 px-3 py-2 rounded-md hover:bg-primary-700 transition-colors duration-200"
                    aria-expanded={showDropdown}
                    aria-haspopup="true"
                  >
                    <div className="h-8 w-8 rounded-full bg-primary-800 flex items-center justify-center shadow-inner">
                      {user?.profileImage ? (
                        <img 
                          src={user.profileImage} 
                          alt={user.username || 'User'} 
                          className="h-8 w-8 rounded-full"
                        />
                      ) : (
                        <span className="font-medium">{user?.username?.charAt(0)?.toUpperCase() || 'U'}</span>
                      )}
                    </div>
                    <span className="hidden md:inline">{user?.username || 'User'}</span>
                  </button>
                  
                  {showDropdown && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-10 text-secondary-800 border border-secondary-200">
                      <Link 
                        to="/profile" 
                        className="block px-4 py-2 text-sm hover:bg-secondary-100 transition-colors duration-150"
                        onClick={closeDropdown}
                      >
                        Profile
                      </Link>
                      <button 
                        onClick={() => {
                          closeDropdown();
                          logout();
                        }}
                        className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors duration-150"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link 
                    to="/login" 
                    className="px-3 py-2 hover:text-primary-100 rounded-md hover:bg-primary-700 transition-colors duration-200"
                  >
                    Log In
                  </Link>
                </li>
                <li>
                  <Link 
                    to="/register" 
                    className="bg-white text-primary-700 px-4 py-2 rounded-md hover:bg-primary-50 transition-colors duration-200 
                    shadow-sm font-medium border border-transparent hover:border-primary-200"
                  >
                    Sign Up
                  </Link>
                </li>
              </>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
};

export default Header;