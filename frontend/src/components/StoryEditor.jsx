import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Save, FileText } from 'lucide-react';

export default function StoryEditor({ story, onBack }) {
  const [chapters, setChapters] = useState([]);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [activeChapter, setActiveChapter] = useState(null);
  
  // New Chapter Form / Editor State
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterContent, setChapterContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchChapters();
  }, [story.id]);

  const fetchChapters = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/stories/${story.id}/chapters`);
      const data = await response.json();
      if (response.ok) {
        setChapters(data);
        if (data.length > 0 && !activeChapter) {
          setActiveChapter(data[0]);
          setChapterTitle(data[0].title);
          setChapterContent(data[0].content);
        }
      }
    } catch (err) {
      console.error('Failed to fetch chapters', err);
    } finally {
      setLoadingChapters(false);
    }
  };

  const handleSelectChapter = (chap) => {
    setActiveChapter(chap);
    setChapterTitle(chap.title);
    setChapterContent(chap.content);
    setMessage('');
  };

  const handleNewChapterMode = () => {
    setActiveChapter(null);
    setChapterTitle('');
    setChapterContent('');
    setMessage('');
  };

  const handleSaveChapter = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    const token = localStorage.getItem('token');

    try {
      const response = await fetch(`http://localhost:5000/api/stories/${story.id}/chapters`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: chapterTitle,
          content: chapterContent,
          order: chapters.length + 1
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save chapter');
      }

      setMessage('Chapter saved successfully!');
      fetchChapters();
      setActiveChapter(data);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-glow-greyDark text-white flex flex-col">
      {/* Top Navigation Bar */}
      <div className="bg-glow-greyCard border-b border-glow-greyBorder px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3 py-1.5 bg-glow-greyDark hover:bg-glow-greyBorder border border-glow-greyBorder text-sm rounded-lg transition-colors text-glow-greyText hover:text-white"
          >
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              {story.title}
              <span className="text-xs px-2 py-0.5 bg-glow-pink/10 text-glow-pink border border-glow-pink/20 rounded-full font-normal">
                {story.genre}
              </span>
            </h1>
          </div>
        </div>
        <div className="text-xs text-glow-greyText">
          Author Workspace
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Sidebar: Chapter List */}
        <div className="w-full md:w-80 bg-glow-greyCard/50 border-r border-glow-greyBorder p-4 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-glow-greyText uppercase tracking-wider">Chapters</h2>
            <button
              onClick={handleNewChapterMode}
              className="flex items-center gap-1 px-3 py-1.5 bg-glow-pink hover:bg-glow-pinkHover text-white text-xs font-semibold rounded-lg transition-all"
            >
              <Plus size={14} /> Add Chapter
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {loadingChapters ? (
              <div className="text-xs text-glow-greyText text-center py-4">Loading chapters...</div>
            ) : chapters.length === 0 ? (
              <div className="text-xs text-glow-greyText text-center py-8">
                No chapters yet. Click "Add Chapter" to start writing!
              </div>
            ) : (
              chapters.map((chap, idx) => (
                <button
                  key={chap.id}
                  onClick={() => handleSelectChapter(chap)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all flex items-center justify-between border ${
                    activeChapter?.id === chap.id
                      ? 'bg-glow-pink/10 border-glow-pink text-white font-medium'
                      : 'bg-glow-greyCard border-glow-greyBorder text-glow-greyText hover:text-white hover:border-glow-greyBorder/80'
                  }`}
                >
                  <span className="truncate">Chapter {idx + 1}: {chap.title}</span>
                  <FileText size={14} className="text-glow-greyText shrink-0 ml-2" />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Main Editor Canvas */}
        <div className="flex-1 p-6 md:p-8 flex flex-col overflow-y-auto">
          <form onSubmit={handleSaveChapter} className="max-w-3xl w-full mx-auto flex flex-col flex-1 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-bold text-white">
                {activeChapter ? 'Edit Chapter' : 'New Chapter'}
              </h3>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2 bg-glow-pink hover:bg-glow-pinkHover text-white font-semibold rounded-lg transition-all shadow-lg shadow-glow-pink/20 disabled:opacity-50 text-sm"
              >
                <Save size={16} /> {saving ? 'Saving...' : 'Save Chapter'}
              </button>
            </div>

            {message && (
              <div className="p-3 bg-glow-pink/10 border border-glow-pink/30 text-glow-pink text-sm rounded-lg text-center">
                {message}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-glow-greyText mb-1">Chapter Title</label>
              <input
                type="text"
                required
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                placeholder="e.g. Awakening in the Shadows"
                className="w-full px-4 py-2.5 bg-glow-greyCard border border-glow-greyBorder rounded-lg text-white focus:outline-none focus:border-glow-pink text-sm"
              />
            </div>

            <div className="flex-1 flex flex-col">
              <label className="block text-xs font-semibold text-glow-greyText mb-1">Chapter Content</label>
              <textarea
                required
                rows="16"
                value={chapterContent}
                onChange={(e) => setChapterContent(e.target.value)}
                placeholder="Begin writing your story chapter here..."
                className="w-full flex-1 px-4 py-3 bg-glow-greyCard border border-glow-greyBorder rounded-lg text-white focus:outline-none focus:border-glow-pink font-mono text-sm leading-relaxed resize-none"
              ></textarea>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}