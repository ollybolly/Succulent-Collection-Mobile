// Plant screens: collection list, plant page with its history, and the plant form.
import * as S from './store.js';
import * as U from './ui.js';
import { go, top } from './nav.js';
import { syncSoon } from './sync.js';
import * as G from './geo.js';

const { esc, icon, field, input, dateInput, numInput, textarea, select, suggest, datalist, fmtDate } = U;

export const STATUSES = ['active', 'archived', 'deceased', 'gifted'];
export const SOURCES = ['purchase', 'seed', 'cutting', 'offset', 'gift', 'other'];
export const DORMANCY = [['none', 'None'], ['summer', 'Summer dormant'], ['winter', 'Winter dormant'], ['bimodal', 'Bimodal dormant']];
const dormLabel = d => (DORMANCY.find(x => x[0] === d) || [, `${cap(d)} dormant`])[1];
export const EVENT_TYPES = ['repot', 'water', 'fertilise', 'flower', 'treatment', 'propagate', 'dormancy start', 'dormancy end', 'note', 'other'];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';

// ---------- Collection list ----------
const listState = (() => {
  try { return { status: 'active', sort: 'name', q: '', ...JSON.parse(localStorage.getItem('plantList') || '{}') }; }
  catch { return { status: 'active', sort: 'name', q: '' }; }
})();
const keepState = () => { try { localStorage.setItem('plantList', JSON.stringify(listState)); } catch { /* ignore */ } };

// Set from the Collection view: show only one genus (and optionally one species).
let taxon = null;
export function showTaxon({ genus, species, status, label, ids }) {
  taxon = ids ? { label, ids: new Set(ids) } : { genus, species };
  listState.q = ''; listState.water = ''; listState.dorm = '';
  if (status) listState.status = status;
  keepState();
  sessionStorage.removeItem('lastPlant');
}
const sameName = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

export async function listView(main) {
  sessionStorage.removeItem('plantBack');
  top({ title: 'Plants', tab: 'plants', back: taxon ? 'collection' : null });
  const plants = await S.all('plant');
  const photos = await S.all('photo');
  const lastActivity = new Map();
  for (const t of ['measurement', 'event', 'flowering', 'soilMix', 'photo']) {
    for (const r of await S.all(t)) {
      if (!r.plantId) continue;
      const d = r.date || r.startDate || '';
      if (d > (lastActivity.get(r.plantId) || '')) lastActivity.set(r.plantId, d);
    }
  }

  main.innerHTML = `
    <div class="searchbar"><label class="search">${icon('search')}<input id="q" type="search" placeholder="Search genus, species, notes…" value="${esc(listState.q)}" autocomplete="off"></label></div>
    <div class="chips" id="statusChips">${['active', 'all', ...STATUSES.slice(1)].map(s => `<button class="chip${listState.status === s ? ' on' : ''}" data-s="${s}">${cap(s)}</button>`).join('')}</div>
    <div class="filters">
      <select id="fWater" aria-label="Filter by water needs">${[['', 'Water: any'], ['1', '💧 Low'], ['2', '💧💧 Medium'], ['3', '💧💧💧 High'], ['none', 'Water: not set']].map(([v, l]) => `<option value="${v}"${(listState.water || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <select id="fDorm" aria-label="Filter by dormancy">${[['', 'Dormancy: any'], ['summer', 'Summer dormant'], ['winter', 'Winter dormant'], ['bimodal', 'Bimodal dormant'], ['none', 'Not dormant']].map(([v, l]) => `<option value="${v}"${(listState.dorm || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    ${taxon ? `<div class="filterbar"><span>Showing ${taxon.ids ? esc(taxon.label) : `<em class="sp">${esc([taxon.genus, taxon.species === undefined ? '' : (taxon.species || 'sp.')].filter(Boolean).join(' '))}</em>`}</span><button class="text-btn" id="clearTaxon">Show all plants</button></div>` : ''}
    <div class="summary" id="sum"></div>
    <div id="rows"></div>
    <nav class="az" id="azIndex" aria-label="Jump to genus by letter" hidden></nav>
    <div class="az-bubble" id="azBubble" aria-hidden="true"></div>
    <button class="fab" id="add" aria-label="Add plant">${icon('plus')}</button>`;

  const draw = () => {
    const q = listState.q.toLowerCase();
    let rows = plants.filter(p => listState.status === 'all' || (p.status || 'active') === listState.status);
    if (taxon?.ids) rows = rows.filter(p => taxon.ids.has(p.id));
    else if (taxon) rows = rows.filter(p => sameName(p.genus, taxon.genus) && (taxon.species === undefined || sameName(p.species, taxon.species)));
    if (listState.water) rows = rows.filter(p => listState.water === 'none' ? !U.WATER_WORD[p.waterNeed] : String(p.waterNeed) === listState.water);
    if (listState.dorm) rows = rows.filter(p => (p.dormancy || 'none') === listState.dorm);
    if (q) rows = rows.filter(p => [p.genus, p.species, p.cultivar, p.commonName, p.family, p.notes, p.supplier, p.originGeo].some(v => v && String(v).toLowerCase().includes(q)));
    const byName = (a, b) => U.plainName(a).localeCompare(U.plainName(b));
    if (listState.sort === 'recent') rows.sort((a, b) => (lastActivity.get(b.id) || b.updatedAt || '').localeCompare(lastActivity.get(a.id) || a.updatedAt || '') || byName(a, b));
    else rows.sort(byName);

    const genera = new Set(rows.map(p => p.genus));
    U.$('#sum', main).innerHTML = `${rows.length} plant${rows.length === 1 ? '' : 's'} · ${genera.size} ${genera.size === 1 ? 'genus' : 'genera'} ·
      <button class="text-btn" id="sortBtn" style="font-size:13px;min-height:0;padding:0">Sort: ${listState.sort === 'recent' ? 'recent activity' : 'name'}</button>`;

    if (!plants.length) {
      U.$('#rows', main).innerHTML = `<div class="empty">${icon('cactus')}<h2>No plants yet</h2><p>Tap + to add your first plant, or import your desktop collection from Settings.</p></div>`;
      return;
    }
    if (!rows.length) { U.$('#rows', main).innerHTML = `<div class="empty"><p>No plants match.</p></div>`; return; }

    let html = '<ul class="list">';
    let lastGenus = null, lastLetter = null;
    present.clear();
    for (const p of rows) {
      if (listState.sort === 'name' && p.genus !== lastGenus) {
        lastGenus = p.genus;
        const L = letterOf(p.genus);
        const first = L !== lastLetter;
        lastLetter = L;
        if (first) present.add(L);
        html += `<li class="group-head"${first ? ` data-letter="${L}"` : ''}>${esc(p.genus)}${p.family ? ` · ${esc(p.family)}` : ''}</li>`;
      }
      const c = U.coverFor(p, photos);
      const subBits = [p.commonName, p.acquired ? `acquired ${fmtDate(p.acquired)}` : null].filter(Boolean).map(esc);
      const tags = [
        p.dormancy && p.dormancy !== 'none' ? `<span class="tag ${esc(p.dormancy)}">${esc(dormLabel(p.dormancy))}</span>` : '',
        listState.status === 'all' && p.status && p.status !== 'active' ? `<span class="tag">${esc(cap(p.status))}</span>` : '',
      ].join('');
      html += `<li data-id="${esc(p.id)}"><a class="row" href="#plant/${esc(p.id)}">
        <div class="thumb">${c ? `<img data-thumb="${esc(c.id)}" alt="" hidden>` : icon('cactus')}</div>
        <div><div class="name">${U.sciName(p)}${U.drops(p.waterNeed)}${tags}</div><div class="sub">${subBits.join(' · ') || '&nbsp;'}</div></div>
        ${icon('chev', 'chev')}</a></li>`;
    }
    U.$('#rows', main).innerHTML = html + '</ul>';
    U.hydrateThumbs(main);
    drawIndex(rows.length);
  };

  // A-Z strip down the right-hand side: tap or slide a finger to jump to a genus.
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const present = new Set();
  function letterOf(g) { const c = (g || '#').trim().charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; }
  function drawIndex(n) {
    const az = U.$('#azIndex', main);
    const show = listState.sort === 'name' && n >= 15 && present.size > 1;
    az.hidden = !show;
    main.classList.toggle('has-index', show);
    if (show) az.innerHTML = LETTERS.map(l => `<span data-l="${l}"${present.has(l) ? '' : ' class="off"'}>${l}</span>`).join('');
  }
  let bubbleTimer;
  function jump(l) {
    const order = [...LETTERS, '#'];
    const target = order.slice(order.indexOf(l)).find(x => present.has(x)) || [...present].pop();
    const head = target && main.querySelector(`.group-head[data-letter="${target}"]`);
    if (!head) return;
    // Genus headings stay pinned at the top once scrolled past, so their own position
    // can't be trusted. Measure from the first plant under the heading instead.
    const anchor = head.nextElementSibling || head;
    const offset = U.$('.topbar').offsetHeight + head.offsetHeight;
    const y = Math.max(0, anchor.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo(0, y);
    requestAnimationFrame(() => window.scrollTo(0, y));
    const b = U.$('#azBubble', main);
    b.textContent = target;
    b.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => b.classList.remove('show'), 600);
  }
  const az = U.$('#azIndex', main);
  let dragging = false;
  const pick = e => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-l]'); if (el) jump(el.dataset.l); };
  az.addEventListener('pointerdown', e => { dragging = true; try { az.setPointerCapture(e.pointerId); } catch { /* ignore */ } pick(e); e.preventDefault(); });
  az.addEventListener('pointermove', e => { if (dragging) pick(e); });
  const stop = () => { dragging = false; };
  az.addEventListener('pointerup', stop);
  az.addEventListener('pointercancel', stop);

  draw();

  U.$('#q', main).addEventListener('input', e => { listState.q = e.target.value; keepState(); draw(); });
  const markFilters = () => { for (const id of ['fWater', 'fDorm']) U.$('#' + id, main).classList.toggle('on', !!U.$('#' + id, main).value); };
  markFilters();
  U.$('#fWater', main).addEventListener('change', e => { listState.water = e.target.value; keepState(); markFilters(); draw(); });
  U.$('#fDorm', main).addEventListener('change', e => { listState.dorm = e.target.value; keepState(); markFilters(); draw(); });
  U.$('#statusChips', main).addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    listState.status = b.dataset.s; keepState();
    U.$$('.chip', main).forEach(c => c.classList.toggle('on', c === b));
    draw();
  });
  main.onclick = e => {
    if (e.target.id === 'sortBtn') { listState.sort = listState.sort === 'name' ? 'recent' : 'name'; keepState(); draw(); }
  };
  U.$('#add', main).onclick = () => go('new-plant');
  const clear = U.$('#clearTaxon', main);
  if (clear) clear.onclick = () => { taxon = null; listView(main); };

  // Come back to the plant you last opened, centred on screen.
  return keepY => {
    if (keepY != null) { window.scrollTo(0, keepY); return; }
    const last = sessionStorage.getItem('lastPlant');
    const el = last && main.querySelector(`li[data-id="${CSS.escape(last)}"]`);
    if (el) el.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
  };
}

// LLIFLE page addresses contain a number that can't be worked out from the name, so link to a
// DuckDuckGo search of llifle.com that jumps straight to the top result ("\" = I'm feeling lucky).
export function llifleSearch(genus, species) {
  const name = [genus, species].map(x => (x || '').trim()).filter(Boolean).join(' ');
  return 'https://duckduckgo.com/?q=' + encodeURIComponent('\\site:llifle.com ' + name);
}

// Pull the first web address out of copied text (a share sheet may add the page title).
const firstUrl = t => (String(t || '').match(/https?:\/\/\S+/) || [''])[0].replace(/[).,]+$/, '');

// Save a copied LLIFLE address straight into the plant. Reading the clipboard needs the
// person's permission (iPhone shows a Paste bubble); if that's refused, a box to paste into opens.
// Read what was copied, in one go so iPhone asks only once. Safari's Share > Copy can store a
// page address as a link rather than as text, so look for a link first, then text.
async function readClipboard() {
  if (navigator.clipboard?.read) {
    try {
      let text = '';
      for (const item of await navigator.clipboard.read()) {
        for (const type of ['text/uri-list', 'text/plain']) {
          if (item.types.includes(type)) text += '\n' + await (await item.getType(type)).text();
        }
      }
      return text.trim();
    } catch { /* refused, or read() not usable here: fall through once */ }
  }
  try { return (await navigator.clipboard.readText()).trim(); } catch { return null; }
}
async function pasteLlifle(p, after) {
  const text = await readClipboard();
  const url = firstUrl(text);
  if (/llifle\./i.test(url)) return saveLlifle(p, url, after);
  return llifleSheet(p, url, after,
    text === null ? 'The app wasn\'t allowed to paste. Paste the address here instead.'
      : text ? 'The copied text isn\'t a LLIFLE address. Paste it here instead.'
      : 'Nothing was copied. Open the LLIFLE page, tap Share, then Copy, and come back. Or paste the address here.');
}
function llifleSheet(p, value, after, note = '') {
  U.openSheet({
    title: 'LLIFLE page',
    body: `<form class="form">${note ? `<p class="small">${esc(note)}</p>` : ''}
      ${field('Address', input('llifleUrl', value || '', 'type="url" inputmode="url" placeholder="https://www.llifle.com/…"'), 'Leave blank to remove it')}</form>`,
    onOpen: root => U.$('[name=llifleUrl]', root).focus({ preventScroll: true }),
    async onSave(form) {
      const raw = form.elements.llifleUrl.value.trim();
      const url = raw ? firstUrl(raw) : '';
      if (raw && !url) { U.toast('That doesn\'t look like a web address'); return false; }
      await saveLlifle(p, url, after);
    },
  });
}
async function saveLlifle(p, url, after) {
  const rec = await S.get(p.id);
  if (!rec) return;
  rec.llifleUrl = url || null;
  await S.save(rec); syncSoon();
  U.toast(url ? 'LLIFLE page saved' : 'LLIFLE page removed');
  after();
}

// How the origin text was placed on the Collection map, shown under it on the plant page.
function originNote(text) {
  if (!G.loaded()) return '';
  const m = G.match(text);
  if (m.status === 'ok') return G.norm(m.label) === G.norm(text) ? '' : `<div class="small">On the map as ${esc(m.label)}</div>`;
  if (m.status === 'unmatched') return '<div class="small">Not found on the map</div>';
  return '';
}

// ---------- Plant page ----------
export async function plantView(main, id) {
  const p = await S.get(id);
  if (!p) { main.innerHTML = `<div class="empty"><h2>Plant not found</h2><p>It may have been deleted on another device.</p></div>`; top({ title: 'Plant', back: 'plants', tab: 'plants' }); return; }
  sessionStorage.setItem('lastPlant', id);
  if (p.originGeo) await G.load().catch(() => null);
  top({ title: U.plainName(p), back: sessionStorage.getItem('plantBack') || 'plants', tab: 'plants', action: `<button class="text-btn strong" id="editBtn">Edit</button>` });
  U.$('#editBtn').onclick = () => go(`plant/${id}/edit`);

  const photos = (await S.children('photo', 'plantId', id)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const meas = await S.children('measurement', 'plantId', id);
  const events = await S.children('event', 'plantId', id);
  const flowers = await S.children('flowering', 'plantId', id);
  const mixes = await S.children('soilMix', 'plantId', id);
  const sowing = p.sowingId ? await S.get(p.sowingId) : null;
  const cover = U.coverFor(p, photos);
  const latest = [...meas].sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];

  const facts = [
    ['Family', p.family],
    ['Acquired', p.acquired ? `${fmtDate(p.acquired)} <span class="small">(${U.ago(p.acquired)})</span>` : null, true],
    ['Source', [cap(p.source), p.supplier].filter(Boolean).map(esc).join(' · ') || null, true],
    ['Status', p.status && p.status !== 'active' ? cap(p.status) : null],
    ['Dormancy', p.dormancy && p.dormancy !== 'none' ? dormLabel(p.dormancy) + (p.dormancy === 'bimodal' ? ' (grows in spring and autumn, rests in summer and winter)' : '') : null],
    ['Water needs', U.WATER_WORD[p.waterNeed] ? `${U.drops(p.waterNeed)} ${U.WATER_WORD[p.waterNeed]}` : null, true],
    ['Origin', p.originGeo ? esc(p.originGeo) + originNote(p.originGeo) : null, true],
    ['Native substrate', p.originSoil],
    ['Latest size', latest ? [latest.heightMm != null ? `H ${latest.heightMm} mm` : '', latest.widthMm != null ? `W ${latest.widthMm} mm` : '', latest.offsets != null ? `${latest.offsets} offsets` : ''].filter(Boolean).join(' · ') + ` <span class="small">${fmtDate(latest.date)}</span>` : null, true],
    ['Toxicity / properties', p.toxicity],
    ['Raised from', sowing ? `<a href="#sowing/${esc(sowing.id)}">${U.sciName(sowing)} sown ${fmtDate(sowing.sowDate)}</a>` : null, true],
    ['Llifle', p.llifleUrl && /^https?:\/\//.test(p.llifleUrl)
      ? `<a href="${esc(p.llifleUrl)}" target="_blank" rel="noopener">Open species page</a> · <button type="button" class="link-btn" data-q="llifle-edit">Change</button>`
      : `${p.genus ? `<a href="${esc(llifleSearch(p.genus, p.species))}" target="_blank" rel="noopener">Find on LLIFLE</a> · ` : ''}<button type="button" class="link-btn" data-q="llifle-paste">Paste address</button>
         <div class="small">Find the page, copy its address, then tap Paste address to save it.</div>`, true],
  ].filter(f => f[1]);

  const series = [
    { name: 'Height', colour: 'var(--brand)', points: meas.filter(m => m.heightMm != null && m.date).map(m => ({ x: m.date, y: m.heightMm })) },
    { name: 'Width', colour: 'var(--accent)', points: meas.filter(m => m.widthMm != null && m.date).map(m => ({ x: m.date, y: m.widthMm })) },
  ];
  const chart = U.lineChart(series, { unit: 'mm', marks: events.filter(e => e.date && e.eventType === 'repot').map(e => ({ x: e.date, label: e.eventType })) });

  main.innerHTML = `
    <div class="hero">${cover ? `<img class="hero-bg" id="heroBg" alt="" aria-hidden="true"><img id="heroImg" alt="">` : `<div class="hero-empty">${icon('camera')}<div>No photos yet</div></div>`}</div>
    ${photos.length > 1 ? `<div class="hero-strip">${photos.slice(0, 24).map((ph, i) => `<button data-ph="${i}" aria-label="Photo ${i + 1}"><img data-thumb="${esc(ph.id)}" alt="" hidden></button>`).join('')}</div>` : ''}
    <div class="title-block"><h2>${U.sciName(p)}</h2>${p.commonName ? `<div class="common">${esc(p.commonName)}</div>` : ''}</div>
    <div class="quick four">
      <button data-q="camera">${icon('camera')}Take photo</button>
      <button data-q="library">${icon('image')}Add photos</button>
      <button data-q="paste">${icon('paste')}Paste photo</button>
      <button data-q="measure">${icon('ruler')}Measure</button>
      <button data-q="event">${icon('note')}Event</button>
      <button data-q="flower">${icon('flower')}Flowering</button>
      <button data-q="mix">${icon('pot')}Soil mix</button>
    </div>
    ${facts.length ? `<div class="facts">${facts.map(([k, v, raw]) => `<div class="fact"><div class="k">${esc(k)}</div><div class="v">${raw ? v : esc(v)}</div></div>`).join('')}</div>` : ''}
    ${p.notes ? `<div class="notes">${esc(p.notes)}</div>` : ''}
    ${chart ? `<div class="section-head"><h3>Growth</h3></div>${chart}` : ''}
    <div class="section-head"><h3>History</h3><span class="small">${photos.length} photo${photos.length === 1 ? '' : 's'}</span></div>
    ${timeline(p, { photos, meas, events, flowers, mixes })}`;

  if (cover) {
    // the whole photo is shown; a blurred copy fills the space beside or above it
    const hero = U.$('#heroImg', main), bg = U.$('#heroBg', main);
    hero.addEventListener('load', () => { bg.src = hero.currentSrc || hero.src; });
    U.hydrateFull(hero, cover.id);
  }
  U.hydrateThumbs(main);

  const refresh = () => plantView(main, id);
  const viewerActs = {
    cover: async ph => { const r = await S.get(id); r.coverPhotoId = ph.id; await S.save(r); syncSoon(); refresh(); },
    changed: refresh,
  };
  if (cover) U.$('.hero', main).onclick = () => U.openViewer(photos, photos.indexOf(cover), viewerActs);

  main.onclick = async e => {
    const q = e.target.closest('[data-q]')?.dataset.q;
    if (q === 'camera' || q === 'library' || q === 'paste') {
      const files = await U.pickPhotos(q);
      if (files.length) U.photoSheet(files, { plantId: id }, refresh);
      return;
    }
    if (q === 'llifle-paste') return pasteLlifle(p, refresh);
    if (q === 'llifle-edit') return llifleSheet(p, p.llifleUrl, refresh);
    if (q === 'measure') return measureSheet(id, null, refresh);
    if (q === 'event') return eventSheet(id, null, refresh);
    if (q === 'flower') return floweringSheet(id, null, refresh);
    if (q === 'mix') return mixSheet(id, null, refresh);

    const ph = e.target.closest('[data-ph]');
    if (ph) return U.openViewer(photos, Number(ph.dataset.ph), viewerActs);
    const pid = e.target.closest('[data-photo]')?.dataset.photo;
    if (pid) return U.openViewer(photos, photos.findIndex(x => x.id === pid), viewerActs);
    const hit = e.target.closest('[data-rec]');
    if (hit) {
      const r = await S.get(hit.dataset.rec);
      if (!r) return;
      if (r.type === 'measurement') measureSheet(id, r, refresh);
      if (r.type === 'event') eventSheet(id, r, refresh);
      if (r.type === 'flowering') floweringSheet(id, r, refresh);
      if (r.type === 'soilMix') mixSheet(id, r, refresh);
    }
  };
}

function timeline(p, { photos, meas, events, flowers, mixes }) {
  const items = [];
  const flowerPhotoIds = new Set();
  for (const f of flowers) {
    const pics = photos.filter(ph => ph.floweringId === f.id);
    pics.forEach(ph => flowerPhotoIds.add(ph.id));
    const bits = [f.colour, f.endDate ? `until ${fmtDate(f.endDate)}` : null, f.seedsSet ? 'seed set' : null].filter(Boolean);
    items.push({ date: f.startDate || '', cls: 'flower', id: f.id, what: 'Flowering', det: [bits.join(' · '), f.pollination, f.seedNotes, f.notes].filter(Boolean).join('\n'), pics });
  }
  const byDate = new Map();
  for (const ph of photos) {
    if (flowerPhotoIds.has(ph.id)) continue;
    const d = ph.date || '';
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d).push(ph);
  }
  for (const [d, pics] of byDate) {
    const caps = pics.map(x => x.caption).filter(Boolean);
    items.push({ date: d, cls: 'photo', what: pics.length > 1 ? `${pics.length} photos` : 'Photo', det: caps.join('\n'), pics, noEdit: true });
  }
  for (const m of meas) {
    const bits = [m.heightMm != null ? `Height ${m.heightMm} mm` : '', m.widthMm != null ? `Width ${m.widthMm} mm` : '', m.offsets != null ? `${m.offsets} offsets` : ''].filter(Boolean);
    items.push({ date: m.date || '', cls: 'measure', id: m.id, what: bits.join(' · ') || 'Measurement', det: m.notes });
  }
  for (const ev of events) items.push({ date: ev.date || '', cls: 'event', id: ev.id, what: cap(ev.eventType || 'Event'), det: ev.notes });
  for (const mx of mixes) {
    const comp = (mx.components || []).map(c => `${c.component}${c.percentage != null ? ` ${c.percentage}%` : ''}`).join(', ');
    items.push({ date: mx.date || '', cls: 'mix', id: mx.id, what: 'Soil mix', det: [comp, mx.notes].filter(Boolean).join('\n') });
  }
  if (p.acquired) items.push({ date: p.acquired, cls: 'event', what: 'Acquired', det: [cap(p.source), p.supplier].filter(Boolean).join(' · '), noEdit: true });
  if (!items.length) return `<p class="small">Nothing recorded yet. Use the buttons above to add photos, measurements and events.</p>`;
  items.sort((a, b) => b.date.localeCompare(a.date));
  return `<ul class="timeline">${items.map(it => {
    const inner = `<div class="when">${it.date ? `${fmtDate(it.date)} · ${U.ago(it.date)}` : 'No date'}</div><div class="what">${esc(it.what)}</div>${it.det ? `<div class="det">${esc(it.det)}</div>` : ''}`;
    const pics = it.pics?.length ? `<div class="pics">${it.pics.map(ph => `<button data-photo="${esc(ph.id)}" aria-label="Open photo"><img data-thumb="${esc(ph.id)}" alt="" hidden></button>`).join('')}</div>` : '';
    return `<li class="tl ${it.cls}">${it.noEdit ? inner : `<button class="tl-hit" data-rec="${esc(it.id)}">${inner}</button>`}${pics}</li>`;
  }).join('')}</ul>`;
}

// ---------- Entry sheets ----------
const delBtn = rec => rec ? `<div class="btn-row"><button type="button" class="btn danger block" id="delRec">Delete this entry</button></div>` : '';
function wireDelete(root, rec, after) {
  const b = U.$('#delRec', root);
  if (!b) return;
  b.onclick = async () => {
    if (await U.confirmSheet('Delete entry', 'Delete this entry from every device?')) { await S.removeTree(rec.id); syncSoon(); after?.(); }
  };
}
async function saveEntry(rec, vals, after) {
  U.applyForm(rec, vals);
  await S.save(rec);
  syncSoon();
  after?.();
}

export function measureSheet(plantId, rec, after) {
  const r = rec || { type: 'measurement', plantId, date: S.today() };
  const ms = U.measureShortcut();
  U.openSheet({
    title: rec ? 'Edit measurement' : 'Measurement',
    body: `<form class="form">${ms.on ? `<a class="btn secondary measure-btn" href="${esc(ms.url)}">${icon('ruler')}Open the Measure app</a>
      <p class="small">Switch back to this app when you've measured. Anything you've typed here stays.</p>` : ''}${field('Date', dateInput('date', r.date))}
      <div class="three">${field('Height (mm)', numInput('heightMm', r.heightMm))}${field('Width (mm)', numInput('widthMm', r.widthMm))}${field('Offsets', numInput('offsets', r.offsets, '1'), 'heads or pads')}</div>
      ${field('Notes', textarea('notes', r.notes, 2))}</form>${delBtn(rec)}`,
    onOpen: root => { wireDelete(root, r, after); if (!rec && !ms.on) U.$('[name=heightMm]', root).focus({ preventScroll: true }); },
    async onSave(form) {
      const v = U.readForm(form);
      if (v.heightMm == null && v.widthMm == null && v.offsets == null) { U.toast('Enter at least one measurement'); return false; }
      await saveEntry(r, v, after);
    },
  });
}

export function eventSheet(plantId, rec, after) {
  const r = rec || { type: 'event', plantId, date: S.today(), eventType: 'repot' };
  U.openSheet({
    title: rec ? 'Edit event' : 'Event',
    body: `<form class="form">${field('Date', dateInput('date', r.date))}
      ${field('Type', select('eventType', EVENT_TYPES.map(t => [t, cap(t)]), r.eventType))}
      ${field('Notes', textarea('notes', r.notes))}</form>${delBtn(rec)}`,
    onOpen: root => wireDelete(root, r, after),
    async onSave(form) { await saveEntry(r, U.readForm(form), after); },
  });
}

export async function floweringSheet(plantId, rec, after) {
  const r = rec || { type: 'flowering', plantId, startDate: S.today() };
  const colours = await U.distinct('flowering', 'colour');
  U.openSheet({
    title: rec ? 'Edit flowering' : 'Flowering',
    body: `<form class="form">
      <div class="two">${field('Start', dateInput('startDate', r.startDate))}${field('End', dateInput('endDate', r.endDate))}</div>
      ${field('Flower colour', suggest('colour', r.colour, 'dlColour'))}${datalist('dlColour', colours)}
      ${field('Pollination', input('pollination', r.pollination, 'placeholder="e.g. hand pollinated with plant #12"'))}
      <label class="check"><input type="checkbox" name="seedsSet" ${r.seedsSet ? 'checked' : ''}> Seed set</label>
      ${field('Seed notes', textarea('seedNotes', r.seedNotes, 2))}
      ${field('Notes', textarea('notes', r.notes, 2))}
      ${rec ? `<div class="pick-row"><button type="button" class="btn secondary" data-fp="camera">${icon('camera')}Photo</button><button type="button" class="btn secondary" data-fp="library">${icon('image')}Library</button><button type="button" class="btn secondary" data-fp="paste">${icon('paste')}Paste</button></div>` : '<p class="small">Save first, then tap this entry to add flower photos.</p>'}
    </form>${delBtn(rec)}`,
    onOpen: root => {
      wireDelete(root, r, after);
      root.addEventListener('click', async e => {
        const b = e.target.closest('[data-fp]'); if (!b) return;
        const files = await U.pickPhotos(b.dataset.fp);
        if (files.length) U.photoSheet(files, { plantId, floweringId: r.id }, after);
      });
    },
    async onSave(form) { await saveEntry(r, U.readForm(form), after); },
  });
}

export async function mixSheet(plantId, rec, after) {
  const r = rec || { type: 'soilMix', plantId, date: S.today(), components: [] };
  const known = new Set(['pumice', 'scoria', 'perlite', 'coarse sand', 'river sand', 'akadama', 'zeolite', 'diatomite', 'grit', 'potting mix', 'coir', 'peat', 'decomposed granite', 'calcined clay', 'gypsum', 'dolomite']);
  for (const m of await S.all('soilMix')) for (const c of m.components || []) if (c.component) known.add(c.component);
  // Offer the previous mix for this plant as a starting point.
  const prev = rec ? null : (await S.children('soilMix', 'plantId', plantId)).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  const start = rec ? r.components : (prev?.components || []);
  const rowHtml = (c = {}) => `<div class="mix-row">${suggest('component', c.component, 'dlComp', 'placeholder="component"')}${input('percentage', c.percentage ?? '', 'type="number" inputmode="decimal" placeholder="%"')}<button type="button" class="icon-btn" data-rm aria-label="Remove">${icon('close')}</button></div>`;
  U.openSheet({
    title: rec ? 'Edit soil mix' : 'Soil mix',
    body: `<form class="form">${field('Date set', dateInput('date', r.date))}
      <fieldset><legend>Components</legend><div id="mixRows" style="display:grid;gap:8px">${(start.length ? start : [{}, {}, {}]).map(rowHtml).join('')}</div>
      <button type="button" class="btn secondary" id="addComp">${icon('plus')}Add component</button><div class="small" id="mixTotal"></div></fieldset>
      ${datalist('dlComp', [...known].sort())}
      ${field('Notes', textarea('notes', r.notes, 2))}</form>${delBtn(rec)}`,
    onOpen: root => {
      wireDelete(root, r, after);
      const total = () => {
        const t = U.$$('[name=percentage]', root).reduce((s, el) => s + (Number(el.value) || 0), 0);
        U.$('#mixTotal', root).textContent = t ? `Total ${t}%` : '';
      };
      root.addEventListener('input', total);
      root.addEventListener('click', e => {
        if (e.target.closest('#addComp')) { U.$('#mixRows', root).insertAdjacentHTML('beforeend', rowHtml()); }
        const rm = e.target.closest('[data-rm]'); if (rm) { rm.parentElement.remove(); total(); }
      });
      total();
    },
    async onSave(form, root) {
      const comps = U.$$('.mix-row', root).map(row => ({
        component: U.$('[name=component]', row).value.trim(),
        percentage: U.$('[name=percentage]', row).value === '' ? null : Number(U.$('[name=percentage]', row).value),
      })).filter(c => c.component);
      r.components = comps.map(c => (c.percentage == null ? { component: c.component } : c));
      r.date = U.$('[name=date]', root).value || S.today();
      const notes = U.$('[name=notes]', root).value.trim();
      if (notes) r.notes = notes; else delete r.notes;
      await S.save(r); syncSoon(); after?.();
    },
  });
}

// ---------- Plant form ----------
export async function plantForm(main, id, prefill = null) {
  const existing = id ? await S.get(id) : null;
  if (id && !existing) { go('plants', true); return; }
  const p = existing ? { ...existing } : { type: 'plant', status: 'active', source: 'purchase', dormancy: 'none', acquired: S.today(), ...(prefill || {}) };
  top({ title: existing ? 'Edit plant' : 'New plant', back: existing ? `plant/${id}` : 'plants', tab: 'plants', action: `<button class="text-btn strong" id="savePlant">Save</button>` });

  const plants = await S.all('plant');
  const [genera, families, suppliers, origins, soils] = await Promise.all([
    U.distinct('plant', 'genus'), U.distinct('plant', 'family'), U.distinct('plant', 'supplier'), U.distinct('plant', 'originGeo'), U.distinct('plant', 'originSoil'),
  ]);
  const sowings = (await S.all('sowing')).sort((a, b) => (b.sowDate || '').localeCompare(a.sowDate || ''));

  main.innerHTML = `<form class="form" id="pf" autocomplete="off">
    <fieldset><legend>Name</legend>
      ${field('Genus *', suggest('genus', p.genus, 'dlGenus', 'required autocapitalize="words"'))}
      ${field('Species', input('species', p.species, 'autocapitalize="none"'))}
      <div class="two">${field('Cultivar or form', input('cultivar', p.cultivar))}${field('Common name', input('commonName', p.commonName))}</div>
      ${field('Family', suggest('family', p.family, 'dlFamily'), 'Filled in from other plants of the same genus')}
    </fieldset>
    <fieldset><legend>Acquisition</legend>
      <div class="two">${field('Source', select('source', SOURCES.map(s => [s, cap(s)]), p.source))}${field('Date acquired', dateInput('acquired', p.acquired))}</div>
      ${field('Supplier', suggest('supplier', p.supplier, 'dlSupplier'))}
      ${field('Raised from seed batch', select('sowingId', [['', 'None'], ...sowings.map(s => [s.id, `${U.plainName(s)} · sown ${fmtDate(s.sowDate)}`])], p.sowingId))}
      <div class="two">${field('Status', select('status', STATUSES.map(s => [s, cap(s)]), p.status))}${field('Dormancy', select('dormancy', DORMANCY, p.dormancy))}</div>
      ${field('Water needs', select('waterNeed', U.WATER, p.waterNeed ?? ''), 'Compared with your other plants, outside any dormant period')}
    </fieldset>
    <fieldset><legend>Origin and ecology</legend>
      ${field('Geographic origin', suggest('originGeo', p.originGeo, 'dlOrigin'), 'A country, or a state, province or region and its country, such as "Oaxaca, Mexico" or "Namaqualand, South Africa". Used for the Collection map.')}
      ${field('Native substrate or geology', suggest('originSoil', p.originSoil, 'dlSoil'))}
      ${field('Llifle page', input('llifleUrl', p.llifleUrl, 'type="url" inputmode="url" placeholder="https://www.llifle.com/…"'))}
      <p class="small field-note">If this is blank, the plant's page links to a LLIFLE search instead. To save the exact page, <a id="llifleFind" href="${esc(llifleSearch(p.genus, p.species))}" target="_blank" rel="noopener">find it on LLIFLE</a> and paste its address here.</p>
      ${field('Toxicity and notable properties', input('toxicity', p.toxicity))}
    </fieldset>
    ${field('Notes', textarea('notes', p.notes, 4))}
    ${datalist('dlGenus', genera)}${datalist('dlFamily', families)}${datalist('dlSupplier', suppliers)}${datalist('dlOrigin', origins)}${datalist('dlSoil', soils)}
    <button class="btn block" type="submit">Save plant</button>
    ${existing ? `<div class="btn-row"><button type="button" class="btn secondary" id="dupBtn">Duplicate</button><button type="button" class="btn danger" id="delPlant">Delete plant</button></div>
      <p class="small">To keep the record but hide it from your active list, set the status to archived, deceased or gifted.</p>` : ''}
  </form>`;

  const form = U.$('#pf', main);
  const findLink = U.$('#llifleFind', form);
  const updFind = () => { findLink.href = llifleSearch(form.elements.genus.value, form.elements.species.value); };
  form.elements.genus.addEventListener('input', updFind);
  form.elements.species.addEventListener('input', updFind);
  const genusEl = form.elements.genus, famEl = form.elements.family;
  genusEl.addEventListener('change', () => {
    if (famEl.value.trim()) return;
    const g = genusEl.value.trim().toLowerCase();
    const match = plants.find(x => x.family && x.genus?.toLowerCase() === g);
    if (match) famEl.value = match.family;
  });

  const submit = async () => {
    if (!form.reportValidity()) return;
    const v = U.readForm(form);
    v.genus = v.genus ? v.genus[0].toUpperCase() + v.genus.slice(1) : v.genus;
    const rec = U.applyForm(existing ? await S.get(id) : { type: 'plant' }, v);
    await S.save(rec);
    // Offer to set the family on other plants of the same genus.
    if (rec.family) {
      const others = plants.filter(x => x.id !== rec.id && x.genus?.toLowerCase() === rec.genus.toLowerCase() && x.family !== rec.family);
      if (others.length && await U.confirmSheet('Update family', `Set family to ${rec.family} for ${others.length} other ${rec.genus} plant${others.length > 1 ? 's' : ''}?`, 'Update')) {
        for (const o of others) { const r = await S.get(o.id); r.family = rec.family; await S.save(r); }
      }
    }
    syncSoon();
    U.toast('Saved');
    go(`plant/${rec.id}`, true);
  };
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  U.$('#savePlant').onclick = submit;

  if (existing) {
    U.$('#delPlant', main).onclick = async () => {
      if (await U.confirmSheet('Delete plant', `Delete ${U.plainName(existing)} and all its photos and history from every device? Archiving keeps the record instead.`)) {
        await S.removeTree(id); syncSoon(); U.toast('Plant deleted'); go('plants', true);
      }
    };
    U.$('#dupBtn', main).onclick = async () => {
      const copy = { ...existing };
      for (const k of ['id', 'createdAt', 'updatedAt', 'coverPhotoId']) delete copy[k];
      copy.notes = copy.notes ? copy.notes : undefined;
      const saved = await S.save(U.applyForm({}, copy));
      syncSoon(); U.toast('Copy made'); go(`plant/${saved.id}/edit`, true);
    };
  }
}
