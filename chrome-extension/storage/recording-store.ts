/**
 * Reunitool Extension IndexedDB Recording Storage
 * Persists MediaRecorder chunks safely to survive popup closure.
 * Supports dynamic MIME types for both Audio Only and Audio + Video sessions.
 */

const DB_NAME = 'reunitool_recorder_db';
const DB_VERSION = 2;
const CHUNK_STORE_NAME = 'audio_chunks';
const META_STORE_NAME = 'session_meta';

export interface StoredChunk {
  id?: number;
  sessionId: string;
  chunkIndex: number;
  data: Blob;
  timestamp: number;
}

export interface SessionMeta {
  sessionId: string;
  captureMode: 'audio' | 'video';
  mimeType: string;
  startedAt: string;
}

export class RecordingStore {
  private dbPromise: Promise<IDBDatabase>;

  constructor() {
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = event => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(CHUNK_STORE_NAME)) {
          const store = db.createObjectStore(CHUNK_STORE_NAME, { keyPath: 'id', autoIncrement: true });
          store.createIndex('sessionId', 'sessionId', { unique: false });
        }
        if (!db.objectStoreNames.contains(META_STORE_NAME)) {
          db.createObjectStore(META_STORE_NAME, { keyPath: 'sessionId' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async saveSessionMeta(meta: SessionMeta): Promise<void> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(META_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(META_STORE_NAME);
      const req = store.put(meta);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getSessionMeta(sessionId: string): Promise<SessionMeta | null> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(META_STORE_NAME, 'readonly');
      const store = transaction.objectStore(META_STORE_NAME);
      const req = store.get(sessionId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async saveChunk(sessionId: string, chunkIndex: number, chunkBlob: Blob): Promise<void> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(CHUNK_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(CHUNK_STORE_NAME);
      const record: StoredChunk = {
        sessionId,
        chunkIndex,
        data: chunkBlob,
        timestamp: Date.now()
      };
      const req = store.add(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async addChunk(sessionId: string, chunkIndex: number, chunkBlob: Blob): Promise<void> {
    return this.saveChunk(sessionId, chunkIndex, chunkBlob);
  }

  async getAssembledBlob(sessionId: string): Promise<Blob> {
    const res = await this.assembleRecording(sessionId);
    return res.blob;
  }

  async assembleRecording(sessionId: string, fallbackMime?: string): Promise<{ blob: Blob; mimeType: string; captureMode: 'audio' | 'video' }> {
    const db = await this.dbPromise;
    const meta = await this.getSessionMeta(sessionId);

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(CHUNK_STORE_NAME, 'readonly');
      const store = transaction.objectStore(CHUNK_STORE_NAME);
      const index = store.index('sessionId');
      const req = index.getAll(sessionId);

      req.onsuccess = () => {
        const chunks: StoredChunk[] = req.result;
        chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        const blobs = chunks.map(c => c.data);

        const captureMode = meta?.captureMode || 'audio';
        const mimeType = meta?.mimeType || fallbackMime || (captureMode === 'video' ? 'video/webm' : 'audio/webm;codecs=opus');
        const combined = new Blob(blobs, { type: mimeType });

        resolve({
          blob: combined,
          mimeType,
          captureMode
        });
      };

      req.onerror = () => reject(req.error);
    });
  }

  async clearSession(sessionId: string): Promise<void> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([CHUNK_STORE_NAME, META_STORE_NAME], 'readwrite');
      const chunkStore = transaction.objectStore(CHUNK_STORE_NAME);
      const metaStore = transaction.objectStore(META_STORE_NAME);

      const index = chunkStore.index('sessionId');
      const req = index.openCursor(IDBKeyRange.only(sessionId));

      req.onsuccess = event => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };

      metaStore.delete(sessionId);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
}

export const recordingStore = new RecordingStore();
