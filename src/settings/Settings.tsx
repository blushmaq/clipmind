import { useState, useEffect } from 'react';
import { getAIConfig, setAIConfig, testAPIKey, type AIProvider } from '../ai/summarizer';

export default function Settings() {
  const [provider, setProvider] = useState<AIProvider>('groq');
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'none' | 'success' | 'error'>('none');

  useEffect(() => {
    getAIConfig().then(config => {
      if (config) {
        setProvider(config.provider);
        setApiKey(config.apiKey);
      }
    });
  }, []);

  const handleSave = async () => {
    await setAIConfig({ provider, apiKey });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult('none');
    const ok = await testAPIKey({ provider, apiKey });
    setTestResult(ok ? 'success' : 'error');
    setTesting(false);
  };

  return (
    <div>
      <div className="section">
        <h2>AI Provider</h2>
        <label>Choose your AI provider</label>
        <select value={provider} onChange={e => setProvider(e.target.value as AIProvider)}>
          <option value="groq">Groq (free, fast)</option>
          <option value="gemini">Google Gemini (free)</option>
        </select>

        <label>API Key</label>
        <input
          type="password"
          value={apiKey}
          onChange={e => setApiKey(e.target.value)}
          placeholder="Paste your API key here..."
        />

        <div className="help-text">
          Get a free API key:
          <br />
          <a href="https://console.groq.com/keys" target="_blank" className="key-link">Groq → console.groq.com/keys</a>
          <a href="https://aistudio.google.com/apikey" target="_blank" className="key-link">Gemini → aistudio.google.com/apikey</a>
          <br />
          Your key is stored locally in your browser and never sent to any server except the AI provider.
        </div>

        <button className="btn" onClick={handleSave}>Save</button>
        <button className="btn btn-secondary" onClick={handleTest} disabled={testing || !apiKey}>
          {testing ? 'Testing...' : 'Test Key'}
        </button>

        {saved && <div className="status success">✓ Settings saved!</div>}
        {testResult === 'success' && <div className="status success">✓ API key works!</div>}
        {testResult === 'error' && <div className="status error">✗ API key test failed. Check your key and provider.</div>}
      </div>

      <div className="section">
        <h2>About ClipMind</h2>
        <div className="help-text">
          ClipMind captures and summarizes anything you read online.
          All clips are stored locally in your browser — no server, no account, full privacy.
          <br /><br />
          Free tier: 20 clips/month with AI summaries.
          <br />
          Pro tier ($4.99/mo): unlimited clips, semantic search, auto-tags, export.
        </div>
      </div>
    </div>
  );
}
