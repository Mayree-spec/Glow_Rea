import React, { useState, useEffect } from 'react';
import { BookOpen, ArrowLeft, Search, LogOut, MessageSquare, Send, Menu, X, Lock, Sparkles } from 'lucide-react';
import SubscriptionModal from './SubscriptionModal';
import ThemeToggle from './ThemeToggle';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getCoverSrc = (coverUrl) => {
  if (!coverUrl) return '';
  if (coverUrl.startsWith('http://localhost:5000')) {
    return `${API_BASE}${coverUrl.replace('http://localhost:5000', '')}`;
  }
  return coverUrl.startsWith('http') ? coverUrl : `${API_BASE}${coverUrl}`;
};

export default function ReaderView({ user, onSwitchToAuthor, onLogout }) {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStory, setSelectedStory] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [activeChapter, setActiveChapter] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Subscription State
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [hasActiveSub, setHasActiveSub] = useState(false);

  // Comments State
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState('');

  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchPublishedStories();
    fetchSubscriptionStatus();
  }, []);

  useEffect(() => {
    if (activeChapter?.id) {
      fetchComments(activeChapter.id);
    } else {
      setComments([]);
    }
  }, [activeChapter?.id]);

  const fetchSubscriptionStatus = async () => {
    const currentToken = localStorage.getItem('token');
    if (!currentToken) {
      setHasActiveSub(false);
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/api/me/subscription`, {
        headers: {
          Authorization: `Bearer ${currentToken}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setHasActiveSub(Boolean(data.hasAccess));
      }
    } catch (err) {
      console.error('Failed to check subscription status', err);
    }
  };

  const fetchPublishedStories = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/stories`);
      const data = await response.json();
      if (response.ok) {
        setStories(data);
      }
    } catch (err) {
      console.error('Failed to fetch published stories', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async (chapterId) => {
    setLoadingComments(true);
    setCommentError('');
    try {
      const response = await fetch(`${API_BASE}/api/chapters/${chapterId}/comments`);
      const data = await response.json();
      if (response.ok) {
        setComments(data);
      }
    } catch (err) {
      console.error('Failed to fetch comments', err);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activeChapter) return;

    setPostingComment(true);
    setCommentError('');
    const currentToken = localStorage.getItem('token');

    try {
      const response = await fetch(
        `${API_BASE}/api/chapters/${activeChapter.id}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentToken}`
          },
          body: JSON.stringify({ content: commentText })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to post comment');
      }

      setComments((prev) => [data, ...prev]);
      setCommentText('');
    } catch (err) {
      setCommentError(err.message);
    } finally {
      setPostingComment(false);
    }
  };

  const handleOpenStory = async (story) => {
    setSelectedStory(story);
    const currentToken = localStorage.getItem('token');
    try {
      const response = await fetch(
        `${API_BASE}/api/stories/${story.id}/chapters?publishedOnly=true`,
        {
          headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {}
        }
      );
      const data = await response.json();
      if (response.ok && data.length > 0) {
        setChapters(data);
        setActiveChapter(data[0]);
      } else {
        setChapters([]);
        setActiveChapter(null);
      }
    } catch (err) {
      console.error('Failed to fetch chapters', err);
    }
  };

  const filteredStories = stories.filter((story) => {
    const matchesSearch =
      story.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      story.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGenre = selectedGenre === 'All' || story.genre === selectedGenre;
    return matchesSearch && matchesGenre;
  });

  // --- 1. Reading Screen ---
  if (selectedStory && activeChapter) {
    const currentIndex = chapters.findIndex((c) => c.id === activeChapter.id);
    const isChapterLocked = Boolean(activeChapter.locked);

    return (
      <div
        className="min-h-screen flex flex-col transition-colors"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      >
        <header
          className="border-b px-4 sm:px-6 py-3 sm:py-4 sticky top-0 z-10"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedStory(null);
                setActiveChapter(null);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 border text-xs sm:text-sm rounded-lg transition-colors"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)'
              }}
            >
              <ArrowLeft size={16} /> <span className="hidden xs:inline">Back</span>
            </button>

            <div className="text-center flex-1 min-w-[140px] px-2">
              <h2 className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--text-h)' }}>
                {selectedStory.title}
              </h2>
              <p className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--accent)' }}>
                {activeChapter.title}
              </p>
            </div>

            <div
              className="flex items-center gap-2 text-[11px] sm:text-xs whitespace-nowrap"
              style={{ color: 'var(--text-muted)' }}
            >
              <ThemeToggle />
              {!hasActiveSub && (
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(true)}
                  className="px-2.5 py-1 border rounded-full font-semibold transition-colors"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent)'
                  }}
                >
                  Subscribe
                </button>
              )}
              <span>
                Ch. {currentIndex + 1}/{chapters.length}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h1
              className="text-2xl sm:text-3xl md:text-4xl font-extrabold leading-tight"
              style={{ color: 'var(--text-h)' }}
            >
              {activeChapter.title}
            </h1>
            {(activeChapter.isPremium || selectedStory.isPremium) && (
              <span
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border font-semibold"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                <Sparkles size={12} /> Premium
              </span>
            )}
          </div>

          <p
            className="text-xs mb-6 sm:mb-8 pb-4 border-b"
            style={{ color: 'var(--text-muted)', borderColor: 'var(--border)' }}
          >
            By {selectedStory.author?.name || 'Anonymous'} • {selectedStory.genre}
          </p>

          {isChapterLocked ? (
            <div className="mb-10 sm:mb-12 space-y-6">
              <div
                className="font-serif text-base sm:text-lg leading-relaxed sm:leading-loose whitespace-pre-wrap"
                style={{ color: 'var(--text)' }}
              >
                {activeChapter.content}
              </div>

              <div
                className="rounded-2xl border p-6 text-center"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--accent-border)'
                }}
              >
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <Lock size={12} /> Premium Chapter
                </span>
                <h3
                  className="mt-3 font-serif text-xl sm:text-2xl font-bold"
                  style={{ color: 'var(--text-h)' }}
                >
                  Continue reading this chapter
                </h3>
                <p
                  className="mt-1.5 text-sm max-w-md mx-auto"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Subscribe to unlock full access to this chapter and other premium stories.
                </p>
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(true)}
                  className="mt-4 rounded-full px-6 py-2.5 text-sm font-semibold transition hover:opacity-90 shadow-lg"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Subscribe
                </button>
              </div>
            </div>
          ) : (
            <div
              className="font-serif text-base sm:text-lg leading-relaxed sm:leading-loose whitespace-pre-wrap mb-10 sm:mb-12"
              style={{ color: 'var(--text)' }}
            >
              {activeChapter.content}
            </div>
          )}

          {/* Chapter Navigation Buttons */}
          <div
            className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-6 sm:pt-8 border-t mb-10 sm:mb-12"
            style={{ borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setActiveChapter(chapters[currentIndex - 1])}
              className="w-full sm:w-auto px-4 py-2.5 border rounded-lg text-sm disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)'
              }}
            >
              ← Previous Chapter
            </button>

            <button
              type="button"
              disabled={currentIndex === chapters.length - 1}
              onClick={() => setActiveChapter(chapters[currentIndex + 1])}
              className="w-full sm:w-auto px-4 py-2.5 font-semibold rounded-lg text-sm disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-lg"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              Next Chapter →
            </button>
          </div>

          {/* Chapter Comments Section */}
          <section
            className="border rounded-2xl p-4 sm:p-6 shadow-xl"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3
              className="text-base sm:text-lg font-bold flex items-center gap-2 mb-4"
              style={{ color: 'var(--text-h)' }}
            >
              <MessageSquare size={18} style={{ color: 'var(--accent)' }} />
              Chapter Comments ({comments.length})
            </h3>

            <form onSubmit={handleAddComment} className="mb-6">
              <textarea
                rows="3"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share your thoughts on this chapter..."
                className="w-full px-4 py-2.5 border rounded-xl focus:outline-none text-sm resize-none mb-3"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)'
                }}
              ></textarea>

              {commentError && (
                <p className="text-xs text-red-400 mb-2">{commentError}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 font-semibold rounded-lg text-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <Send size={14} />
                  {postingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </form>

            {loadingComments ? (
              <p className="text-xs text-center py-4" style={{ color: 'var(--text-muted)' }}>
                Loading comments...
              </p>
            ) : comments.length === 0 ? (
              <p
                className="text-xs text-center py-6 border-t"
                style={{ color: 'var(--text-muted)', borderColor: 'var(--border)' }}
              >
                No comments yet. Be the first to leave a note!
              </p>
            ) : (
              <div
                className="space-y-3 border-t pt-4"
                style={{ borderColor: 'var(--border)' }}
              >
                {comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="border rounded-xl p-3.5 sm:p-4"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex justify-between items-center gap-2 mb-1.5">
                      <span
                        className="text-xs font-bold flex items-center gap-2 truncate"
                        style={{ color: 'var(--text-h)' }}
                      >
                        {comment.user?.name || 'Reader'}
                        {comment.user?.role === 'AUTHOR' && (
                          <span
                            className="text-[10px] px-2 py-0.5 border rounded-full shrink-0"
                            style={{
                              backgroundColor: 'var(--accent-bg)',
                              borderColor: 'var(--accent-border)',
                              color: 'var(--accent)'
                            }}
                          >
                            Author
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p
                      className="text-sm whitespace-pre-wrap break-words"
                      style={{ color: 'var(--text)' }}
                    >
                      {comment.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>

        <SubscriptionModal
          isOpen={isSubModalOpen}
          onClose={() => setIsSubModalOpen(false)}
          token={token}
        />
      </div>
    );
  }

  // --- 2. Story Detail & Chapter Selection View ---
  if (selectedStory) {
    const coverSrc = getCoverSrc(selectedStory.coverUrl);

    return (
      <div
        className="min-h-screen p-4 sm:p-6 md:p-10 transition-colors"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      >
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between gap-3 mb-6">
            <button
              type="button"
              onClick={() => setSelectedStory(null)}
              className="flex items-center gap-2 px-3 py-1.5 border text-sm rounded-lg transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)'
              }}
            >
              <ArrowLeft size={16} /> Back to Library
            </button>
            <ThemeToggle />
          </div>

          <div
            className="border rounded-2xl p-5 sm:p-6 md:p-8 mb-8 shadow-xl"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-col md:flex-row gap-6">
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={selectedStory.title}
                  className="w-full md:w-48 h-60 sm:h-64 object-cover rounded-xl border shadow-md"
                  style={{ borderColor: 'var(--border)' }}
                />
              ) : (
                <div
                  className="w-full md:w-48 h-48 sm:h-64 border rounded-xl flex items-center justify-center font-bold text-3xl"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--accent)'
                  }}
                >
                  {selectedStory.title.charAt(0)}
                </div>
              )}
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span
                      className="text-xs px-3 py-1 border rounded-full font-medium inline-block"
                      style={{
                        backgroundColor: 'var(--accent-bg)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)'
                      }}
                    >
                      {selectedStory.genre}
                    </span>
                    {selectedStory.isPremium && (
                      <span
                        className="text-xs px-3 py-1 border rounded-full font-semibold inline-flex items-center gap-1"
                        style={{
                          backgroundColor: 'var(--accent-bg)',
                          borderColor: 'var(--accent-border)',
                          color: 'var(--accent)'
                        }}
                      >
                        <Sparkles size={12} /> Premium Story
                      </span>
                    )}
                  </div>
                  <h1
                    className="text-2xl sm:text-3xl font-extrabold mb-2 break-words"
                    style={{ color: 'var(--text-h)' }}
                  >
                    {selectedStory.title}
                  </h1>
                  <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
                    Written by <strong style={{ color: 'var(--text-h)' }}>{selectedStory.author?.name}</strong>
                  </p>
                  <p
                    className="text-sm leading-relaxed mb-6"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {selectedStory.description || 'No synopsis provided.'}
                  </p>
                </div>
                {chapters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveChapter(chapters[0])}
                    className="w-full sm:w-auto self-start px-6 py-3 font-semibold rounded-xl transition-all shadow-lg text-sm flex items-center justify-center gap-2"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    <BookOpen size={16} /> Start Reading (Chapter 1)
                  </button>
                )}
              </div>
            </div>
          </div>

          <h3 className="text-lg sm:text-xl font-bold mb-4" style={{ color: 'var(--text-h)' }}>
            Table of Contents
          </h3>
          <div className="space-y-2.5">
            {chapters.length === 0 ? (
              <div
                className="text-sm py-6 border rounded-xl text-center"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)'
                }}
              >
                No chapters published for this story yet.
              </div>
            ) : (
              chapters.map((chap, idx) => (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => setActiveChapter(chap)}
                  className="w-full text-left border p-4 rounded-xl transition-all flex justify-between items-center gap-3 group"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)'
                  }}
                >
                  <span className="font-medium text-sm sm:text-base transition-colors truncate flex items-center gap-2">
                    <span>Chapter {idx + 1}: {chap.title}</span>
                    {chap.locked && <Lock size={14} className="shrink-0" style={{ color: 'var(--accent)' }} />}
                  </span>
                  <span className="text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {chap.locked ? 'Preview →' : 'Read →'}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <SubscriptionModal
          isOpen={isSubModalOpen}
          onClose={() => setIsSubModalOpen(false)}
          token={token}
        />
      </div>
    );
  }

  // --- 3. Main Library Discovery Feed ---
  return (
    <div
      className="min-h-screen p-4 sm:p-6 md:p-10 transition-colors"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <header
        className="max-w-6xl mx-auto border-b pb-4 sm:pb-6 mb-6 sm:mb-8"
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
              Reader Library & Discovery
            </p>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden sm:flex items-center gap-3">
            <ThemeToggle />
            {!hasActiveSub && (
              <button
                type="button"
                onClick={() => setIsSubModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold rounded-lg transition-colors shadow-lg"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Subscribe
              </button>
            )}
            {user.role === 'AUTHOR' && onSwitchToAuthor && (
              <button
                type="button"
                onClick={onSwitchToAuthor}
                className="px-4 py-2 border text-xs font-semibold rounded-lg transition-colors"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                Author Dashboard
              </button>
            )}
            <span className="text-sm hidden md:inline" style={{ color: 'var(--text-muted)' }}>
              <strong style={{ color: 'var(--text-h)' }}>{user.name}</strong>
            </span>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg transition-colors border"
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
            {!hasActiveSub && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsSubModalOpen(true);
                }}
                className="w-full py-2.5 text-sm font-semibold rounded-lg transition-colors"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Subscribe to Premium
              </button>
            )}
            {user.role === 'AUTHOR' && onSwitchToAuthor && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSwitchToAuthor();
                }}
                className="w-full py-2.5 border text-sm font-semibold rounded-lg transition-colors"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                Author Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLogout();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 border text-sm rounded-lg transition-colors"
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

      {/* Hero Banner */}
      <div
        className="max-w-6xl mx-auto mb-8 sm:mb-10 text-center py-8 sm:py-12 px-4 sm:px-6 border rounded-2xl sm:rounded-3xl shadow-2xl relative overflow-hidden"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div
          className="absolute inset-0 blur-3xl pointer-events-none"
          style={{ backgroundColor: 'var(--accent-bg)' }}
        ></div>
        <h2
          className="text-2xl sm:text-4xl md:text-5xl font-black mb-3 sm:mb-4 tracking-tight"
          style={{ color: 'var(--text-h)' }}
        >
          Immersive Stories, <span style={{ color: 'var(--accent)' }}>Endless Worlds</span>
        </h2>
        <p
          className="text-xs sm:text-sm md:text-base max-w-xl mx-auto mb-6 sm:mb-8"
          style={{ color: 'var(--text-muted)' }}
        >
          Explore gripping romance, fantasy, drama, and thrillers crafted by passionate writers.
        </p>

        <div className="max-w-md mx-auto relative">
          <Search
            className="absolute left-4 top-3"
            size={18}
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search stories by title or keyword..."
            className="w-full pl-11 pr-4 py-2.5 sm:py-3 border rounded-xl focus:outline-none text-sm shadow-inner"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)'
            }}
          />
        </div>
      </div>

      {/* Genre Pills */}
      <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto pb-3 mb-5 sm:mb-6">
        {['All', 'Fantasy', 'Romance', 'Sci-Fi', 'Thriller', 'Drama'].map((genre) => {
          const isActive = selectedGenre === genre;
          return (
            <button
              key={genre}
              type="button"
              onClick={() => setSelectedGenre(genre)}
              className="px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap border shrink-0 shadow-sm"
              style={
                isActive
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-contrast)'
                    }
                  : {
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-muted)'
                    }
              }
            >
              {genre}
            </button>
          );
        })}
      </div>

      {/* Story Cards Grid */}
      <main className="max-w-6xl mx-auto">
        {loading ? (
          <div className="text-center py-16 text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading library stories...
          </div>
        ) : filteredStories.length === 0 ? (
          <div
            className="text-center py-14 px-4 border rounded-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)'
            }}
          >
            <BookOpen size={44} className="mx-auto mb-4 opacity-70" style={{ color: 'var(--accent)' }} />
            <h3 className="text-lg sm:text-xl font-semibold mb-2" style={{ color: 'var(--text-h)' }}>
              No stories found
            </h3>
            <p className="text-sm">Try adjusting your search or selecting another genre.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredStories.map((story) => {
              const coverSrc = getCoverSrc(story.coverUrl);

              return (
                <article
                  key={story.id}
                  onClick={() => handleOpenStory(story)}
                  className="border rounded-2xl overflow-hidden cursor-pointer transition-all hover:-translate-y-1 shadow-xl flex flex-col"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={story.title}
                      className="w-full h-48 object-cover border-b"
                      style={{ borderColor: 'var(--border)' }}
                    />
                  ) : (
                    <div
                      className="w-full h-48 border-b flex items-center justify-center font-extrabold text-4xl"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent)'
                      }}
                    >
                      {story.title.charAt(0)}
                    </div>
                  )}

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-2.5">
                        <span
                          className="text-[11px] px-2.5 py-0.5 border rounded-full font-medium"
                          style={{
                            backgroundColor: 'var(--accent-bg)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent)'
                          }}
                        >
                          {story.genre}
                        </span>
                        {story.isPremium && (
                          <span
                            className="text-[11px] px-2.5 py-0.5 border rounded-full font-semibold inline-flex items-center gap-1"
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

                      <h3
                        className="text-lg font-bold mb-1 line-clamp-1"
                        style={{ color: 'var(--text-h)' }}
                      >
                        {story.title}
                      </h3>
                      <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                        By {story.author?.name || 'Anonymous'}
                      </p>
                      <p
                        className="text-xs sm:text-sm line-clamp-2 mb-4"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {story.description || 'No synopsis provided.'}
                      </p>
                    </div>

                    <div
                      className="pt-3 border-t flex items-center justify-between text-xs"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                    >
                      <span>{story._count?.chapters ?? 0} published chapters</span>
                      <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                        Read Story →
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <SubscriptionModal
        isOpen={isSubModalOpen}
        onClose={() => setIsSubModalOpen(false)}
        token={token}
      />
    </div>
  );
}