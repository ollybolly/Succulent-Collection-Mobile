// Local storage on the device (IndexedDB).
// Every record lives in one store with a `type` field. Photo image data lives
// in a separate store so the records stay small and quick to sync.

const DB_NAME = 'succulent-collection';
const DB_VERSION = 1;

export const TYPES = ['plant', 'measurement', 'event', 'flowering', 'soilMix',
  'sowing', 'count', 'sowingEvent', 'photo'];

// Fields kept on this device only and never written to Dropbox.
export const LOCAL_FIELDS = ['_uploaded', '_remoteMissing'];

let dbp = null;
const listeners = new Set();

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const recs = db.createObjectStore('records', { keyPath: 'id' });
      recs.createIndex('type', 'type');
      db.createObjectStore('blobs', { keyPath: 'id' });
      db.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(stores, mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode);
    let out;
    Promise.resolve(fn(t)).then(v => { out = v; });
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const nowIso = () => new Date().toISOString();
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---- In-memory cache so screens render instantly ----
let cache = null;

export async function loadAll() {
  if (cache) return cache;
  const all = await tx(['records'], 'readonly', t => reqP(t.objectStore('records').getAll()));
  cache = new Map(all.map(r => [r.id, r]));
  return cache;
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(info) { for (const fn of listeners) { try { fn(info); } catch (e) { console.error(e); } } }

export async function all(type, { withDeleted = false } = {}) {
  const c = await loadAll();
  const out = [];
  for (const r of c.values()) if (r.type === type && (withDeleted || !r.deleted)) out.push(r);
  return out;
}

export async function get(id) { const c = await loadAll(); const r = c.get(id); return r && !r.deleted ? r : null; }
export async function getRaw(id) { const c = await loadAll(); return c.get(id) || null; }

export async function children(type, key, parentId) {
  return (await all(type)).filter(r => r[key] === parentId);
}

// Save one record (new or changed). Marks the collection as changed for sync.
export async function save(rec, { silent = false, keepStamp = false } = {}) {
  await loadAll();
  if (!rec.id) rec.id = uid();
  if (!rec.createdAt) rec.createdAt = nowIso();
  if (!keepStamp) rec.updatedAt = nowIso();
  await tx(['records', 'meta'], 'readwrite', t => {
    t.objectStore('records').put(rec);
    if (!silent) t.objectStore('meta').put(true, 'dirty');
  });
  cache.set(rec.id, rec);
  if (!silent) emit({ kind: 'save', rec });
  return rec;
}

// Save many records in one go (used by sync and import).
export async function saveMany(recs, { markDirty = false } = {}) {
  await loadAll();
  await tx(['records', 'meta'], 'readwrite', t => {
    const s = t.objectStore('records');
    for (const r of recs) s.put(r);
    if (markDirty) t.objectStore('meta').put(true, 'dirty');
  });
  for (const r of recs) cache.set(r.id, r);
  emit({ kind: 'bulk' });
}

// Deleting keeps a small marker so the deletion reaches other devices.
export async function remove(id) {
  const r = await getRaw(id);
  if (!r) return;
  const tomb = { id: r.id, type: r.type, createdAt: r.createdAt, updatedAt: nowIso(), deleted: true };
  if (r.type === 'photo') { tomb.file = r.file; tomb._uploaded = r._uploaded; }
  await save(tomb);
  if (r.type === 'photo') await deleteBlob(id);
}

// Delete a record and everything that hangs off it.
export async function removeTree(id) {
  const r = await get(id);
  if (!r) return;
  const c = await loadAll();
  const kids = [];
  for (const x of c.values()) {
    if (x.deleted) continue;
    if (r.type === 'plant' && x.plantId === id) kids.push(x.id);
    if (r.type === 'sowing' && x.sowingId === id && x.type !== 'plant') kids.push(x.id);
    if (r.type === 'count' && x.type === 'photo' && x.countId === id) kids.push(x.id);
    if (r.type === 'flowering' && x.type === 'photo' && x.floweringId === id) kids.push(x.id);
  }
  for (const k of kids) await remove(k);
  await remove(id);
}

// ---- Photo image data ----
export async function putBlob(id, data) {
  await tx(['blobs'], 'readwrite', t => { t.objectStore('blobs').put({ id, ...data }); });
}
export async function getBlob(id) {
  return tx(['blobs'], 'readonly', t => reqP(t.objectStore('blobs').get(id)));
}
export async function deleteBlob(id) {
  await tx(['blobs'], 'readwrite', t => { t.objectStore('blobs').delete(id); });
}
export async function blobIds() {
  return tx(['blobs'], 'readonly', t => reqP(t.objectStore('blobs').getAllKeys()));
}

// ---- Settings and sync state ----
export async function getMeta(key) { return tx(['meta'], 'readonly', t => reqP(t.objectStore('meta').get(key))); }
export async function setMeta(key, val) { await tx(['meta'], 'readwrite', t => { t.objectStore('meta').put(val, key); }); }
export async function delMeta(key) { await tx(['meta'], 'readwrite', t => { t.objectStore('meta').delete(key); }); }

export async function wipeAll() {
  await tx(['records', 'blobs', 'meta'], 'readwrite', t => {
    t.objectStore('records').clear(); t.objectStore('blobs').clear(); t.objectStore('meta').clear();
  });
  cache = new Map();
  emit({ kind: 'bulk' });
}

// Plain copy of a record for Dropbox (drops device-only fields).
export function portable(r) {
  const o = { ...r };
  for (const f of LOCAL_FIELDS) delete o[f];
  return o;
}

// Ask the browser to keep this data (stops iOS clearing it under storage pressure).
export async function requestPersist() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch { /* ignore */ }
  return false;
}
