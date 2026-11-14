import React, { useState, useEffect } from 'react';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';

export default function App() {
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setShowAuth(false);
  };

  if (user) {
    return <Dashboard user={user} onLogout={handleLogout} />;
  }

  if (showAuth) {
    return <Auth onLoginSuccess={(userData) => setUser(userData)} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-glow-greyDark text-white p-4">
      <div className="w-full max-w-sm p-8 bg-glow-greyCard rounded-2xl shadow-2xl border border-glow-greyBorder text-center">
        <h1 className="text-4xl font-extrabold text-glow-pink mb-2">
          Glow Rea
        </h1>
        <p className="text-glow-greyText text-sm mb-8 italic">
          Believe in delusion
        </p>
        <button
          onClick={() => setShowAuth(true)}
          className="w-full py-3 bg-glow-pink hover:bg-glow-pinkHover text-white font-semibold rounded-full transition-all shadow-lg shadow-glow-pink/30 hover:scale-105"
        >
          Get Started
        </button>
      </div>
    </div>
  );
}
