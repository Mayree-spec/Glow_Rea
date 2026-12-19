import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Plus,
  Save,
  FileText,
  Trash2,
  Globe,
  Lock,
  Settings,
  Upload,
  X,
  Copy,
  Check,
  Sparkles
} from 'lucide-react';
import { formatChapterForWattpad } from '../utils/publishingTools';
import ThemeToggle from './ThemeToggle';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getCoverSrc = (coverUrl) => {
  if (!coverUrl) return '';
  if (coverUrl.startsWith('http://localhost:5000')) {
    return `${API_BASE}${coverUrl.replace('http://localhost:5000', '')}`;
  }
  return coverUrl.startsWith('http') ? coverUrl : `${API_BASE}${coverUrl}`;
};

export default function StoryEditor({ story, onBack }) {
  const [chapters, setChapters] = useState([]);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [activeChapter, setActiveChapter] = useState(null);
  const [isPublished, setIsPublished] = useState(story.published);

  // Chapter Form / Editor State
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterContent, setChapterContent] = useState('');
  const [chapterPublished, setChapterPublished] = useState(false);
  const [chapterPremium, setChapterPremium] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Wattpad Copy State
  const [copiedChapterId, setCopiedChapterId] = useState(null);

  // Story Settings Modal State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [storyTitle, setStoryTitle] = useState(story.title);
  const [storyGenre, setStoryGenre] = useState(story.genre || 'Fantasy');
  const [storyDescription, setStoryDescription] = useState(story.description || '');
  const [coverFile, setCoverFile] = useState(null);
  const [updatingStory, setUpdatingStory] = useState(false);

  useEffect(() => {
    fetchChapters();
  }, [story.id]);

  const fetchChapters = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/stories/${story.id}/chapters`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await response.json();
      if (response.ok) {
        setChapters(data);
        if (data.length > 0 && !activeChapter) {
          setActiveChapter(data[0]);
          setChapterTitle(data[0].title);
          setChapterContent(data[0].content);
          setChapterPublished(Boolean(data[0].published));
          setChapterPremium(Boolean(data[0].isPremium));
        }
      }
    } catch (err) {
      console.error('Failed to fetch chapters', err);
    } finally {
      setLoadingChapters(false);
    }
  };

  const handleTogglePublish = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/stories/${story.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ published: !isPublished })
      });

      if (response.ok) {
        setIsPublished(!isPublished);
      }
    } catch (err) {
      console.error('Failed to toggle publish status', err);
    }
  };

  const handleUpdateStorySettings = async (e) => {
    e.preventDefault();
    setUpdatingStory(true);
    const token = localStorage.getItem('token');

    // Use FormData to support direct file uploads
    const formData = new FormData();
    formData.append('title', storyTitle);
    formData.append('genre', storyGenre);
    formData.append('description', storyDescription);
    if (coverFile) {
      formData.append('coverImage', coverFile);
    }

    try {
      const response = await fetch(`${API_BASE}/api/stories/${story.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update story');

      story.title = data.title;
      story.genre = data.genre;
      story.description = data.description;
      story.coverUrl = data.coverUrl;

      setCoverFile(null);
      setShowSettingsModal(false);
      setMessage('Story settings updated successfully!');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setUpdatingStory(false);
    }
  };

  const handleSelectChapter = (chap) => {
    setActiveChapter(chap);
    setChapterTitle(chap.title);
    setChapterContent(chap.content);
    setChapterPublished(Boolean(chap.published));
    setChapterPremium(Boolean(chap.isPremium));
    setMessage('');
  };

  const handleNewChapterMode = () => {
    setActiveChapter(null);
    setChapterTitle('');
    setChapterContent('');
    setChapterPublished(false);
    setChapterPremium(false);
    setMessage('');
  };

  const handleToggleChapterPublish = async (chapterToToggle) => {
    if (!chapterToToggle) return;
    const token = localStorage.getItem('token');
    const nextPublished = !Boolean(chapterToToggle.published);

    try {
      const response = await fetch(`${API_BASE}/api/chapters/${chapterToToggle.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ published: nextPublished })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update chapter status');
      }

      setChapters((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      if (activeChapter?.id === data.id) {
        setActiveChapter(data);
        setChapterPublished(Boolean(data.published));
      }
      setMessage(
        nextPublished ? 'Chapter published to readers!' : 'Chapter moved to draft.'
      );
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleToggleChapterPremium = async (chapterToToggle) => {
    if (!chapterToToggle) return;
    const token = localStorage.getItem('token');
    const nextPremium = !Boolean(chapterToToggle.isPremium);

    try {
      const response = await fetch(`${API_BASE}/api/chapters/${chapterToToggle.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ isPremium: nextPremium })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update chapter premium status');
      }

      setChapters((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      if (activeChapter?.id === data.id) {
        setActiveChapter(data);
        setChapterPremium(Boolean(data.isPremium));
      }
      setMessage(
        nextPremium ? 'Chapter marked as Premium.' : 'Chapter set to Free.'
      );
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleCopyChapterForWattpad = async (chap, index) => {
    if (!chap) return;
    const formatted = formatChapterForWattpad(
      { ...chap, title: chapterTitle || chap.title, content: chapterContent || chap.content },
      index + 1,
      story.title
    );

    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedChapterId(chap.id);
      setMessage('Wattpad-formatted chapter copied to clipboard!');
      setTimeout(() => {
        setCopiedChapterId((prev) => (prev === chap.id ? null : prev));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy chapter for Wattpad', err);
      setMessage('Clipboard access failed. Try copying manually.');
    }
  };

  const handleSaveChapter = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    const token = localStorage.getItem('token');

    const isUpdating = Boolean(activeChapter);
    const url = isUpdating
      ? `${API_BASE}/api/chapters/${activeChapter.id}`
      : `${API_BASE}/api/stories/${story.id}/chapters`;
    const method = isUpdating ? 'PUT' : 'POST';

    const payload = isUpdating
      ? {
          title: chapterTitle,
          content: chapterContent,
          published: chapterPublished,
          isPremium: chapterPremium
        }
      : {
          title: chapterTitle,
          content: chapterContent,
          order: chapters.length + 1,
          published: chapterPublished,
          isPremium: chapterPremium
        };

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save chapter');
      }

      setMessage(isUpdating ? 'Chapter updated!' : 'New chapter saved!');
      setActiveChapter(data);
      setChapterPublished(Boolean(data.published));
      setChapterPremium(Boolean(data.isPremium));

      if (isUpdating) {
        setChapters((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      } else {
        setChapters((prev) => [...prev, data]);
      }
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteChapter = async (e, chapterId, titleToDelete) => {
    e.stopPropagation();
    const confirmed = window.confirm(`Delete "${titleToDelete}"? This cannot be undone.`);
    if (!confirmed) return;

    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_BASE}/api/chapters/${chapterId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const remaining = chapters.filter((c) => c.id !== chapterId);
        setChapters(remaining);

        if (activeChapter?.id === chapterId) {
          if (remaining.length > 0) {
            handleSelectChapter(remaining[0]);
          } else {
            handleNewChapterMode();
          }
        }
        setMessage('Chapter deleted.');
      }
    } catch (err) {
      console.error('Failed to delete chapter', err);
    }
  };

  const activeChapterIndex = activeChapter
    ? chapters.findIndex((c) => c.id === activeChapter.id)
    : -1;
  const currentCoverSrc = getCoverSrc(story.coverUrl);

  return (
    <div
      className="min-h-screen flex flex-col transition-colors"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top Navigation Bar */}
      <header
        className="px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap justify-between items-center gap-3 border-b"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm rounded-lg transition-colors shrink-0 border"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)'
            }}
          >
            <ArrowLeft size={16} /> <span className="hidden xs:inline sm:inline">Back</span>
          </button>
          <div className="min-w-0">
            <h1
              className="text-base sm:text-lg font-bold flex items-center gap-2 truncate"
              style={{ color: 'var(--text-h)' }}
            >
              <span className="truncate">{story.title}</span>
              <span
                className="text-[11px] px-2 py-0.5 rounded-full font-normal shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                {story.genre}
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
          <ThemeToggle />

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors border"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)'
            }}
          >
            <Settings size={14} /> Settings
          </button>

          <button
            type="button"
            onClick={handleTogglePublish}
            title="Toggle book visibility in the Reader Library"
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
              isPublished
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/30 hover:bg-amber-500/20'
            }`}
          >
            {isPublished ? <Globe size={14} /> : <Lock size={14} />}
            {isPublished ? 'Book Live' : 'Book Hidden'}
          </button>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex flex-col md:flex-row md:overflow-hidden">
        {/* Sidebar: Chapter List */}
        <aside
          className="w-full md:w-80 border-b md:border-b-0 md:border-r p-4 flex flex-col shrink-0"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)'
          }}
        >
          <div className="flex justify-between items-center mb-3 sm:mb-4">
            <h2
              className="text-xs sm:text-sm font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Chapters ({chapters.length})
            </h2>
            <button
              type="button"
              onClick={handleNewChapterMode}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all shadow-md"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)'
              }}
            >
              <Plus size={14} /> Add Chapter
            </button>
          </div>

          <div className="max-h-48 md:max-h-none md:flex-1 overflow-y-auto space-y-2 pr-1">
            {loadingChapters ? (
              <div className="text-xs text-center py-4" style={{ color: 'var(--text-muted)' }}>
                Loading chapters...
              </div>
            ) : chapters.length === 0 ? (
              <div className="text-xs text-center py-6 sm:py-8" style={{ color: 'var(--text-muted)' }}>
                No chapters yet. Click &quot;Add Chapter&quot; to start writing!
              </div>
            ) : (
              chapters.map((chap, idx) => {
                const isSelected = activeChapter?.id === chap.id;
                return (
                  <div
                    key={chap.id}
                    onClick={() => handleSelectChapter(chap)}
                    className="w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all flex items-center justify-between gap-2 border cursor-pointer group"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-bg)' : 'var(--bg)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                      color: isSelected ? 'var(--text-h)' : 'var(--text-muted)',
                      fontWeight: isSelected ? 500 : 400
                    }}
                  >
                    <span className="truncate flex items-center gap-2 min-w-0">
                      <FileText size={14} className="shrink-0" style={{ color: 'var(--text-muted)' }} />
                      <span className="truncate">
                        Ch. {idx + 1}: {chap.title}
                      </span>
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {chap.isPremium && (
                        <span
                          title="Premium chapter"
                          className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold border"
                          style={{
                            backgroundColor: 'var(--accent-bg)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent)'
                          }}
                        >
                          VIP
                        </span>
                      )}
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          chap.published
                            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                            : 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                        }`}
                      >
                        {chap.published ? 'Live' : 'Draft'}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteChapter(e, chap.id, chap.title)}
                        title="Delete chapter"
                        className="hover:text-red-400 transition-colors p-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Editor Canvas */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 flex flex-col md:overflow-y-auto">
          <form
            onSubmit={handleSaveChapter}
            className="max-w-3xl w-full mx-auto flex flex-col flex-1 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <h3 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-h)' }}>
                {activeChapter ? 'Edit Chapter' : 'New Chapter'}
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                {activeChapter ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleToggleChapterPremium(activeChapter)}
                      className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors border"
                      style={
                        activeChapter.isPremium
                          ? {
                              backgroundColor: 'var(--accent-bg)',
                              borderColor: 'var(--accent-border)',
                              color: 'var(--accent)'
                            }
                          : {
                              backgroundColor: 'var(--surface)',
                              borderColor: 'var(--border)',
                              color: 'var(--text-muted)'
                            }
                      }
                    >
                      <Sparkles size={14} />
                      {activeChapter.isPremium ? 'Premium' : 'Free'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleChapterPublish(activeChapter)}
                      className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors border ${
                        activeChapter.published
                          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-500 border-amber-500/30 hover:bg-amber-500/20'
                      }`}
                    >
                      {activeChapter.published ? <Globe size={14} /> : <Lock size={14} />}
                      {activeChapter.published ? 'Published' : 'Draft'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyChapterForWattpad(
                          activeChapter,
                          activeChapterIndex >= 0 ? activeChapterIndex : 0
                        )
                      }
                      className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors border"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)'
                      }}
                    >
                      {copiedChapterId === activeChapter.id ? (
                        <>
                          <Check size={14} className="text-emerald-500" />
                          <span className="text-emerald-500">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={14} />
                          <span>Copy for Wattpad</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs cursor-pointer select-none border"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={chapterPremium}
                        onChange={(e) => setChapterPremium(e.target.checked)}
                        className="rounded"
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      <span>Premium chapter</span>
                    </label>

                    <label
                      className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs cursor-pointer select-none border"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={chapterPublished}
                        onChange={(e) => setChapterPublished(e.target.checked)}
                        className="rounded"
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      <span>Publish immediately</span>
                    </label>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2 font-semibold rounded-lg transition-all shadow-lg disabled:opacity-50 text-sm"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)'
                  }}
                >
                  <Save size={16} />
                  {saving ? 'Saving...' : activeChapter ? 'Update Chapter' : 'Save Chapter'}
                </button>
              </div>
            </div>

            {message && (
              <div
                className="p-3 text-xs sm:text-sm rounded-lg text-center border"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)'
                }}
              >
                {message}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Chapter Title
              </label>
              <input
                type="text"
                required
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                placeholder="e.g. Awakening in the Shadows"
                className="w-full px-4 py-2.5 rounded-lg focus:outline-none text-sm border"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)'
                }}
              />
            </div>

            <div className="flex-1 flex flex-col">
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Chapter Content
              </label>
              <textarea
                required
                rows="14"
                value={chapterContent}
                onChange={(e) => setChapterContent(e.target.value)}
                placeholder="Begin writing your story chapter here..."
                className="w-full flex-1 min-h-[260px] px-4 py-3 rounded-lg focus:outline-none font-mono text-sm leading-relaxed resize-y md:resize-none border"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)'
                }}
              ></textarea>
            </div>
          </form>
        </main>
      </div>

      {/* Story Settings Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)' }}
        >
          <div
            className="rounded-2xl p-5 sm:p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto my-auto border"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)'
            }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-h)' }}>
                Edit Story Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                aria-label="Close settings modal"
                className="p-1"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUpdateStorySettings} className="space-y-4">
              <div>
                <label className="block text-xs mb-1 font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Story Title
                </label>
                <input
                  type="text"
                  required
                  value={storyTitle}
                  onChange={(e) => setStoryTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none border"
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
                  value={storyGenre}
                  onChange={(e) => setStoryGenre(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none border"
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
                  Cover Image File
                </label>
                {currentCoverSrc && !coverFile && (
                  <img
                    src={currentCoverSrc}
                    alt={story.title}
                    className="w-full h-36 object-cover rounded-lg mb-2.5 border"
                    style={{ borderColor: 'var(--border)' }}
                  />
                )}
                <div className="flex items-center gap-3">
                  <label
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg cursor-pointer transition-colors text-xs sm:text-sm min-w-0 border"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-muted)'
                    }}
                  >
                    <Upload size={16} className="shrink-0" />
                    <span className="truncate">
                      {coverFile ? coverFile.name : 'Choose image from gallery...'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setCoverFile(e.target.files[0])}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs mb-1 font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Synopsis / Description
                </label>
                <textarea
                  rows="3"
                  value={storyDescription}
                  onChange={(e) => setStoryDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none resize-none border"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)'
                  }}
                ></textarea>
              </div>

              <div
                className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t"
                style={{ borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm rounded-lg border sm:border-transparent"
                  style={{ color: 'var(--text-muted)', borderColor: 'var(--border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStory}
                  className="w-full sm:w-auto px-5 py-2.5 sm:py-2 text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 shadow-lg"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)'
                  }}
                >
                  {updatingStory ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}