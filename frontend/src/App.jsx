import React, { useState, useEffect } from 'react';
import './App.css';
import Auth from './components/Auth';
import Dashboard from './components/dashboard';
import ReaderView from './components/ReaderView';

export default function App() {
  const [user, setUser] = useState(null);
  const [viewMode, setViewMode] = useState('READER'); // 'READER' or 'AUTHOR'

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      setViewMode(parsedUser.role === 'AUTHOR' ? 'AUTHOR' : 'READER');
    }
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setViewMode(userData.role === 'AUTHOR' ? 'AUTHOR' : 'READER');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (!user) {
    return <Auth onLoginSuccess={handleLoginSuccess} />;
  }

  if (user.role === 'AUTHOR' && viewMode === 'AUTHOR') {
    return (
      <Dashboard
        user={user}
        onLogout={handleLogout}
        onSwitchToReader={() => setViewMode('READER')}
      />
    );
  }

  return (
    <ReaderView
      user={user}
      onLogout={handleLogout}
      onSwitchToAuthor={() => setViewMode('AUTHOR')}
    />
  );
}