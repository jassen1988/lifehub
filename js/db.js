// طبقة IndexedDB رقيقة. كل البيانات على الجهاز فقط.
const DB_NAME = 'lifehub';
const DB_VER = 3; // v2: مخزن income، v3: مخزن loans (الترقية تحافظ على كل البيانات القديمة)
export const STORES = ['tasks', 'ideas', 'expenses', 'needs', 'income', 'loans'];

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(stores, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
    fn(t);
  });
}

export async function getAll(store) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const put = (store, obj) => tx(store, 'readwrite', (t) => t.objectStore(store).put(obj));
export const del = (store, id) => tx(store, 'readwrite', (t) => t.objectStore(store).delete(id));

export async function kvGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => resolve(r.result ? r.result.value : undefined);
    r.onerror = () => reject(r.error);
  });
}
export const kvSet = (key, value) => tx('kv', 'readwrite', (t) => t.objectStore('kv').put({ key, value }));

/** استبدال كامل لبيانات التطبيق (الإعدادات تُستبدل أيضًا، أما القفل فلا يُمس) */
export const replaceAll = (data) =>
  tx([...STORES, 'kv'], 'readwrite', (t) => {
    for (const s of STORES) {
      const os = t.objectStore(s);
      os.clear();
      (data[s] || []).forEach((o) => os.put(o));
    }
    if (data.settings) t.objectStore('kv').put({ key: 'settings', value: data.settings });
  });

export const mergeAll = (data) =>
  tx([...STORES, 'kv'], 'readwrite', (t) => {
    for (const s of STORES) (data[s] || []).forEach((o) => t.objectStore(s).put(o));
    if (data.settings) t.objectStore('kv').put({ key: 'settings', value: data.settings });
  });
