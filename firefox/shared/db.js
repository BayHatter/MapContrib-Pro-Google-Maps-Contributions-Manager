// IndexedDB wrapper (shared by the dashboard and the service worker)
const NAME = 'mapcontrib-pro', VERSION = 1;
export const STORES = ['records', 'collections', 'folders', 'journal', 'reminders', 'searches', 'backups'];
let dbp = null;
export function openDB() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s)) {
          const st = db.createObjectStore(s, { keyPath: 'id' });
          if (s === 'records') { st.createIndex('type', 'type'); st.createIndex('date', 'date'); }
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbp = null; reject(req.error); };
  });
  return dbp;
}
async function run(store, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let req;
    try { req = fn(tx.objectStore(store)); } catch (e) { try { tx.abort(); } catch {} reject(e); return; }
    tx.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Database transaction aborted'));
  });
}
export const getAll = s => run(s, 'readonly', st => st.getAll());
export const get = (s, id) => run(s, 'readonly', st => st.get(id));
export const put = (s, o) => run(s, 'readwrite', st => { st.put(o); });
export const putMany = (s, arr) => run(s, 'readwrite', st => { for (const o of arr) st.put(o); });
export const del = (s, id) => run(s, 'readwrite', st => { st.delete(id); });
export const delMany = (s, ids) => run(s, 'readwrite', st => { for (const i of ids) st.delete(i); });
export const clear = s => run(s, 'readwrite', st => { st.clear(); });
export const count = s => run(s, 'readonly', st => st.count());
export const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
