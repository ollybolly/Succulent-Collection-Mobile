// Import from the desktop R Shiny app (collection.db and its www/photos folder).
// Safe to run more than once: rows already imported are skipped, so you can
// import the records first and the photos later.

import * as S from './store.js';
import { savePhoto } from './ui.js';

let SQLp = null;
const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

function loadSql() {
  if (SQLp) return SQLp;
  SQLp = withTimeout(new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/sql-wasm.js';
    s.onload = () => window.initSqlJs({ locateFile: f => `vendor/${f}` }).then(resolve, reject);
    s.onerror = () => reject(new Error('Could not load the database reader (vendor/sql-wasm.js)'));
    document.head.appendChild(s);
  }), 30000, 'The database reader took too long to load. Check your connection and reload the page.');
  SQLp.catch(() => { SQLp = null; });
  return SQLp;
}

// Explain what the chosen file actually is, so problems can be sorted out.
function describeBadFile(file, bytes) {
  const size = bytes.length;
  const start = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 200));
  const printable = start.replace(/[^\x20-\x7e]/g, '·').slice(0, 40);
  let why;
  if (size === 0) why = 'The file is empty (0 bytes). On iPhone this usually means it hasn\'t downloaded from iCloud Drive or Dropbox yet. Open the Files app, tap the file so it downloads, then try again. Or run the import on your computer.';
  else if (/MSMAMARPCRYPT/.test(start)) why = 'It has been encrypted by Microsoft Intune, which protects files kept in work-managed storage such as a work OneDrive. Other apps can only see the encrypted version. Run the import on a computer, or use a copy of the file kept outside work-managed storage.';
  else if (/^version https:\/\/git-lfs/.test(start)) why = 'It is a Git LFS pointer, not the database itself.';
  else if (/^\s*</.test(start)) why = 'It is a web page, not the database. It may have been saved from a browser instead of copied.';
  else if (/^bplist|^\{/.test(start)) why = 'It looks like a settings or text file, not the database.';
  else why = `It starts with "${printable}" instead of "SQLite format 3".`;
  return `${file.name} (${size.toLocaleString()} bytes) is not a SQLite database. ${why}`;
}

// Dates may be text (2024-05-01) or a number of days since 1970.
export function normDate(v) {
  if (v === null || v === undefined || v === '') return undefined;
  if (typeof v === 'number' && Number.isFinite(v)) return new Date(v * 86400000).toISOString().slice(0, 10);
  const s = String(v).trim();
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  const au = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (au) return `${au[3]}-${au[2].padStart(2, '0')}-${au[1].padStart(2, '0')}`;
  if (/^\d+(\.\d+)?$/.test(s)) return normDate(Number(s));
  return undefined;
}
const str = v => (v === null || v === undefined || String(v).trim() === '' || String(v) === 'NA') ? undefined : String(v).trim();
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v))) ? undefined : Number(v);

function rows(db, table) {
  try {
    const res = db.exec(`SELECT * FROM ${table}`);
    if (!res.length) return [];
    const { columns, values } = res[0];
    return values.map(v => Object.fromEntries(columns.map((c, i) => [c, v[i]])));
  } catch { return []; }
}

function clean(o) { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }

// Reads the file and reports what it holds, without saving anything.
export async function readDesktopDb(file, step = () => {}) {
  step('Loading the database reader…');
  const SQL = await loadSql();
  step(`Opening ${file.name} (${(file.size / 1048576).toFixed(1)} MB)…`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const head = new TextDecoder().decode(bytes.slice(0, 15));
  if (head !== 'SQLite format 3') throw new Error(describeBadFile(file, bytes));
  const db = new SQL.Database(bytes);
  const t = {};
  for (const name of ['plants', 'measurements', 'events', 'flowering', 'photos', 'soil_mixes', 'soil_mix_components', 'sowings', 'seedling_counts', 'sowing_events']) t[name] = rows(db, name);
  db.close();
  return t;
}

// photoFiles: Map of file name -> File (from the www/photos folder).
export async function importDesktop(t, photoFiles, progress = () => {}) {
  const existing = new Map();
  for (const r of (await S.loadAll()).values()) if (r.legacyId && !r.deleted) existing.set(r.legacyId, r.id);
  const idOf = (table, n) => (n === null || n === undefined) ? undefined : existing.get(`${table}:${n}`);
  const out = [];
  const add = (table, legacy, rec) => {
    const key = `${table}:${legacy}`;
    if (existing.has(key)) return null;
    rec.id = S.uid();
    rec.legacyId = key;
    rec.createdAt = rec.updatedAt = S.nowIso();
    existing.set(key, rec.id);
    out.push(clean(rec));
    return rec;
  };
  const stats = { plants: 0, sowings: 0, entries: 0, photos: 0, photosMissing: 0 };

  // Sowings first so plants can point to them.
  for (const r of t.sowings) {
    if (add('sowings', r.id, {
      type: 'sowing', genus: str(r.genus) || 'Unknown', species: str(r.species), cultivar: str(r.cultivar), sowDate: normDate(r.sow_date),
      seedOrigin: str(r.seed_origin), seedAge: str(r.seed_age), nSeeds: num(r.n_seeds), firstGerm: normDate(r.date_first_germ),
      enclosureType: str(r.enclosure_type), enclosureOpened: normDate(r.enclosure_opened), enclosureRemoved: normDate(r.enclosure_removed),
      heatMat: Number(r.heat_mat) ? true : undefined, heatMatNotes: str(r.heat_mat_notes), lightsNotes: str(r.lights_notes),
      wateringNotes: str(r.watering_notes), notes: str(r.notes), status: 'active',
    })) stats.sowings++;
  }
  for (const r of t.plants) {
    if (add('plants', r.id, {
      type: 'plant', genus: str(r.genus) || 'Unknown', species: str(r.species), cultivar: str(r.cultivar), commonName: str(r.common_name),
      family: str(r.family), source: str(r.source), supplier: str(r.supplier), acquired: normDate(r.acquired), status: str(r.status) || 'active',
      originGeo: str(r.origin_geo), originSoil: str(r.origin_soil), dormancy: str(r.dormancy) || 'none', llifleUrl: str(r.llifle_url),
      toxicity: str(r.toxicity), notes: str(r.notes), sowingId: idOf('sowings', r.sowing_id),
    })) stats.plants++;
  }
  const pid = r => idOf('plants', r.plant_id);
  for (const r of t.measurements) if (pid(r) && add('measurements', r.id, { type: 'measurement', plantId: pid(r), date: normDate(r.meas_date), heightMm: num(r.height_mm), widthMm: num(r.width_mm), offsets: num(r.offsets), notes: str(r.notes) })) stats.entries++;
  for (const r of t.events) if (pid(r) && add('events', r.id, { type: 'event', plantId: pid(r), date: normDate(r.event_date), eventType: str(r.event_type), notes: str(r.notes) })) stats.entries++;
  for (const r of t.flowering) if (pid(r) && add('flowering', r.id, { type: 'flowering', plantId: pid(r), startDate: normDate(r.start_date), endDate: normDate(r.end_date), colour: str(r.flower_colour), pollination: str(r.pollination_notes), seedsSet: Number(r.seeds_set) ? true : undefined, seedNotes: str(r.seed_notes), notes: str(r.notes) })) stats.entries++;
  for (const r of t.soil_mixes) {
    if (!pid(r)) continue;
    const comps = t.soil_mix_components.filter(c => c.mix_id === r.id).map(c => clean({ component: str(c.component), percentage: num(c.percentage) })).filter(c => c.component);
    if (add('soil_mixes', r.id, { type: 'soilMix', plantId: pid(r), date: normDate(r.date_set), components: comps, notes: str(r.notes) })) stats.entries++;
  }
  const sid = r => idOf('sowings', r.sowing_id);
  for (const r of t.seedling_counts) if (sid(r) && add('seedling_counts', r.id, { type: 'count', sowingId: sid(r), date: normDate(r.count_date), surviving: num(r.n_surviving), notes: str(r.notes) })) stats.entries++;
  for (const r of t.sowing_events) if (sid(r) && add('sowing_events', r.id, { type: 'sowingEvent', sowingId: sid(r), date: normDate(r.event_date), eventType: str(r.event_type), notes: str(r.notes) })) stats.entries++;

  progress({ phase: 'records', done: out.length, total: out.length });
  await withTimeout(S.saveMany(out, { markDirty: true }), 60000, 'Saving records on this device took too long.');

  // Photos: only those whose file was supplied.
  const todo = t.photos.filter(r => !existing.has(`photos:${r.id}`));
  stats.failed = [];
  let i = 0;
  for (const r of todo) {
    i++;
    const name = String(r.file_name || '').split(/[\\/]/).pop();
    const f = photoFiles.get(name);
    if (!f) { stats.photosMissing++; continue; }
    progress({ phase: 'photos', done: i, total: todo.length, name });
    // The desktop app files seed batch photos under plant 1 as a placeholder.
    const sowingId = idOf('sowings', r.sowing_id);
    const fields = clean({
      plantId: sowingId ? undefined : idOf('plants', r.plant_id), sowingId, floweringId: idOf('flowering', r.flowering_id),
      date: normDate(r.photo_date) || S.today(), caption: str(r.caption), legacyId: `photos:${r.id}`,
    });
    if (!fields.plantId && !fields.sowingId) { stats.photosMissing++; continue; }
    try {
      const head = new TextDecoder().decode(new Uint8Array(await f.slice(0, 64).arrayBuffer()));
      if (/MSMAMARPCRYPT/.test(head)) throw new Error('encrypted by Microsoft Intune');
      await withTimeout(savePhoto(f, fields), 45000, 'took too long');
      stats.photos++;
    } catch (e) {
      console.warn('photo import', name, e);
      stats.failed.push(`${name} (${e.message || 'could not be read'})`);
    }
    // Let the page update between photos.
    await new Promise(res => setTimeout(res, 0));
  }
  return stats;
}
