const DB_NAME = 'jiuko-db';
const VERSION = 1;
const STORES = ['profile', 'garments', 'generations'];

let dbp = null;

export function openDB() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function run(store, mode, fn) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const os = t.objectStore(store);
        let read = () => undefined;
        try {
          read = fn(os);
        } catch (err) {
          reject(err);
          return;
        }
        t.oncomplete = () => resolve(read());
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('transaction aborted'));
      })
  );
}

export function put(store, value) {
  return run(store, 'readwrite', (os) => {
    os.put(value);
    return () => value;
  });
}

export function get(store, id) {
  return run(store, 'readonly', (os) => {
    let out = null;
    os.get(id).onsuccess = (e) => {
      out = e.target.result ?? null;
    };
    return () => out;
  });
}

export function all(store) {
  return run(store, 'readonly', (os) => {
    let out = [];
    os.getAll().onsuccess = (e) => {
      out = e.target.result || [];
    };
    return () => out;
  });
}

export function del(store, id) {
  return run(store, 'readwrite', (os) => {
    os.delete(id);
    return () => true;
  });
}

export function clearStore(store) {
  return run(store, 'readwrite', (os) => {
    os.clear();
    return () => true;
  });
}

export async function clearAll() {
  for (const store of STORES) await clearStore(store);
}

export function uid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export async function getStats() {
  const [garments, generations, profile] = await Promise.all([
    all('garments'),
    all('generations'),
    get('profile', 'main')
  ]);
  return {
    garmentCount: garments.length,
    generationCount: generations.length,
    hasProfile: Boolean(profile?.photo)
  };
}
