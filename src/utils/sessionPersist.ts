/**
 * 4-Layer Unbreakable Persistent Session Storage (Cookie + localStorage + IndexedDB + Server Cookie).
 * Ensures Admin username/password login and Customer key login NEVER cut out across
 * Chrome, Safari, Samsung Internet, Mi Browser, UC Browser, Vivo/Oppo browsers, iOS, and Android WebView.
 */

const IDB_NAME = 'tamilan_persist_db_v1';
const IDB_STORE = 'kv';
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 400; // 400 days (maximum allowed by modern browsers)

function writeCookie(name: string, value: string | null): void {
  if (typeof document === 'undefined') return;
  try {
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const secureFlag = isHttps ? '; Secure' : '';
    const sameSite = isHttps ? 'SameSite=None' : 'SameSite=Lax';
    if (value === null) {
      document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; ${sameSite}${secureFlag}`;
      document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`;
    } else {
      const encoded = `${encodeURIComponent(name)}=${encodeURIComponent(value)}`;
      // Write with SameSite=Lax first (universally supported on older Android/iOS browsers)
      document.cookie = `${encoded}; Path=/; Max-Age=${COOKIE_MAX_AGE_SEC}; SameSite=Lax${secureFlag}`;
      // Also reinforce for HTTPS iframes / WebViews
      if (isHttps) {
        document.cookie = `${encoded}; Path=/; Max-Age=${COOKIE_MAX_AGE_SEC}; SameSite=None; Secure`;
      }
    }
  } catch {
    // ignore restricted cookie contexts
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  try {
    const target = `${encodeURIComponent(name)}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.indexOf(target) === 0) {
        return decodeURIComponent(trimmed.slice(target.length));
      }
    }
  } catch {
    // ignore malformed cookies
  }
  return null;
}

function openPersistDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeIdbValue(key: string, value: string | null): Promise<void> {
  const db = await openPersistDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      if (value === null) {
        store.delete(key);
      } else {
        store.put(value, key);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

export async function readIdbValue(key: string): Promise<string | null> {
  const db = await openPersistDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });
}

/**
 * Synchronously reads a persistent value from localStorage -> sessionStorage -> document.cookie.
 */
export function readPersistentSync(key: string): string | null {
  try {
    const ls = window.localStorage.getItem(key);
    if (ls) return ls;
  } catch {
    // localStorage may throw in iOS Private Mode or restricted WebView
  }
  const ck = readCookie(key);
  if (ck) {
    // Heal localStorage from cookie if possible
    try {
      window.localStorage.setItem(key, ck);
    } catch {
      // ignore
    }
    return ck;
  }
  try {
    const ss = window.sessionStorage.getItem(key);
    if (ss) return ss;
  } catch {
    // ignore
  }
  return null;
}

/**
 * Writes a persistent value across localStorage + sessionStorage + document.cookie + IndexedDB.
 */
export function writePersistentValue(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // ignore quota / restricted storage
  }
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // ignore
  }
  writeCookie(key, value);
  void writeIdbValue(key, value);
}

/**
 * Asynchronously restores a persistent value from IndexedDB if sync layers were evicted.
 */
export async function readPersistentAsync(key: string): Promise<string | null> {
  const syncVal = readPersistentSync(key);
  if (syncVal) return syncVal;
  const idbVal = await readIdbValue(key);
  if (idbVal) {
    // Heal cookie & localStorage automatically
    writePersistentValue(key, idbVal);
    return idbVal;
  }
  return null;
}

/**
 * Persists Admin login session on the server via long-lived HttpOnly cookie as Layer 4.
 */
export async function syncServerAdminSession(username: string | null): Promise<void> {
  try {
    if (username) {
      await fetch('/api/session/admin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
    } else {
      await fetch('/api/session/admin', {
        method: 'DELETE',
        credentials: 'include',
      });
    }
  } catch {
    // offline or static host — client layers still keep Admin signed in
  }
}

export async function checkServerAdminSession(): Promise<string | null> {
  try {
    const res = await fetch('/api/session/admin', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { authenticated?: boolean; username?: string };
    return data.authenticated && data.username ? data.username : null;
  } catch {
    return null;
  }
}

export async function syncServerCustomerSession(keyId: string | null, keyCode?: string): Promise<void> {
  try {
    if (keyId) {
      await fetch('/api/session/customer', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyId, keyCode: keyCode || '' }),
      });
    } else {
      await fetch('/api/session/customer', {
        method: 'DELETE',
        credentials: 'include',
      });
    }
  } catch {
    // ignore offline errors
  }
}

export async function checkServerCustomerSession(): Promise<{ keyId: string; keyCode?: string } | null> {
  try {
    const res = await fetch('/api/session/customer', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { authenticated?: boolean; keyId?: string; keyCode?: string };
    return data.authenticated && data.keyId ? { keyId: data.keyId, keyCode: data.keyCode } : null;
  } catch {
    return null;
  }
}
