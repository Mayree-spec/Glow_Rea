import React, { useState, useEffect } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function Auth({ onLoginSuccess }) {
  // mode: 'login' | 'register' | 'forgot' | 'reset'
  const [mode, setMode] = useState('login');
  const [resetToken, setResetToken] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Detect ?token=... when opening a password reset link from email
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (token) {
      setResetToken(token);
      setMode('reset');
    }
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setError('');
    setMessage('');
    setShowPassword(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const response = await fetch(`${API_BASE}/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: formData.email })
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Failed to send reset link');
        }
        setMessage(
          data.message ||
            'If an account with that email exists, a password reset link has been sent.'
        );
        return;
      }

      if (mode === 'reset') {
        if (formData.password.length < 6) {
          throw new Error('New password must be at least 6 characters.');
        }
        if (formData.password !== formData.confirmPassword) {
          throw new Error('Passwords do not match.');
        }

        const response = await fetch(`${API_BASE}/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: resetToken,
            newPassword: formData.password
          })
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Failed to reset password');
        }

        // Remove ?token=... and /reset-password from the URL cleanly
        window.history.replaceState({}, document.title, '/');
        setResetToken('');
        setFormData({ name: '', email: '', password: '', confirmPassword: '' });
        setMode('login');
        setMessage(data.message || 'Password reset successfully. You can now log in.');
        return;
      }

      // Login or Register
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email: formData.email, password: formData.password }
          : { name: formData.name, email: formData.email, password: formData.password };

      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const subtitleMap = {
    login: 'Welcome back! Log in to continue.',
    register: 'Create a reader account to start reading.',
    forgot: 'Enter your email and we’ll send you a reset link.',
    reset: 'Choose a new password for your account.'
  };

  const buttonLabelMap = {
    login: 'Log In',
    register: 'Sign Up',
    forgot: 'Send Reset Link',
    reset: 'Reset Password'
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-glow-greyDark text-white p-4">
      <div className="w-full max-w-md p-8 bg-glow-greyCard rounded-2xl shadow-2xl border border-glow-greyBorder">
        <h2 className="text-3xl font-bold text-center text-glow-pink mb-2">
          Elixir Creative
        </h2>
        <p className="text-center text-glow-greyText text-sm mb-6">
          {subtitleMap[mode]}
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/40 text-red-400 text-sm rounded-lg text-center">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-4 p-3 bg-green-500/10 border border-green-500/40 text-green-400 text-sm rounded-lg text-center">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-glow-greyText mb-1">
                Name
              </label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                className="w-full px-4 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-lg focus:outline-none focus:border-glow-pink text-white"
                placeholder="Your name"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <div>
              <label className="block text-xs font-semibold text-glow-greyText mb-1">
                Email
              </label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="w-full px-4 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-lg focus:outline-none focus:border-glow-pink text-white"
                placeholder="you@example.com"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'reset') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-glow-greyText">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-glow-pink hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-4 py-2 pr-10 bg-glow-greyDark border border-glow-greyBorder rounded-lg focus:outline-none focus:border-glow-pink text-white"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-glow-greyText hover:text-white transition-colors"
                  tabIndex="-1"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-glow-greyText mb-1">
                Confirm New Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                required
                value={formData.confirmPassword}
                onChange={handleChange}
                className="w-full px-4 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-lg focus:outline-none focus:border-glow-pink text-white"
                placeholder="••••••••"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 mt-2 bg-glow-pink hover:bg-glow-pinkHover text-white font-semibold rounded-lg transition-colors shadow-lg shadow-glow-pink/20 disabled:opacity-50"
          >
            {loading ? 'Processing...' : buttonLabelMap[mode]}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-glow-greyText">
          {mode === 'login' && (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-glow-pink font-semibold hover:underline ml-1"
              >
                Sign Up
              </button>
            </>
          )}

          {mode === 'register' && (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-glow-pink font-semibold hover:underline ml-1"
              >
                Log In
              </button>
            </>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                if (mode === 'reset') {
                  window.history.replaceState({}, document.title, '/');
                  setResetToken('');
                }
                switchMode('login');
              }}
              className="text-glow-pink font-semibold hover:underline"
            >
              Back to Log In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}