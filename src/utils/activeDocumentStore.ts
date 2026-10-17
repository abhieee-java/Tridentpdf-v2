import { DocumentInfo, DocumentPage } from '../types';

/**
 * Strict 1-hour Maximum Retention Policy (DPDP Act 2023 & Privacy Architecture):
 * Any document loaded into TridentPDF will automatically expire and be permanently
 * purged from browser RAM and IndexedDB after 1 hour (3600 seconds) of inactivity/session.
 */
export const ACTIVE_DOCUMENT_TTL_MS = 60 * 60 * 1000; // 1 hour (3,600,000 ms)

export interface ActiveDocumentState {
  info: DocumentInfo | null;
  pages: DocumentPage[];
  loadedAt?: number;
  expiresAt?: number;
}

let activeDocumentState: ActiveDocumentState = {
  info: null,
  pages: [],
};

const listeners = new Set<(state: ActiveDocumentState) => void>();

// IndexedDB Constants
const DB_NAME = 'TridentPDF_DB';
const STORE_NAME = 'document_store';
const KEY_NAME = 'current_document';

let ttlTimer: any = null;

function scheduleTtlExpiration(expiresAt: number): void {
  cancelTtlExpiration();
  const delay = Math.max(0, expiresAt - Date.now());
  ttlTimer = setTimeout(() => {
    expireActiveDocument('1-hour privacy TTL expired');
  }, delay);
}

function cancelTtlExpiration(): void {
  if (ttlTimer) {
    clearTimeout(ttlTimer);
    ttlTimer = null;
  }
}

/**
 * Open the IndexedDB database safely
 */
function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    try {
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = (err) => {
        console.warn('IndexedDB database failed to open:', err);
        resolve(null);
      };
    } catch (err) {
      console.warn('Exception while opening IndexedDB:', err);
      resolve(null);
    }
  });
}

/**
 * Save active document to persistent browser storage (IndexedDB) with 1-hour TTL metadata
 */
export async function saveDocumentToStorage(state: ActiveDocumentState): Promise<void> {
  try {
    const db = await openDB();
    if (!db) return;

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const now = Date.now();
    const loadedAt = state.loadedAt || state.info?.loadedAt || now;
    const expiresAt = state.expiresAt || state.info?.expiresAt || (loadedAt + ACTIVE_DOCUMENT_TTL_MS);

    const serialized = {
      info: state.info ? {
        name: state.info.name,
        type: state.info.type,
        pdfBytes: state.info.pdfBytes, // Structured cloning handles Uint8Array natively
        totalPages: state.info.totalPages,
        fileSize: state.info.fileSize,
        isDigitallySigned: state.info.isDigitallySigned,
        loadedAt,
        expiresAt,
      } : null,
      pages: state.pages || [],
      loadedAt,
      expiresAt,
      savedAt: now,
    };

    const request = store.put(serialized, KEY_NAME);
    request.onerror = (err) => {
      console.warn('IndexedDB put transaction error:', err);
    };

    tx.oncomplete = () => {
      db.close();
    };
  } catch (err) {
    console.warn('Error saving active document to IndexedDB:', err);
  }
}

/**
 * Load active document from persistent browser storage (IndexedDB).
 * Strictly enforces 1-hour retention: purges and returns null if older than 1 hour.
 */
export async function loadDocumentFromStorage(): Promise<ActiveDocumentState | null> {
  return new Promise(async (resolve) => {
    try {
      const db = await openDB();
      if (!db) {
        resolve(null);
        return;
      }

      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(KEY_NAME);

      request.onsuccess = async () => {
        db.close();
        const stored = request.result;
        if (!stored || !stored.info) {
          resolve(null);
          return;
        }

        const now = Date.now();
        const loadedAt = stored.loadedAt || stored.savedAt || stored.info?.loadedAt || 0;
        const expiresAt = stored.expiresAt || stored.info?.expiresAt || (loadedAt > 0 ? loadedAt + ACTIVE_DOCUMENT_TTL_MS : 0);

        // If missing timestamps (legacy eternal document) or older than 1 hour: PURGE IMMEDIATELY
        if (loadedAt === 0 || now >= expiresAt || (now - loadedAt) >= ACTIVE_DOCUMENT_TTL_MS) {
          console.info('[TridentPDF Privacy] Active document exceeded 1-hour retention limit. Auto-purging from browser storage.');
          await clearDocumentFromStorage();
          resolve(null);
          return;
        }

        const restoredInfo: DocumentInfo = {
          ...stored.info,
          loadedAt,
          expiresAt,
        };

        resolve({
          info: restoredInfo,
          pages: stored.pages || [],
          loadedAt,
          expiresAt,
        });
      };

      request.onerror = (err) => {
        console.warn('IndexedDB read request error:', err);
        db.close();
        resolve(null);
      };
    } catch (err) {
      console.warn('Error loading active document from IndexedDB:', err);
      resolve(null);
    }
  });
}

/**
 * Clear the active document from persistent browser storage (IndexedDB)
 */
export async function clearDocumentFromStorage(): Promise<void> {
  try {
    const db = await openDB();
    if (!db) return;

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(KEY_NAME);

    tx.oncomplete = () => {
      db.close();
    };
  } catch (err) {
    console.warn('Error clearing active document from IndexedDB:', err);
  }
}

/**
 * Returns current globally active document state
 */
export function getActiveDocument(): ActiveDocumentState {
  return activeDocumentState;
}

/**
 * Checks if current document has exceeded 1-hour expiration and purges if needed.
 * Returns true if expired and purged, false if active or no document.
 */
export function checkDocumentExpiration(): boolean {
  if (!activeDocumentState.info || !activeDocumentState.expiresAt) return false;
  if (Date.now() >= activeDocumentState.expiresAt) {
    expireActiveDocument('1-hour privacy TTL expired');
    return true;
  }
  return false;
}

/**
 * Purges active document from memory and IndexedDB storage upon 1-hour expiration.
 * Notifies all subscribers and dispatches global event.
 */
export function expireActiveDocument(reason: string = '1-hour privacy TTL expired'): void {
  if (!activeDocumentState.info) return;

  const expiredDocName = activeDocumentState.info.name || 'Document';
  console.info(`[TridentPDF Security] Active document "${expiredDocName}" purged from RAM and IndexedDB (${reason})`);

  cancelTtlExpiration();
  activeDocumentState = {
    info: null,
    pages: [],
    loadedAt: undefined,
    expiresAt: undefined,
  };

  clearDocumentFromStorage();

  // Notify active subscribers
  listeners.forEach((listener) => {
    try {
      listener(activeDocumentState);
    } catch (e) {
      console.error('Error notifying active document subscriber upon expiration:', e);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('trident:active-document-expired', {
        detail: {
          docName: expiredDocName,
          reason,
          timestamp: Date.now(),
        },
      })
    );

    window.dispatchEvent(
      new CustomEvent('trident:active-document-changed', {
        detail: {
          info: null,
          hasPdfBytes: false,
          docName: '',
          fileSize: 0,
          totalPages: 0,
        },
      })
    );
  }
}

/**
 * Sets the active document across the entire application and notifies
 * all subscribed tools and UI components. Automatically enforces
 * 1-hour maximum retention in memory and persistent storage.
 */
export function setActiveDocument(
  info: DocumentInfo | null,
  pages: DocumentPage[] = [],
  customLoadedAt?: number
): void {
  cancelTtlExpiration();

  if (info) {
    const now = Date.now();
    const loadedAt = customLoadedAt || info.loadedAt || now;
    const expiresAt = info.expiresAt || (loadedAt + ACTIVE_DOCUMENT_TTL_MS);

    const docWithTtl: DocumentInfo = {
      ...info,
      loadedAt,
      expiresAt,
    };

    activeDocumentState = {
      info: docWithTtl,
      pages,
      loadedAt,
      expiresAt,
    };

    // Schedule automatic timer purge exactly at 1 hour
    scheduleTtlExpiration(expiresAt);

    // Persist to storage with TTL metadata
    saveDocumentToStorage(activeDocumentState);
  } else {
    activeDocumentState = {
      info: null,
      pages: [],
      loadedAt: undefined,
      expiresAt: undefined,
    };
    clearDocumentFromStorage();
  }

  listeners.forEach((listener) => {
    try {
      listener(activeDocumentState);
    } catch (e) {
      console.error('Error notifying active document subscriber:', e);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('trident:active-document-changed', {
        detail: {
          info: activeDocumentState.info,
          hasPdfBytes: Boolean(activeDocumentState.info?.pdfBytes),
          docName: activeDocumentState.info?.name || '',
          fileSize: activeDocumentState.info?.fileSize || 0,
          totalPages: activeDocumentState.info?.totalPages || pages.length,
          loadedAt: activeDocumentState.loadedAt,
          expiresAt: activeDocumentState.expiresAt,
        },
      })
    );
  }
}

/**
 * Subscribe to active document updates
 */
export function subscribeToActiveDocument(
  callback: (state: ActiveDocumentState) => void
): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

// Browser lifecycle integration: restore if within 1 hour, or purge and watch for expiration
if (typeof window !== 'undefined') {
  loadDocumentFromStorage().then((stored) => {
    if (stored && stored.info) {
      const now = Date.now();
      if (stored.expiresAt && now >= stored.expiresAt) {
        clearDocumentFromStorage();
        return;
      }

      activeDocumentState = {
        info: stored.info,
        pages: stored.pages || [],
        loadedAt: stored.loadedAt,
        expiresAt: stored.expiresAt,
      };

      if (stored.expiresAt) {
        scheduleTtlExpiration(stored.expiresAt);
      }

      // Notify active subscribers immediately
      listeners.forEach((listener) => {
        try {
          listener(activeDocumentState);
        } catch (e) {
          console.error('Error in delayed restoration active document subscriber:', e);
        }
      });

      // Fire global system event
      window.dispatchEvent(
        new CustomEvent('trident:active-document-changed', {
          detail: {
            info: stored.info,
            hasPdfBytes: Boolean(stored.info?.pdfBytes),
            docName: stored.info?.name || '',
            fileSize: stored.info?.fileSize || 0,
            totalPages: stored.info?.totalPages || (stored.pages ? stored.pages.length : 0),
            loadedAt: stored.loadedAt,
            expiresAt: stored.expiresAt,
          },
        })
      );
    }
  });

  // Watchdog 1: Tab Visibility Change (handles laptop sleep/wake and background tab throttling)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkDocumentExpiration();
    }
  });

  // Watchdog 2: Window Focus
  window.addEventListener('focus', () => {
    checkDocumentExpiration();
  });

  // Watchdog 3: Heartbeat Interval (every 30 seconds)
  setInterval(() => {
    checkDocumentExpiration();
  }, 30000);
}
