import { DocumentInfo, DocumentPage } from '../types';

export interface ActiveDocumentState {
  info: DocumentInfo | null;
  pages: DocumentPage[];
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
 * Save active document to persistent browser storage (IndexedDB)
 */
export async function saveDocumentToStorage(state: ActiveDocumentState): Promise<void> {
  try {
    const db = await openDB();
    if (!db) return;

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const serialized = {
      info: state.info ? {
        name: state.info.name,
        type: state.info.type,
        pdfBytes: state.info.pdfBytes, // Structured cloning handles Uint8Array natively
        totalPages: state.info.totalPages,
        fileSize: state.info.fileSize,
      } : null,
      pages: state.pages || [],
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
 * Load active document from persistent browser storage (IndexedDB)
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

      request.onsuccess = () => {
        db.close();
        resolve(request.result || null);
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
 * Sets the active document across the entire application and notifies
 * all subscribed tools and UI components. Automatically handles
 * persistent local storage inside IndexedDB.
 */
export function setActiveDocument(info: DocumentInfo | null, pages: DocumentPage[] = []): void {
  activeDocumentState = { info, pages };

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
          info,
          hasPdfBytes: Boolean(info?.pdfBytes),
          docName: info?.name || '',
          fileSize: info?.fileSize || 0,
          totalPages: info?.totalPages || pages.length,
        },
      })
    );
  }

  // Update persistent browser IndexedDB store as active document changes
  if (info) {
    saveDocumentToStorage({ info, pages });
  } else {
    clearDocumentFromStorage();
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

// Asynchronously load the restored document if available upon application initialization
if (typeof window !== 'undefined') {
  loadDocumentFromStorage().then((stored) => {
    if (stored && stored.info) {
      activeDocumentState = {
        info: stored.info,
        pages: stored.pages || [],
      };
      
      // Notify active subscribers immediately of the loaded/restored document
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
          },
        })
      );
    }
  });
}
