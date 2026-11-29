import type { PacingMode, TonePreset } from './tags';

export interface StoredTake {
  id: string;
  createdAt: number;
  voiceId?: string;
  voiceName?: string;
  rawText: string;
  taggedText: string;
  tonePreset: TonePreset;
  pacing: PacingMode;
  expressiveness: number;
  clarity: number;
  durationSeconds: number;
  audioBase64: string;
  mimeType: string;
  autoTagged: boolean;
  tagSummary?: string;
}

const DB_NAME = 'adam_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'takes';
const LS_FALLBACK_KEY = 'adam_studio_takes_meta_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function listTakes(): Promise<StoredTake[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredTake[]) ?? [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read takes'));
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as StoredTake[];
      return parsed.sort((a, b) => b.createdAt - a.createdAt);
    } catch {
      return [];
    }
  }
}

export async function saveTake(take: StoredTake): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(take);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to save take'));
    });
  } catch {
    try {
      const existing = await listTakes();
      const updated = [take, ...existing.filter((t) => t.id !== take.id)].slice(0, 10);
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota issues in restricted fallback
    }
  }
}

export async function deleteTake(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to delete take'));
    });
  } catch {
    try {
      const existing = await listTakes();
      localStorage.setItem(
        LS_FALLBACK_KEY,
        JSON.stringify(existing.filter((t) => t.id !== id))
      );
    } catch {
      // Ignore
    }
  }
}

export async function clearAllTakes(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to clear takes'));
    });
  } catch {
    try {
      localStorage.removeItem(LS_FALLBACK_KEY);
    } catch {
      // Ignore
    }
  }
}
