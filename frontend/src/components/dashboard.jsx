import React, { useState, useEffect } from 'react';
import { Plus, Book, FileText } from 'lucide-react';
import StoryEditor from './StoryEditor';

export default function Dashboard({ user, onLogout }) {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedStory, setSelectedStory] = useState(null);
  
  // New Story Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchMyStories();
  }, []);

  const fetchMyStories = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch('http://localhost:5000/api/my-stories', {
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
      const response = await fetch('http://localhost:5000/api/stories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title, description, genre })
      });

      if (response.ok) {
        setTitle('');
        setDescription('');
        setShowCreateModal(false);
        fetchMyStories();
      }
    } catch (err) {
      console.error('Failed to create story', err);
    } finally {
      setCreating(false);
    }
  };

  if (selectedStory) {
    return <StoryEditor story={selectedStory} onBack={() => setSelectedStory(null)} />;
  }

  return (
    <div className="min-h-screen bg-glow-greyDark text-white p-6 md:p-10">
      {/* Header */}
      <div className="max-w-6xl mx-auto flex justify-between items-center border-b border-glow-greyBorder pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-glow-pink">Glow Rea</h1>
          <p className="text-glow-greyText text-xs mt-1">Author Dashboard</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-glow-greyText hidden sm:inline">
            Logged in as <strong className="text-white">{user.name}</strong>
          </span>
          <button
            onClick={onLogout}
            className="px-4 py-2 bg-glow-greyCard hover:bg-glow-greyBorder text-sm rounded-lg transition-colors border border-glow-greyBorder"
          >
            Log Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto mt-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Your Stories</h2>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-glow-pink hover:bg-glow-pinkHover font-semibold rounded-lg transition-all shadow-lg shadow-glow-pink/20"
          >
            <Plus size={18} /> New Story
          </button>
        </div>

        {/* Story Grid */}
        {loading ? (
          <div className="text-center text-glow-greyText py-12">Loading your stories...</div>
        ) : stories.length === 0 ? (
          <div className="bg-glow-greyCard border border-glow-greyBorder rounded-2xl p-12 text-center">
            <Book size={48} className="mx-auto text-glow-pink mb-4 opacity-70" />
            <h3 className="text-xl font-semibold mb-2">No stories written yet</h3>
            <p className="text-glow-greyText text-sm mb-6">
              Start unleashing your imagination by creating your very first story card.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-6 py-2.5 bg-glow-pink hover:bg-glow-pinkHover text-white font-semibold rounded-lg transition-all"
            >
              Create Story
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stories.map((story) => (
              <div
                key={story.id}
                className="bg-glow-greyCard border border-glow-greyBorder rounded-xl p-6 flex flex-col justify-between hover:border-glow-pink/50 transition-all shadow-lg"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs px-2.5 py-1 bg-glow-pink/10 text-glow-pink border border-glow-pink/20 rounded-full font-medium">
                      {story.genre || 'General'}
                    </span>
                    <span className="text-xs text-glow-greyText flex items-center gap-1">
                      <FileText size={14} /> {story._count?.chapters || 0} chapters
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">{story.title}</h3>
                  <p className="text-glow-greyText text-sm line-clamp-3 mb-4">
                    {story.description || 'No description provided.'}
                  </p>
                </div>
                <div className="pt-4 border-t border-glow-greyBorder/50 flex justify-between items-center text-xs text-glow-greyText">
                  <span>{story.published ? 'Published' : 'Draft'}</span>
                  <button
                    onClick={() => setSelectedStory(story)}
                    className="text-glow-pink hover:underline font-semibold text-sm"
                  >
                    Open Editor →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Story Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-glow-greyCard border border-glow-greyBorder rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Create New Story</h3>
            <form onSubmit={handleCreateStory} className="space-y-4">
              <div>
                <label className="block text-xs text-glow-greyText mb-1 font-semibold">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Chronicles of Delusion"
                  className="w-full px-4 py-2.5 bg-glow-greyDark border border-glow-greyBorder rounded-lg text-white focus:outline-none focus:border-glow-pink"
                />
              </div>

              <div>
                <label className="block text-xs text-glow-greyText mb-1 font-semibold">Genre</label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-4 py-2.5 bg-glow-greyDark border border-glow-greyBorder rounded-lg text-white focus:outline-none focus:border-glow-pink"
                >
                  <option value="Fantasy">Fantasy</option>
                  <option value="Romance">Romance</option>
                  <option value="Sci-Fi">Sci-Fi</option>
                  <option value="Thriller">Thriller</option>
                  <option value="Drama">Drama</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-glow-greyText mb-1 font-semibold">Description</label>
                <textarea
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief synopsis of your story..."
                  className="w-full px-4 py-2.5 bg-glow-greyDark border border-glow-greyBorder rounded-lg text-white focus:outline-none focus:border-glow-pink"
                ></textarea>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-glow-greyBorder">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm text-glow-greyText hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 bg-glow-pink hover:bg-glow-pinkHover text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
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