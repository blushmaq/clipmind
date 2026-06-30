# ClipMind — AI Web Clipper

A Chrome extension that captures anything you read online and builds an AI-searchable knowledge base. Click the extension on any article, page, or document → AI extracts a 3-bullet summary, auto-tags it, and saves it locally. Search later by keyword.

## Features

- **One-click clip & summarize** — AI generates 3 bullet points for any page
- **Auto-tags** — AI generates relevant tags automatically
- **Local storage** — all clips stored in IndexedDB, no server, no account
- **Privacy-first** — your API key never leaves your browser
- **BYOK** — bring your own AI API key (Groq or Gemini, both free)

## Setup (Development)

1. Install dependencies:
   ```
   cd ~/Projects/clipmind
   npm install
   ```

2. Build the extension:
   ```
   npm run build
   ```

3. Load in Chrome:
   - Open `chrome://extensions/`
   - Enable "Developer mode" (top right toggle)
   - Click "Load unpacked"
   - Select the `dist/` folder

4. Configure API key:
   - Click the extension icon
   - Click "Open Settings"
   - Choose provider (Groq or Gemini)
   - Paste your API key
   - Click "Test Key" to verify
   - Click "Save"

5. Start clipping:
   - Navigate to any web page
   - Click the ClipMind extension icon
   - Click "Clip & Summarize this page"
   - Your clip appears in the popup library

## Getting a Free API Key

- **Groq** (recommended, fast): https://console.groq.com/keys
- **Google Gemini**: https://aistudio.google.com/apikey

Both are free with generous limits. No credit card required.

## Tech Stack

- Manifest V3 Chrome Extension
- TypeScript + Vite
- React (popup + settings UI)
- IndexedDB (local storage)
- Groq / Gemini API (AI summaries)

## Project Structure

```
clipmind/
├── public/
│   ├── manifest.json      # Chrome extension manifest
│   └── icons/             # Extension icons
├── src/
│   ├── ai/
│   │   └── summarizer.ts  # AI summary logic (Groq + Gemini)
│   ├── background/
│   │   └── index.ts       # Service worker (clip handling, context menu)
│   ├── content/
│   │   └── index.ts       # Content script (page text extraction)
│   ├── storage/
│   │   └── db.ts          # IndexedDB storage layer
│   ├── popup/
│   │   ├── App.tsx        # Popup UI (clip library, search)
│   │   ├── main.tsx       # React entry
│   │   ├── popup.css      # Popup styles
│   │   └── index.html     # Popup HTML
│   └── settings/
│       ├── Settings.tsx   # Settings UI (API key config)
│       ├── main.tsx       # React entry
│       └── index.html     # Settings HTML
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Roadmap

- [x] One-click clip & AI summarize
- [x] Local IndexedDB storage
- [x] Keyword search
- [x] Auto-tags
- [x] Settings page (BYOK)
- [ ] Semantic search (embeddings)
- [ ] YouTube transcript summary
- [ ] PDF summary
- [ ] Text highlights
- [ ] Export to Notion/Obsidian/Markdown
- [ ] Pro tier (license key system)
- [ ] Daily digest email
- [ ] Dark/light toggle

## License

MIT
