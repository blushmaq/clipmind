// IndexedDB storage layer for ClipMind
// Stores clips locally — no server, no account, privacy-first

const DB_NAME = 'clipmind-db';
const DB_VERSION = 1;
const STORE_CLIPS = 'clips';

export interface Clip {
  id: string;
  url: string;
  title: string;
  summary: string[];      // 3 bullet points
  tags: string[];          // auto-generated tags
  content: string;         // extracted page text (truncated)
  highlights: string[];    // user-selected text passages
  favicon: string;         // favicon URL
  createdAt: number;       // timestamp
  embedding?: number[];     // for semantic search (pro tier)
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CLIPS)) {
        const store = db.createObjectStore(STORE_CLIPS, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('url', 'url', { unique: false });
      }
    };
  });
}

export async function saveClip(clip: Clip): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readwrite');
    tx.objectStore(STORE_CLIPS).put(clip);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getClip(id: string): Promise<Clip | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readonly');
    const req = tx.objectStore(STORE_CLIPS).get(id);
    req.onsuccess = () => { db.close(); resolve(req.result); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function getAllClips(): Promise<Clip[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readonly');
    const req = tx.objectStore(STORE_CLIPS).getAll();
    req.onsuccess = () => {
      db.close();
      const clips = (req.result as Clip[]).sort((a, b) => b.createdAt - a.createdAt);
      resolve(clips);
    };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function deleteClip(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readwrite');
    tx.objectStore(STORE_CLIPS).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function searchClips(query: string): Promise<Clip[]> {
  const all = await getAllClips();
  if (!query.trim()) return all;
  const q = query.toLowerCase();
  return all.filter(c =>
    c.title.toLowerCase().includes(q) ||
    c.summary.some(s => s.toLowerCase().includes(q)) ||
    c.tags.some(t => t.toLowerCase().includes(q)) ||
    c.content.toLowerCase().includes(q)
  );
}

export async function getClipCount(): Promise<number> {
  const all = await getAllClips();
  return all.length;
}
