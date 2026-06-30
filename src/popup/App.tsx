import { useState, useEffect, useCallback } from 'react';
import { getAllClips, searchClips, deleteClip, type Clip } from '../storage/db';
import { getAIConfig } from '../ai/summarizer';

export default function App() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [clipping, setClipping] = useState(false);
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  const loadClips = useCallback(async () => {
    const all = await getAllClips();
    setClips(all);
    setLoading(false);
  }, []);

  const checkKey = useCallback(async () => {
    const config = await getAIConfig();
    setHasKey(!!config);
  }, []);

  useEffect(() => {
    loadClips();
    checkKey();
  }, [loadClips, checkKey]);

  // Listen for clip saved events from background
  useEffect(() => {
    const listener = (message: any) => {
      if (message.type === 'CLIP_SAVED') {
        loadClips();
        setClipping(false);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [loadClips]);

  // Search effect
  useEffect(() => {
    if (!query.trim()) {
      loadClips();
    } else {
      searchClips(query).then(setClips);
    }
  }, [query, loadClips]);

  const handleClip = () => {
    setClipping(true);
    chrome.runtime.sendMessage({ type: 'CLIP_CURRENT_PAGE' });
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteClip(id);
    loadClips();
  };

  const formatDate = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="app">
        <div className="loading">
          <div className="spinner" />
          Loading...
        </div>
      </div>
    );
  }

  if (hasKey === false) {
    return (
      <div className="app">
        <div className="header">
          <div className="header-left">
            <span className="logo">ClipMind</span>
          </div>
        </div>
        <div className="no-key">
          <h3>🔑 API Key Required</h3>
          <p>
            ClipMind needs an AI API key to summarize pages.<br />
            It's free — get a Groq key at console.groq.com or<br />
            a Gemini key at aistudio.google.com/apikey
          </p>
          <button onClick={() => chrome.runtime.openOptionsPage()}>
            Open Settings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <div className="header-left">
          <span className="logo">ClipMind</span>
          <span className="clip-count">{clips.length}</span>
        </div>
        <button
          className="settings-btn"
          onClick={() => chrome.runtime.openOptionsPage()}
          title="Settings"
        >
          ⚙
        </button>
      </div>

      {/* Clip button */}
      <div className="clip-btn-container">
        <button
          className="clip-btn"
          onClick={handleClip}
          disabled={clipping}
        >
          {clipping ? (
            <><div className="spinner" /> Summarizing...</>
          ) : (
            <>✦ Clip & Summarize this page</>
          )}
        </button>
      </div>

      {/* Search */}
      <div className="search-container">
        <input
          className="search-input"
          type="text"
          placeholder="Search your clips..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* Clip list */}
      <div className="clip-list">
        {clips.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📄</div>
            <div className="empty-state-text">
              {query ? 'No clips match your search.' : 'No clips yet. Click the button above to capture any page.'}
            </div>
          </div>
        ) : (
          clips.map(clip => (
            <div
              key={clip.id}
              className="clip-card"
              onClick={() => chrome.tabs.create({ url: clip.url })}
            >
              <div className="clip-card-title">
                {clip.favicon && (
                  <img
                    src={clip.favicon}
                    className="clip-favicon"
                    alt=""
                    onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                  />
                )}
                {clip.title.slice(0, 60)}
              </div>
              <ul className="clip-card-summary">
                {clip.summary.slice(0, 2).map((s, i) => (
                  <li key={i}>{s.slice(0, 100)}</li>
                ))}
              </ul>
              {clip.tags.length > 0 && (
                <div className="clip-card-tags">
                  {clip.tags.slice(0, 4).map(tag => (
                    <span key={tag} className="clip-tag">{tag}</span>
                  ))}
                </div>
              )}
              <div className="clip-card-meta">
                {formatDate(clip.createdAt)}
                <span style={{ float: 'right', cursor: 'pointer', color: '#555' }} onClick={(e) => handleDelete(clip.id, e)}>
                  🗑
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
