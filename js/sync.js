// Keeps this device and Dropbox in step.
//
// Dropbox app folder layout:
//   /collection.json      all records (plants, measurements, events, sowings ...)
//   /photos/<id>.jpg      one file per photo
//   /tables/*.csv         optional plain tables, written on request from Settings
//
// Merge rule: for each record, the copy with the later `updatedAt` wins.
// Deleted records are kept as small markers so deletions reach every device.

import * as S from './store.js';
import * as D from './dropbox.js';
import { thumbFrom } from './images.js';

const FILE = '/collection.json';
const photoPath = id => `/photos/${id}.jpg`;

let running = null;
let queued = false;
const subs = new Set();
let state = { phase: 'idle', message: '', error: null };

export function onStatus(fn) { subs.add(fn); fn(state); return () => subs.delete(fn); }
function set(phase, message = '', error = null) {
  state = { phase, message, error };
  for (const fn of subs) { try { fn(state); } catch (e) { console.error(e); } }
}
export const status = () => state;

export function syncSoon(delay = 4000) {
  clearTimeout(syncSoon.t);
  syncSoon.t = setTimeout(() => { sync().catch(() => {}); }, delay);
}

export async function sync() {
  if (!(await D.connected())) return;
  if (!navigator.onLine) { set('offline', 'Offline'); return; }
  if (running) { queued = true; return running; }
  running = run().finally(() => {
    running = null;
    if (queued) { queued = false; syncSoon(500); }
  });
  return running;
}

async function run(attempt = 0) {
  try {
    set('busy', 'Syncing');
    await S.setMeta('dirty', false);

    // 1. Read the shared file.
    const got = await D.download(FILE);
    let remote = [];
    let rev = null;
    if (got) {
      const j = JSON.parse(await got.blob.text());
      remote = Array.isArray(j.records) ? j.records : [];
      rev = got.meta?.rev || null;
      if (!rev) rev = (await D.metadata(FILE))?.rev || null;
    }

    // 2. Merge.
    const localMap = await S.loadAll();
    const remoteMap = new Map(remote.map(r => [r.id, r]));
    const toSaveLocal = [];
    let remoteStale = !got;
    for (const r of remote) {
      const l = localMap.get(r.id);
      if (!l || (r.updatedAt || '') > (l.updatedAt || '')) {
        const merged = { ...r };
        if (r.type === 'photo') merged._uploaded = true;
        toSaveLocal.push(merged);
      } else if ((l.updatedAt || '') > (r.updatedAt || '')) remoteStale = true;
    }
    for (const l of localMap.values()) if (!remoteMap.has(l.id)) remoteStale = true;
    if (toSaveLocal.length) await S.saveMany(toSaveLocal);

    // The same desktop collection imported on two devices: keep one copy of each record.
    if (await collapseImportDuplicates(new Set(remoteMap.keys()))) remoteStale = true;

    // 3. Send new photos before the file that lists them.
    const photos = [...(await S.loadAll()).values()].filter(r => r.type === 'photo');
    const pending = photos.filter(p => !p.deleted && !p._uploaded);
    let n = 0;
    for (const p of pending) {
      const b = await S.getBlob(p.id);
      if (!b?.full) continue;
      set('busy', `Uploading photos ${++n}/${pending.length}`);
      await D.upload(photoPath(p.id), b.full);
      await S.save({ ...p, _uploaded: true }, { silent: true, keepStamp: true });
    }
    for (const p of photos.filter(x => x.deleted && x._uploaded)) {
      await D.del(photoPath(p.id));
      await S.save({ ...p, _uploaded: false }, { silent: true, keepStamp: true });
    }

    // 4. Write the merged file if Dropbox is behind.
    if (remoteStale) {
      set('busy', 'Saving to Dropbox');
      const records = [...(await S.loadAll()).values()].map(S.portable);
      const body = new Blob([JSON.stringify({ format: 'succulent-collection', version: 1, saved: S.nowIso(), records })], { type: 'application/json' });
      try {
        await D.upload(FILE, body, rev ? { '.tag': 'update', update: rev } : 'add');
      } catch (e) {
        // Another device saved in the meantime: merge again.
        if (e.status === 409 && attempt < 3) return run(attempt + 1);
        throw e;
      }
    }

    await S.setMeta('lastSync', S.nowIso());
    set('idle', 'Synced');

    // 5. Fetch thumbnails for photos taken on other devices (in the background).
    fetchThumbs().catch(e => console.warn('thumbnail fetch', e));
  } catch (e) {
    await S.setMeta('dirty', true);
    console.error(e);
    set('error', e.code === 'not_connected' ? 'Not connected' : 'Sync failed', e);
    throw e;
  }
}

// Records imported from the desktop app carry a `legacyId` (e.g. "plants:12").
// If two devices each imported the same database, each record exists twice under
// different ids. Keep the copy already in Dropbox (else the oldest), point every
// child record at it, carry over any later edits, and mark the other copy deleted.
const LINKS = ['plantId', 'sowingId', 'countId', 'floweringId', 'coverPhotoId'];
const SKIP = new Set(['id', 'createdAt', 'updatedAt', 'legacyId', 'deleted', '_uploaded', '_remoteMissing', 'file']);

export async function collapseImportDuplicates(remoteIds = new Set()) {
  const all = [...(await S.loadAll()).values()];
  const byKey = new Map();
  for (const r of all) {
    if (!r.legacyId || r.deleted) continue;
    if (!byKey.has(r.legacyId)) byKey.set(r.legacyId, []);
    byKey.get(r.legacyId).push(r);
  }
  const remap = new Map();
  const keepers = new Map();
  for (const list of byKey.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => (Number(remoteIds.has(b.id)) - Number(remoteIds.has(a.id))) || (a.createdAt || '').localeCompare(b.createdAt || ''));
    const keep = { ...list[0] };
    for (const d of list.slice(1)) {
      remap.set(d.id, keep.id);
      // A copy edited after import wins for its own fields.
      if ((d.updatedAt || '') > (keep.updatedAt || '')) {
        for (const [k, v] of Object.entries(d)) if (!SKIP.has(k)) keep[k] = v;
        keep.updatedAt = S.nowIso();
        keepers.set(keep.id, keep);
      }
    }
  }
  if (!remap.size) return 0;

  const changed = [];
  for (const r of all) {
    if (r.deleted) continue;
    if (remap.has(r.id)) {
      const tomb = { id: r.id, type: r.type, createdAt: r.createdAt, updatedAt: S.nowIso(), deleted: true };
      if (r.type === 'photo') { tomb.file = r.file; tomb._uploaded = r._uploaded; }
      changed.push(tomb);
      continue;
    }
    const c = { ...(keepers.get(r.id) || r) };
    let touched = keepers.has(r.id);
    for (const k of LINKS) if (c[k] && remap.has(c[k])) { c[k] = remap.get(c[k]); touched = true; }
    if (touched) { c.updatedAt = S.nowIso(); changed.push(c); }
  }
  // Reuse photo images already on this device instead of downloading them again.
  for (const [dup, keep] of remap) {
    const b = await S.getBlob(dup);
    if (b && !(await S.getBlob(keep))) await S.putBlob(keep, b);
    if (b) await S.deleteBlob(dup);
  }
  await S.saveMany(changed, { markDirty: true });
  console.info(`Merged ${remap.size} duplicate imported records`);
  return remap.size;
}

let thumbRun = null;
async function fetchThumbs() {
  if (thumbRun) return thumbRun;
  thumbRun = (async () => {
    const have = new Set(await S.blobIds());
    const need = (await S.all('photo')).filter(p => !have.has(p.id));
    let i = 0;
    const worker = async () => {
      while (i < need.length) {
        const p = need[i++];
        try {
          const thumb = await thumbnail(p.id);
          if (thumb) await S.putBlob(p.id, { thumb });
        } catch (e) { console.warn('thumb', p.id, e.message); }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (need.length) window.dispatchEvent(new CustomEvent('photos-arrived'));
  })().finally(() => { thumbRun = null; });
  return thumbRun;
}

// Ask Dropbox for a small version of the photo (saves phone storage).
async function thumbnail(id) {
  try {
    const t = await D.thumbnailOf(photoPath(id));
    if (t) return t;
  } catch { /* fall back to full download */ }
  const got = await D.download(photoPath(id));
  if (!got) return null;
  return thumbFrom(got.blob);
}

// Full-size photo: from this device if present, otherwise from Dropbox (then kept).
export async function fullPhoto(id) {
  const b = await S.getBlob(id);
  if (b?.full) return b.full;
  if (!(await D.connected())) return b?.thumb || null;
  try {
    const got = await D.download(photoPath(id));
    if (!got) return b?.thumb || null;
    await S.putBlob(id, { ...(b || {}), full: got.blob, thumb: b?.thumb || await thumbFrom(got.blob) });
    return got.blob;
  } catch { return b?.thumb || null; }
}

// ---- Plain CSV tables for R, Excel and friends ----
const COLS = {
  plant: ['id', 'genus', 'species', 'cultivar', 'commonName', 'family', 'status', 'source', 'supplier', 'acquired', 'originGeo', 'originSoil', 'dormancy', 'waterNeed', 'llifleUrl', 'toxicity', 'sowingId', 'notes'],
  measurement: ['id', 'plantId', 'date', 'heightMm', 'widthMm', 'offsets', 'notes'],
  event: ['id', 'plantId', 'date', 'eventType', 'notes'],
  flowering: ['id', 'plantId', 'startDate', 'endDate', 'colour', 'pollination', 'seedsSet', 'seedNotes', 'notes'],
  soilMix: ['id', 'plantId', 'date', 'components', 'notes'],
  sowing: ['id', 'genus', 'species', 'cultivar', 'sowDate', 'seedOrigin', 'seedAge', 'nSeeds', 'firstGerm', 'enclosureType', 'enclosureOpened', 'enclosureRemoved', 'heatMat', 'heatMatNotes', 'lightsNotes', 'wateringNotes', 'notes'],
  count: ['id', 'sowingId', 'date', 'surviving', 'notes'],
  sowingEvent: ['id', 'sowingId', 'date', 'eventType', 'notes'],
  photo: ['id', 'plantId', 'sowingId', 'countId', 'floweringId', 'date', 'caption', 'file'],
};
const TABLE_NAMES = { plant: 'plants', measurement: 'measurements', event: 'events', flowering: 'flowering', soilMix: 'soil_mixes', sowing: 'sowings', count: 'seedling_counts', sowingEvent: 'sowing_events', photo: 'photos' };

function csvCell(v) {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) v = v.map(c => `${c.component} ${c.percentage ?? ''}%`.trim()).join('; ');
  if (typeof v === 'boolean') v = v ? 'TRUE' : 'FALSE';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function tablesAsCsv() {
  const out = {};
  for (const [type, cols] of Object.entries(COLS)) {
    const rows = await S.all(type);
    out[TABLE_NAMES[type]] = [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\r\n');
  }
  return out;
}

export async function writeTables() {
  const t = await tablesAsCsv();
  for (const [name, csv] of Object.entries(t)) {
    await D.upload(`/tables/${name}.csv`, new Blob([csv], { type: 'text/csv' }));
  }
  return Object.keys(t).length;
}
