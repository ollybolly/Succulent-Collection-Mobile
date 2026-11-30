// Import from the desktop R Shiny app (collection.db and its www/photos folder).
// Safe to run more than once: rows already imported are skipped, so you can
// import the records first and the photos later.

import * as S from './store.js';
import { savePhoto } from './ui.js';

let SQLp = null;
function loadSql() {
  if (SQLp) return SQLp;
  SQLp = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/sql-wasm.js';
    s.onload = () => window.initSqlJs({ locateFile: f => `vendor/${f}` }).then(resolve, reject);
    s.onerror = () => reject(new Error('Could not load the database reader'));
    document.head.appendChild(s);
  });
  return SQLp;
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
export async function readDesktopDb(file) {
  const SQL = await loadSql();
  const db = new SQL.Database(new Uint8Array(await file.arrayBuffer()));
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
  await S.saveMany(out, { markDirty: true });

  // Photos: only those whose file was supplied.
  const todo = t.photos.filter(r => !existing.has(`photos:${r.id}`));
  let i = 0;
  for (const r of todo) {
    i++;
    const f = photoFiles.get(String(r.file_name));
    if (!f) { stats.photosMissing++; continue; }
    progress({ phase: 'photos', done: i, total: todo.length });
    const fields = clean({
      plantId: idOf('plants', r.plant_id), sowingId: idOf('sowings', r.sowing_id), floweringId: idOf('flowering', r.flowering_id),
      date: normDate(r.photo_date) || S.today(), caption: str(r.caption), legacyId: `photos:${r.id}`,
    });
    if (!fields.plantId && !fields.sowingId) { stats.photosMissing++; continue; }
    try { await savePhoto(f, fields); stats.photos++; }
    catch (e) { console.warn('photo import', r.file_name, e); stats.photosMissing++; }
  }
  return stats;
}
