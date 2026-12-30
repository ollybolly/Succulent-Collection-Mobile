// Small shared helpers for building screens.

import * as S from './store.js';
import { prepare, urlFor } from './images.js';
import { fullPhoto, syncSoon } from './sync.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);

// 2026-03-07 -> 07/03/2026
export function fmtDate(d) {
  if (!d) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : esc(d);
}
export function daysBetween(a, b) {
  const t = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 86400000);
}
export function ago(d) {
  if (!d) return '';
  const n = daysBetween(d, S.today());
  if (n === 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 0) return `in ${-n} days`;
  if (n < 60) return `${n} days ago`;
  if (n < 730) return `${Math.round(n / 30.4)} months ago`;
  return `${(n / 365.25).toFixed(1)} years ago`;
}

// Genus and species in italics, cultivar in quotes.
export function sciName(r) {
  const gs = [r.genus, r.species].filter(Boolean).join(' ');
  const cv = r.cultivar ? ` <span class="cv">'${esc(r.cultivar)}'</span>` : '';
  return `<em class="sp">${esc(gs || 'Unnamed')}</em>${cv}`;
}
export const plainName = r => [r.genus, r.species].filter(Boolean).join(' ') + (r.cultivar ? ` '${r.cultivar}'` : '');

// ---- Icons ----
const P = {
  plus: 'M12 5v14M5 12h14',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  image: 'M3 5h18v14H3zM8.5 11a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM21 16l-5-5-8 8',
  paste: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
  ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  drop: 'M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11z',
  note: 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5',
  flower: 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 10c0-3 1-6 0-7-1 1 0 4 0 7zm2 2c3 0 6-1 7 0-1 1-4 0-7 0zm-2 2c0 3-1 6 0 7 1-1 0-4 0-7zm-2-2c-3 0-6 1-7 0 1-1 4 0 7 0z',
  pot: 'M5 9h14l-2 11H7zM4 6h16v3H4zM12 6V3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  chev: 'M9 6l6 6-6 6',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM21 21l-5-5',
  cactus: 'M12 21V5a2 2 0 0 1 4 0v16M12 13H9a2 2 0 0 1-2-2V8M16 11h1a2 2 0 0 0 2-2V7M6 21h12',
  sprout: 'M12 20v-7m0 0c-3 0-5-2-5-6 3 0 5 2 5 6zm0 0c3 0 5-2 5-6-3 0-5 2-5 6z',
  count: 'M5 5h14v14H5zM9 9v6M12 9v6M15 9v6',
  alert: 'M12 3l9 16H3zM12 10v4M12 17v.5',
  tick: 'M5 12l5 5 9-10',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  star: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.5-.8z',
  graduate: 'M12 4L2 9l10 5 10-5zM6 11v5c3 2 9 2 12 0v-5',
  dropbox: 'M7 3l5 3-5 3-5-3zM17 3l5 3-5 3-5-3zM2 12l5-3 5 3-5 3zM12 12l5-3 5 3-5 3zM7 16l5 3 5-3',
};
export const icon = (name, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${P[name]}"/></svg>`;

// ---- Toast ----
export function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), ms);
}

// ---- Form building ----
export function field(label, control, hint = '') {
  return `<label class="field"><span>${esc(label)}</span>${control}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</label>`;
}
export function input(name, value = '', attrs = '') {
  return `<input name="${name}" value="${esc(value)}" ${attrs}>`;
}
export function dateInput(name, value = '') { return input(name, value, 'type="date"'); }
export function numInput(name, value = '', step = 'any') {
  return input(name, value ?? '', `type="number" inputmode="decimal" step="${step}" data-num`);
}
export function textarea(name, value = '', rows = 3) {
  return `<textarea name="${name}" rows="${rows}">${esc(value)}</textarea>`;
}
export function select(name, options, value = '') {
  return `<select name="${name}">${options.map(o => {
    const [v, l] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}>${esc(l)}</option>`;
  }).join('')}</select>`;
}
// Water needs: 1 (least) to 3 (most), shown as drops.
export const WATER = [['', 'Not set'], ['1', '💧 Low'], ['2', '💧💧 Medium'], ['3', '💧💧💧 High']];
export const WATER_WORD = { 1: 'Low', 2: 'Medium', 3: 'High' };
export function drops(n) {
  n = Number(n);
  if (!(n >= 1 && n <= 3)) return '';
  return `<span class="drops" title="Water needs: ${WATER_WORD[n].toLowerCase()}" aria-label="Water needs: ${WATER_WORD[n].toLowerCase()}">${icon('drop').repeat(n)}</span>`;
}

// Text box with suggestions from earlier entries. The app shows its own list under the box:
// the iPhone's built-in suggestion list (the "list" attribute) can make the page jump while typing.
export function suggest(name, value, listId, attrs = '') {
  return input(name, value, `data-list="${listId}" autocomplete="off" autocorrect="off" ${attrs}`);
}

let suggBox = null, suggFor = null;
function hideSugg() { suggBox?.remove(); suggBox = null; suggFor = null; }
function showSugg(el) {
  const dl = document.getElementById(el.dataset.list);
  const q = el.value.trim().toLowerCase();
  if (!dl || !q) return hideSugg();
  const vals = [...dl.options].map(o => o.value).filter(Boolean);
  const starts = vals.filter(v => v.toLowerCase().startsWith(q) && v.toLowerCase() !== q);
  const contains = vals.filter(v => !v.toLowerCase().startsWith(q) && v.toLowerCase().includes(q));
  const hits = [...starts, ...contains].slice(0, 6);
  if (!hits.length) return hideSugg();
  if (suggFor !== el) { hideSugg(); suggBox = document.createElement('div'); suggBox.className = 'sugg'; suggBox.setAttribute('role', 'listbox'); el.after(suggBox); suggFor = el; }
  suggBox.innerHTML = hits.map(v => `<button type="button" role="option" data-v="${esc(v)}">${esc(v)}</button>`).join('');
}
export function initSuggest() {
  document.addEventListener('input', e => { if (e.target.matches?.('input[data-list]')) showSugg(e.target); });
  document.addEventListener('focusout', e => { if (e.target === suggFor) setTimeout(() => { if (document.activeElement !== suggFor) hideSugg(); }, 150); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && suggBox) hideSugg(); });
  // pointerdown keeps the keyboard up; the choice is applied on click
  document.addEventListener('pointerdown', e => { if (e.target.closest?.('.sugg')) e.preventDefault(); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.sugg button');
    if (!b || !suggFor) return;
    const el = suggFor;
    el.value = b.dataset.v;
    hideSugg();
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // Hide the tab bar while typing on a phone, so it doesn't sit above the keyboard.
  document.addEventListener('focusin', e => { if (e.target.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea')) document.body.classList.add('typing'); });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (!document.activeElement?.matches?.('input, textarea')) document.body.classList.remove('typing');
  }, 100));
}
export function datalist(id, values) {
  return `<datalist id="${id}">${values.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
}
export async function distinct(type, key, extra = []) {
  const set = new Set(extra);
  for (const r of await S.all(type)) if (r[key]) set.add(r[key]);
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') { out[el.name] = el.checked; continue; }
    let v = el.value.trim();
    if (el.hasAttribute('data-num')) v = v === '' ? null : Number(v);
    else if (v === '') v = null;
    out[el.name] = v;
  }
  return out;
}

// Copy form values onto a record, dropping empty values.
export function applyForm(rec, vals) {
  for (const [k, v] of Object.entries(vals)) {
    if (v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v))) delete rec[k];
    else rec[k] = v;
  }
  return rec;
}

// ---- Bottom sheet ----
let sheetState = null;
export function openSheet({ title, body, saveLabel = 'Save', onSave, onOpen, noSave = false }) {
  const wrap = $('#sheetWrap');
  $('#sheetTitle').textContent = title;
  const save = $('#sheetSave');
  save.textContent = saveLabel;
  save.hidden = noSave;
  save.disabled = false;
  // Fresh element each time so listeners from an earlier sheet don't linger.
  const old = $('#sheetBody');
  const fresh = old.cloneNode(false);
  old.replaceWith(fresh);
  fresh.innerHTML = body;
  wrap.hidden = false;
  document.body.style.overflow = 'hidden';
  sheetState = { onSave };
  const form = $('#sheetBody form');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); save.click(); });
  if (onOpen) onOpen($('#sheetBody'));
  return $('#sheetBody');
}
export function closeSheet() {
  $('#sheetWrap').hidden = true;
  $('#sheetBody').innerHTML = '';
  document.body.style.overflow = '';
  sheetState = null;
}
export function sheetOpen() { return !$('#sheetWrap').hidden; }

export function initSheet() {
  $('#sheetWrap').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  $('#sheetSave').addEventListener('click', async () => {
    if (!sheetState?.onSave) return;
    const btn = $('#sheetSave');
    btn.disabled = true;
    try {
      const form = $('#sheetBody form');
      if (form && !form.reportValidity()) return;
      const r = await sheetState.onSave(form, $('#sheetBody'));
      if (r !== false) closeSheet();
    } catch (e) {
      console.error(e);
      toast(e.message || 'Something went wrong');
    } finally { btn.disabled = false; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen()) closeSheet(); });
}

export function confirmSheet(title, message, action = 'Delete') {
  return new Promise(resolve => {
    let answered = false;
    openSheet({
      title, noSave: true,
      body: `<p>${esc(message)}</p><div class="btn-row"><button type="button" class="btn danger" id="cfYes">${esc(action)}</button><button type="button" class="btn secondary" id="cfNo">Keep</button></div>`,
      onOpen(root) {
        $('#cfYes', root).onclick = () => { answered = true; closeSheet(); resolve(true); };
        $('#cfNo', root).onclick = () => { answered = true; closeSheet(); resolve(false); };
      },
    });
    const obs = new MutationObserver(() => {
      if ($('#sheetWrap').hidden) { obs.disconnect(); if (!answered) resolve(false); }
    });
    obs.observe($('#sheetWrap'), { attributes: true, attributeFilter: ['hidden'] });
  });
}

// ---- Photos ----
// Must be called straight from a tap so iOS allows the picker to open.
// Use a photo copied elsewhere (in Photos: Share, then Copy Photo).
// First try reading the clipboard directly (iPhone shows a small Paste bubble). Safari doesn't
// always hand over a photo copied from the Photos app that way, so if nothing comes back, a box
// opens where a long-press and Paste (the iPhone's own paste menu) passes the photo in reliably.
export async function pastePhotos() {
  let types = [];
  if (navigator.clipboard?.read) {
    try {
      const out = [];
      for (const item of await navigator.clipboard.read()) {
        types.push(...item.types);
        const type = item.types.find(t => t.startsWith('image/'));
        if (type) {
          const blob = await item.getType(type);
          out.push(new File([blob], `pasted.${type.split('/')[1] || 'png'}`, { type }));
        }
      }
      if (out.length) return out;
    } catch { /* refused or not supported: use the paste box */ }
  }
  return pasteBox(types);
}

function pasteBox(types) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'paste-wrap';
    wrap.innerHTML = `<div class="paste-card" role="dialog" aria-label="Paste a photo">
      <h3>Paste a photo</h3>
      <p>Touch and hold in the box, then tap <strong>Paste</strong>.</p>
      <div class="paste-box" contenteditable="true" inputmode="none" aria-label="Paste the photo here"></div>
      <p class="small">No photo copied yet? In Photos, open it, tap Share, then Copy Photo, and come back.${types.length ? ` <span class="paste-types">(Found: ${esc([...new Set(types)].join(', '))})</span>` : ''}</p>
      <div class="btn-row"><button type="button" class="btn secondary" data-cancel>Cancel</button></div>
    </div>`;
    document.body.append(wrap);
    const box = wrap.querySelector('.paste-box');
    const done = files => { wrap.remove(); resolve(files); };
    box.addEventListener('paste', e => {
      e.preventDefault();
      const dt = e.clipboardData;
      let files = [...(dt?.files || [])].filter(f => f.type.startsWith('image/'));
      if (!files.length && dt?.items) files = [...dt.items].filter(i => i.kind === 'file' && i.type.startsWith('image/')).map(i => i.getAsFile()).filter(Boolean);
      if (files.length) return done(files.map((f, i) => f.name ? f : new File([f], `pasted-${i}.png`, { type: f.type })));
      toast('That wasn\'t a photo. Copy the photo again in Photos.');
    });
    // anything typed or dropped in by accident is cleared
    box.addEventListener('input', () => { box.textContent = ''; });
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-cancel]')) done([]); });
  });
}

// mode: true or 'camera' = take a photo; false or 'library' = choose; 'paste' = a copied photo
export function pickPhotos(camera) {
  if (camera === 'paste') return pastePhotos();
  if (camera === 'camera') camera = true;
  if (camera === 'library') camera = false;
  const el = $(camera ? '#pickCamera' : '#pickLibrary');
  el.value = '';
  return new Promise(resolve => {
    el.onchange = () => resolve([...el.files]);
    el.click();
  });
}

// Shows chosen photos with a date and caption, then saves them against `link`.
export function photoSheet(files, link, after) {
  const urls = files.map(f => URL.createObjectURL(f));
  openSheet({
    title: files.length > 1 ? `${files.length} photos` : 'Photo',
    body: `<form class="form">
      <div class="preview">${urls.map(u => `<img src="${u}" alt="">`).join('')}</div>
      ${field('Date', dateInput('date', S.today()))}
      ${field('Caption', input('caption', '', 'placeholder="optional"'))}
    </form>`,
    async onSave(form) {
      const v = readForm(form);
      $('#sheetSave').textContent = 'Saving…';
      for (const f of files) await savePhoto(f, { ...link, date: v.date || S.today(), caption: v.caption || undefined });
      urls.forEach(u => URL.revokeObjectURL(u));
      toast(files.length > 1 ? `${files.length} photos saved` : 'Photo saved');
      syncSoon();
      if (after) after();
    },
  });
}

export async function savePhoto(file, fields) {
  const id = S.uid();
  const { full, thumb } = await prepare(file);
  await S.putBlob(id, { full, thumb });
  const rec = { id, type: 'photo', file: `photos/${id}.jpg`, ...fields };
  for (const k of Object.keys(rec)) if (rec[k] === undefined || rec[k] === null) delete rec[k];
  await S.save(rec);
  return rec;
}

// Fill <img data-thumb="photoId"> elements from local storage.
export async function hydrateThumbs(root = document) {
  for (const img of $$('img[data-thumb]', root)) {
    const id = img.dataset.thumb;
    const b = await S.getBlob(id);
    if (b?.thumb || b?.full) { img.src = urlFor('t:' + id, b.thumb || b.full); img.hidden = false; }
  }
}
export async function hydrateFull(img, id) {
  const b = await S.getBlob(id);
  if (b?.thumb && !img.src) img.src = urlFor('t:' + id, b.thumb);
  const full = await fullPhoto(id);
  if (full && img.isConnected) img.src = urlFor('f:' + id, full);
}

// Most recent photo for a plant (or its chosen cover).
export function coverFor(plant, photos) {
  const mine = photos.filter(p => p.plantId === plant.id);
  if (!mine.length) return null;
  const chosen = plant.coverPhotoId && mine.find(p => p.id === plant.coverPhotoId);
  if (chosen) return chosen;
  return mine.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
}

// ---- Full-screen viewer ----
export function openViewer(photos, start = 0, actions = {}) {
  const v = $('#viewer');
  v.innerHTML = `<div class="viewer-top"><button class="icon-btn" data-x aria-label="Close">${icon('close')}</button><span class="count" id="vCount"></span></div>
    <div class="viewer-track" id="vTrack">${photos.map(p => `<div class="viewer-slide"><img data-id="${esc(p.id)}" alt=""></div>`).join('')}</div>
    <div class="viewer-bottom"><div class="cap" id="vCap"></div>
      ${actions.cover ? `<button class="vbtn" data-act="cover">Set as main photo</button>` : ''}
      ${actions.open ? `<button class="vbtn" data-act="open">Open plant</button>` : ''}
      <button class="vbtn" data-act="edit">Edit</button>
      <button class="vbtn" data-act="del">Delete</button></div>`;
  v.hidden = false;
  document.body.style.overflow = 'hidden';
  const track = $('#vTrack', v);
  // Size each photo in pixels to the space between the top and bottom bars. Percentage heights
  // here aren't reliable in Safari, which could leave the photo at full size, zoomed in.
  const fit = () => {
    if (v.hidden) return;
    const space = window.innerHeight - $('.viewer-top', v).offsetHeight - $('.viewer-bottom', v).offsetHeight;
    v.style.setProperty('--slide-h', Math.max(120, space) + 'px');
  };
  fit();
  requestAnimationFrame(fit);
  window.addEventListener('resize', fit);
  let idx = start;
  const loaded = new Set();
  const show = i => {
    if (v.hidden || !track.isConnected) return;
    idx = Math.max(0, Math.min(photos.length - 1, i));
    const p = photos[idx];
    $('#vCount', v).textContent = `${idx + 1} of ${photos.length}`;
    $('#vCap', v).innerHTML = `${fmtDate(p.date)}${p.caption ? ' · ' + esc(p.caption) : ''}${actions.label ? ' · ' + actions.label(p) : ''}`;
    for (const j of [idx, idx + 1, idx - 1]) {
      if (j < 0 || j >= photos.length || loaded.has(j)) continue;
      loaded.add(j);
      hydrateFull($$('img', track)[j], photos[j].id);
    }
  };
  const close = () => { v.hidden = true; v.innerHTML = ''; document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); window.removeEventListener('resize', fit); };
  const onKey = e => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') track.children[Math.min(photos.length - 1, idx + 1)]?.scrollIntoView({ inline: 'center' });
    if (e.key === 'ArrowLeft') track.children[Math.max(0, idx - 1)]?.scrollIntoView({ inline: 'center' });
  };
  window.addEventListener('keydown', onKey);
  track.addEventListener('scroll', () => {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (i !== idx) show(i);
  }, { passive: true });
  v.onclick = async e => {
    if (e.target.closest('[data-x]')) return close();
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    const p = photos[idx];
    if (act === 'cover') { await actions.cover(p); toast('Main photo set'); }
    if (act === 'open') { close(); actions.open(p); }
    if (act === 'edit') {
      close();
      openSheet({
        title: 'Edit photo',
        body: `<form class="form">${field('Date', dateInput('date', p.date))}${field('Caption', input('caption', p.caption || ''))}</form>`,
        async onSave(form) { const r = await S.get(p.id); applyForm(r, readForm(form)); await S.save(r); syncSoon(); actions.changed?.(); },
      });
    }
    if (act === 'del') {
      close();
      if (await confirmSheet('Delete photo', 'Delete this photo from every device?')) { await S.remove(p.id); syncSoon(); actions.changed?.(); }
    }
  };
  requestAnimationFrame(() => { track.children[start]?.scrollIntoView({ inline: 'center', block: 'nearest' }); show(start); });
}

// ---- Simple line chart (SVG) ----
// series: [{ name, colour, points: [{ x: 'YYYY-MM-DD', y }] }], marks: [{ x, label }]
export function lineChart(series, { unit = '', marks = [] } = {}) {
  const pts = series.flatMap(s => s.points);
  if (pts.length < 2) return '';
  const t = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  const xs = pts.map(p => t(p.x)), ys = pts.map(p => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x1 === x0) { x0 -= 86400000; x1 += 86400000; }
  const yMax = Math.max(...ys) * 1.1 || 1;
  const W = 320, H = 180, L = 34, R = 8, T = 10, B = 22;
  const X = d => L + (t(d) - x0) / (x1 - x0) * (W - L - R);
  const Y = y => T + (1 - y / yMax) * (H - T - B);
  const ticks = [0, yMax / 2, yMax].map(v => Math.round(v));
  const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="var(--muted)" stroke="none">${v}</text>`).join('');
  const lines = series.filter(s => s.points.length).map(s => {
    const sp = [...s.points].sort((a, b) => a.x.localeCompare(b.x));
    const d = sp.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    return `<path d="${d}" stroke="${s.colour}" stroke-width="2.2" fill="none"/>${sp.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${s.colour}" stroke="var(--surface)" stroke-width="1.5"/>`).join('')}`;
  }).join('');
  const mk = marks.filter(m => t(m.x) >= x0 && t(m.x) <= x1).map(m => `<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="2 3" stroke-width="1"><title>${esc(m.label)}</title></line>`).join('');
  const fx = d => fmtDate(d);
  const xl = `<text x="${L}" y="${H - 4}" font-size="10" fill="var(--muted)" stroke="none">${fx(new Date(x0).toISOString().slice(0, 10))}</text><text x="${W - R}" y="${H - 4}" font-size="10" text-anchor="end" fill="var(--muted)" stroke="none">${fx(new Date(x1).toISOString().slice(0, 10))}</text>`;
  return `<div class="chart"><div class="legend">${series.filter(s => s.points.length).map(s => `<span><i style="background:${s.colour}"></i>${esc(s.name)}${unit ? ` (${esc(unit)})` : ''}</span>`).join('')}${marks.length ? '<span>dashed lines: events</span>' : ''}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart">${grid}${mk}${lines}${xl}</svg></div>`;
}

// ---------- Measure app shortcut (iPhone and iPad) ----------
// Web apps can't open Apple's Measure app directly, but they can run a Shortcut that opens it.
export const isAppleTouch = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function measureShortcut() {
  let on = false, name = 'Open Measure';
  try { on = localStorage.getItem('measureOn') === '1'; name = localStorage.getItem('measureName') || name; } catch {}
  return { on: on && isAppleTouch(), name, url: 'shortcuts://run-shortcut?name=' + encodeURIComponent(name) };
}
export function setMeasureShortcut({ on, name }) {
  try {
    if (on !== undefined) localStorage.setItem('measureOn', on ? '1' : '0');
    if (name !== undefined) localStorage.setItem('measureName', name.trim() || 'Open Measure');
  } catch {}
}
