import React, { useState, useEffect } from 'react';
import {
  Plus,
  Book,
  FileText,
  Trash2,
  Globe,
  Lock,
  Menu,
  X,
  BookOpen,
  LogOut,
  Sparkles,
  BookDown,
  Copy,
  Check
} from 'lucide-react';
import StoryEditor from './StoryEditor';
import AuthorSubscriptionPanel from './AuthorSubscriptionPanel';
import ThemeToggle from './ThemeToggle';
import { downloadStoryAsEpub, formatStoryBlurbForWattpad } from '../utils/publishingTools';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getCoverSrc = (coverUrl) => {
  if (!coverUrl) return '';
  if (coverUrl.startsWith('http://localhost:5000')) {
    return `${API_BASE}${coverUrl.replace('http://localhost:5000', '')}`;
  }
  return coverUrl.startsWith('http') ? coverUrl : `${API_BASE}${coverUrl}`;
};

export default function Dashboard({ user, onLogout, onSwitchToReader }) {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedStory, setSelectedStory] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Publishing Tools State
  const [exportingStoryId, setExportingStoryId] = useState(null);
  const [copiedStoryId, setCopiedStoryId] = useState(null);
  const [publishError, setPublishError] = useState('');

  // New Story Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [isPremium, setIsPremium] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchMyStories();
  }, []);

  const fetchMyStories = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/my-stories`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setStories(data);
      }
    } catch (err) {
      console.error('Failed to fetch stories', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateStory = async (e) => {
    e.preventDefault();
    setCreating(true);
    const token = localStorage.getItem('token');

    try {
      const response = await fetch(`${API_BASE}/api/stories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title, description, genre, isPremium })
      });

      if (response.ok) {
        setTitle('');
        setDescription('');
        setIsPremium(false);
        setShowCreateModal(false);
        fetchMyStories();
      }
    } catch (err) {
      console.error('Failed to create story', err);
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePublish = async (storyId, currentStatus) => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/stories/${storyId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ published: !currentStatus })
      });

      if (response.ok) {
        setStories((prev) =>
          prev.map((s) => (s.id === storyId ? { ...s, published: !currentStatus } : s))
        );
      }
    } catch (err) {
      console.error('Failed to toggle publish status', err);
    }
  };

  const handleToggleStoryPremium = async (storyId, currentPremium) => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/stories/${storyId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ isPremium: !currentPremium })
      });

      if (response.ok) {
        setStories((prev) =>
          prev.map((s) => (s.id === storyId ? { ...s, isPremium: !currentPremium } : s))
        );
      }
    } catch (err) {
      console.error('Failed to toggle premium status', err);
    }
  };

  const handleExportEpub = async (story) => {
    setPublishError('');
    setExportingStoryId(story.id);
    const token = localStorage.getItem('token');

    try {
      const res = await fetch(`${API_BASE}/api/stories/${story.id}/chapters`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load chapters for EPUB export');
      }

      const chapters = Array.isArray(data) ? data : [];
      await downloadStoryAsEpub(story, chapters, user?.name || 'Author');
    } catch (err) {
      console.error('Failed to export EPUB', err);
      setPublishError(err.message || 'Failed to export EPUB');
    } finally {
      setExportingStoryId(null);
    }
  };

  const handleCopyWattpadBlurb = async (story) => {
    setPublishError('');
    const text = formatStoryBlurbForWattpad(story, user?.name || 'Author');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedStoryId(story.id);
      setTimeout(() => {
        setCopiedStoryId((prev) => (prev === story.id ? null : prev));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy Wattpad blurb', err);
      setPublishError('Clipboard access failed. Try copying manually.');
    }
  };

  const handleDeleteStory = async (storyId, storyTitle) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${storyTitle}" and all of its chapters? This cannot be undone.`
    );
    if (!confirmed) return;

    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/stories/${storyId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        setStories((prev) => prev.filter((s) => s.id !== storyId));
      }
    } catch (err) {
      console.error('Failed to delete story', err);
    }
  };

  if (selectedStory) {
    return (
      <StoryEditor
        story={selectedStory}
        onBack={() => {
          setSelectedStory(null);
          fetchMyStories();
        }}
      />
    );
  }

  return (
    <div
      className="min-h-screen p-4 sm:p-6 md:p-10 transition-colors"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Header */}
      <header
        className="max-w-6xl mx-auto border-b pb-4 sm:pb-6"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight"
              style={{ color: 'var(--accent)' }}
            >
              Elixir
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Author Dashboard
            </p>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden sm:flex items-center gap-3">
            <ThemeToggle />
            {onSwitchToReader && (
              <button
                type="button"
                onClick={onSwitchToReader}
                className="flex items-center gap-1.5 px-4 py-2 border text-xs font-semibold rounded-lg transition-colors"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                <BookOpen size={14} /> Reader Library
              </button>
            )}
            <span className="text-sm hidden md:inline" style={{ color: 'var(--text-muted)' }}>
              Logged in as <strong style={{ color: 'var(--text-h)' }}>{user.name}</strong>
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg transition-colors border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)'
              }}
            >
              <LogOut size={14} /> Log Out
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="sm:hidden p-2 border rounded-lg transition-colors"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)'
            }}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div
            className="sm:hidden mt-4 pt-4 border-t flex flex-col gap-2.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Logged in as <strong style={{ color: 'var(--text-h)' }}>{user.name}</strong>
              </span>
              <ThemeToggle />
            </div>
            {onSwitchToReader && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSwitchToReader();
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border text-sm font-semibold rounded-lg transition-colors"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                <BookOpen size={16} /> Reader Library
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLogout();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border text-sm rounded-lg transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)'
              }}
            >
              <LogOut size={16} /> Log Out
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto mt-6 sm:mt-8 space-y-10">
        <div>
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
            <h2 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-h)' }}>
              Your Stories
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 font-semibold rounded-lg transition-all shadow-lg text-sm"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Plus size={18} /> New Story
            </button>
          </div>

          {publishError && (
            <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400 flex items-center justify-between gap-3">
              <span>{publishError}</span>
              <button
                type="button"
                onClick={() => setPublishError('')}
                className="hover:opacity-80"
                style={{ color: 'var(--text-h)' }}
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Story Grid */}
          {loading ? (
            <div className="text-center py-12 text-sm" style={{ color: 'var(--text-muted)' }}>
              Loading your stories...
            </div>
          ) : stories.length === 0 ? (
            <div
              className="border rounded-2xl p-8 sm:p-12 text-center shadow-lg"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <Book size={44} className="mx-auto mb-4 opacity-80" style={{ color: 'var(--accent)' }} />
              <h3 className="text-lg sm:text-xl font-semibold mb-2" style={{ color: 'var(--text-h)' }}>
                No stories written yet
              </h3>
              <p className="text-xs sm:text-sm max-w-sm mx-auto mb-6" style={{ color: 'var(--text-muted)' }}>
                Start unleashing your imagination by creating your very first story card.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="w-full sm:w-auto px-6 py-2.5 font-semibold rounded-lg transition-all shadow-lg text-sm"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Create Story
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {stories.map((story) => {
                const isExporting = exportingStoryId === story.id;
                const isCopied = copiedStoryId === story.id;
                const coverSrc = getCoverSrc(story.coverUrl);

                return (
                  <div
                    key={story.id}
                    className="border rounded-xl overflow-hidden flex flex-col justify-between transition-all shadow-lg"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    {coverSrc && (
                      <img
                        src={coverSrc}
                        alt={story.title}
                        className="w-full h-40 object-cover border-b"
                        style={{ borderColor: 'var(--border)' }}
                      />
                    )}
                    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start gap-2 mb-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="text-xs px-2.5 py-1 border rounded-full font-medium"
                              style={{
                                backgroundColor: 'var(--accent-bg)',
                                borderColor: 'var(--accent-border)',
                                color: 'var(--accent)'
                              }}
                            >
                              {story.genre || 'General'}
                            </span>
                            {story.isPremium && (
                              <span
                                className="text-xs px-2.5 py-1 border rounded-full font-semibold inline-flex items-center gap-1"
                                style={{
                                  backgroundColor: 'var(--accent-bg)',
                                  borderColor: 'var(--accent-border)',
                                  color: 'var(--accent)'
                                }}
                              >
                                <Sparkles size={11} /> Premium
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                              <FileText size={14} /> {story._count?.chapters || 0}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteStory(story.id, story.title)}
                              title="Delete story"
                              aria-label={`Delete ${story.title}`}
                              className="hover:text-red-400 transition-colors p-1.5 rounded-md hover:bg-red-500/10"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold mb-2 break-words" style={{ color: 'var(--text-h)' }}>
                          {story.title}
                        </h3>
                        <p className="text-sm line-clamp-3 mb-4" style={{ color: 'var(--text-muted)' }}>
                          {story.description || 'No description provided.'}
                        </p>
                      </div>

                      <div
                        className="pt-4 border-t space-y-3 text-xs"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(story.id, story.published)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-colors border ${
                                story.published
                                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/20'
                                  : 'bg-amber-500/10 text-amber-500 border-amber-500/30 hover:bg-amber-500/20'
                              }`}
                            >
                              {story.published ? <Globe size={13} /> : <Lock size={13} />}
                              {story.published ? 'Published' : 'Draft'}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleStoryPremium(story.id, story.isPremium)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full font-medium transition-colors border"
                              style={
                                story.isPremium
                                  ? {
                                      backgroundColor: 'var(--accent-bg)',
                                      borderColor: 'var(--accent-border)',
                                      color: 'var(--accent)'
                                    }
                                  : {
                                      backgroundColor: 'var(--bg)',
                                      borderColor: 'var(--border)',
                                      color: 'var(--text-muted)'
                                    }
                              }
                            >
                              <Sparkles size={12} />
                              {story.isPremium ? 'Premium' : 'Free'}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedStory(story)}
                            className="hover:underline font-semibold text-sm py-1"
                            style={{ color: 'var(--accent)' }}
                          >
                            Open Editor →
                          </button>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => handleExportEpub(story)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 border rounded-lg font-medium transition-colors disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: 'var(--text-muted)'
                            }}
                          >
                            <BookDown size={13} />
                            {isExporting ? 'Exporting...' : 'EPUB'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopyWattpadBlurb(story)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 border rounded-lg font-medium transition-colors"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: 'var(--text-muted)'
                            }}
                          >
                            {isCopied ? (
                              <>
                                <Check size={13} className="text-emerald-500" />
                                <span className="text-emerald-500">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={13} />
                                <span>Wattpad Blurb</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Subscription Plans & Subscribers Panel */}
        <AuthorSubscriptionPanel />
      </main>

      {/* Create Story Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)' }}
        >
          <div
            className="border rounded-2xl p-5 sm:p-6 w-full max-w-lg shadow-2xl my-auto"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)'
            }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-h)' }}>
                Create New Story
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateStory} className="space-y-4">
              <div>
                <label className="block text-xs mb-1 font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Chronicles of Delusion"
                  className="w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)'
                  }}
                />
              </div>

              <div>
                <label className="block text-xs mb-1 font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Genre
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)'
                  }}
                >
                  <option value="Fantasy">Fantasy</option>
                  <option value="Romance">Romance</option>
                  <option value="Sci-Fi">Sci-Fi</option>
                  <option value="Thriller">Thriller</option>
                  <option value="Drama">Drama</option>
                </select>
              </div>

              <div>
                <label className="block text-xs mb-1 font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Description
                </label>
                <textarea
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief synopsis of your story..."
                  className="w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)'
                  }}
                ></textarea>
              </div>

              <label
                className="flex items-center gap-2.5 text-sm cursor-pointer select-none pt-1"
                style={{ color: 'var(--text-muted)' }}
              >
                <input
                  type="checkbox"
                  checked={isPremium}
                  onChange={(e) => setIsPremium(e.target.checked)}
                  className="h-4 w-4 rounded"
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span>Mark entire story as Premium (requires active subscription)</span>
              </label>

              <div
                className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t"
                style={{ borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-full sm:w-auto px-4 py-2.5 text-sm rounded-lg border sm:border-transparent"
                  style={{ color: 'var(--text-muted)', borderColor: 'var(--border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 shadow-lg"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {creating ? 'Creating...' : 'Create Story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}