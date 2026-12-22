// Collection map: one point per place of origin, drawn as a small pie of families
// (same colours as the sunburst). Drag to move, pinch or +/− to zoom, tap a point for its plants.
import * as S from './store.js';
import * as U from './ui.js';
import * as G from './geo.js';
import { go } from './nav.js';
import { state } from './collection.js';
import { showTaxon } from './plants.js';

const { esc } = U;
const REGIONS = [
  ['mine', 'My plants'], ['world', 'World', [-170, -56, 180, 75]], ['afr', 'Africa and Arabia', [-18, -35.5, 60, 38]], ['saf', 'Southern Africa', [11, -35.5, 36, -16]],
  ['mad', 'Madagascar', [42.5, -26, 51, -11.5]], ['mex', 'Mexico and US', [-121, 14, -86, 38]], ['sam', 'South America', [-82, -56, -34, 13]],
];

let geoData = null;

export async function mapView(body, plants, families) {
  body.innerHTML = `<div class="empty"><p>Loading the map…</p></div>`;
  try { geoData = await G.load(); } catch {
    body.innerHTML = `<div class="empty"><h2>Map not available</h2><p>The map needs an internet connection the first time it opens. Try again when you're online.</p></div>`;
    return;
  }
  if (!body.isConnected) return;
  const S20 = geoData.scale;
  const famColour = new Map(families.map(f => [f.name, f.colour]));
  const famOf = p => (p.family || '').trim() || 'Family not set';

  // Group plants by matched place.
  const places = new Map(), none = [], garden = [], unmatched = [];
  for (const p of plants) {
    const m = G.match(p.originGeo);
    if (m.status === 'none') none.push(p);
    else if (m.status === 'garden') garden.push(p);
    else if (m.status === 'unmatched') unmatched.push(p);
    else {
      if (!places.has(m.label)) places.set(m.label, { key: m.label, label: m.label, lat: m.lat, lon: m.lon, plants: [], fams: new Map() });
      const pl = places.get(m.label);
      pl.plants.push(p);
      pl.fams.set(famOf(p), (pl.fams.get(famOf(p)) || 0) + 1);
    }
  }
  const list = [...places.values()].sort((a, b) => b.plants.length - a.plants.length || a.label.localeCompare(b.label));
  for (const pl of list) pl.slices = [...pl.fams].sort((a, b) => b[1] - a[1]).map(([f, n]) => ({ f, n, c: famColour.get(f) || '#8a948e' }));
  const mapped = plants.length - none.length - garden.length - unmatched.length;
  if (state.sel && !places.has(state.sel)) state.sel = null;

  const photos = await S.all('photo');
  body.innerHTML = `
    <div class="summary">${list.length} place${list.length === 1 ? '' : 's'} · ${mapped} of ${plants.length} plant${plants.length === 1 ? '' : 's'} on the map</div>
    <div class="chips" id="mRegions">${REGIONS.map(([k, l]) => `<button class="chip" data-r="${k}">${l}</button>`).join('')}</div>
    <div class="map-wrap">
      <svg id="map" class="map" role="img" aria-label="Map of where your plants come from"></svg>
      <div class="map-zoom"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button></div>
    </div>
    <p class="small sb-hint">Drag to move. Pinch, or use + and −, to zoom. Tap a point to see its plants.</p>
    <div id="mSel"></div>
    <div id="mList"></div>`;

  const svg = U.$('#map', body);
  svg.innerHTML = `<rect class="map-sea" x="${-200 * S20}" y="${-90 * S20}" width="${400 * S20}" height="${180 * S20}"/>
    <g class="map-land">${geoData.land.map(([a2, d]) => `<path d="${d}"/>`).join('')}</g>
    <g class="map-lines">${geoData.lines.map(([a2, d]) => `<path d="${d}"/>`).join('')}</g>
    <g id="mPts"></g>`;
  const ptsG = svg.querySelector('#mPts');

  // ---- view (viewBox in map units: x = lon*S, y = -lat*S)
  const size = () => ({ W: svg.clientWidth || 360, H: svg.clientHeight || 300 });
  let view = state.view;
  const clamp = v => {
    const { W, H } = size();
    v.w = Math.min(Math.max(v.w, 3 * S20), 380 * S20);
    v.h = v.w * H / W;
    const cx = Math.min(Math.max(v.x + v.w / 2, -190 * S20), 190 * S20), cy = Math.min(Math.max(v.y + v.h / 2, -80 * S20), 60 * S20);
    v.x = cx - v.w / 2; v.y = cy - v.h / 2;
    return v;
  };
  const fit = ([w, s, e, n]) => {
    const { W, H } = size();
    const pad = 0.12;
    let bw = Math.max(e - w, 6), bh = Math.max(n - s, 4);
    const cx = (w + e) / 2, cy = (s + n) / 2;
    bw *= 1 + pad * 2; bh *= 1 + pad * 2;
    const vw = Math.max(bw, bh * W / H) * S20;
    return clamp({ x: cx * S20 - vw / 2, y: -cy * S20 - (vw * H / W) / 2, w: vw });
  };
  const mine = () => {
    if (!list.length) return fit(REGIONS[1][2]);
    const lons = list.map(p => p.lon), lats = list.map(p => p.lat);
    return fit([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]);
  };

  const sector = (cx, cy, r, a0, a1) => {
    if (a1 - a0 >= Math.PI * 2 - 1e-6) return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
    const x0 = cx + r * Math.sin(a0), y0 = cy - r * Math.cos(a0), x1 = cx + r * Math.sin(a1), y1 = cy - r * Math.cos(a1);
    return `M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}Z`;
  };
  let raf = 0;
  const render = () => {
    raf = 0;
    if (!svg.isConnected) return;
    clamp(view);
    state.view = { ...view };
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    const k = view.w / size().W;           // map units per screen pixel
    let html = '';
    // biggest first so small points sit on top
    for (const pl of [...list].sort((a, b) => b.plants.length - a.plants.length)) {
      const n = pl.plants.length, r = Math.min(6 + 3 * Math.sqrt(n), 20) * k;
      const cx = pl.lon * S20, cy = -pl.lat * S20;
      const sel = state.sel === pl.key;
      html += `<g class="map-pt${sel ? ' sel' : ''}" data-pt="${esc(pl.key)}"><title>${esc(pl.label)}: ${n}</title>`;
      if (sel) html += `<circle cx="${cx}" cy="${cy}" r="${r + 5 * k}" class="map-ring"/>`;
      let a = 0;
      for (const s of pl.slices) { const da = s.n / n * Math.PI * 2; html += `<path d="${sector(cx, cy, r, a, a + da)}" fill="${s.c}"/>`; a += da; }
      html += `<circle cx="${cx}" cy="${cy}" r="${r}" class="map-edge"/>`;
      if (n > 1) html += `<text x="${cx}" y="${cy}" font-size="${11 * k}" text-anchor="middle" dominant-baseline="central" class="map-n">${n}</text>`;
      html += '</g>';
    }
    ptsG.innerHTML = html;
  };
  const redraw = () => { if (!raf) raf = requestAnimationFrame(render); };

  // ---- selection and lists
  const plantRow = (p, extra = '') => {
    const c = U.coverFor(p, photos);
    return `<li><a class="row" href="#plant/${esc(p.id)}" data-plant="1">
      <div class="thumb">${c ? `<img data-thumb="${esc(c.id)}" alt="" hidden>` : U.icon('cactus')}</div>
      <div><div class="name">${U.sciName(p)}</div><div class="sub">${extra || esc(famOf(p))}</div></div>${U.icon('chev', 'chev')}</a></li>`;
  };
  const showSel = () => {
    const pl = state.sel && places.get(state.sel);
    const el = U.$('#mSel', body);
    if (!pl) { el.innerHTML = ''; return; }
    const sorted = [...pl.plants].sort((a, b) => U.plainName(a).localeCompare(U.plainName(b)));
    el.innerHTML = `<div class="section-head"><h3>${esc(pl.label)}</h3><button class="text-btn" data-clear="1">Close</button></div>
      <div class="summary">${sorted.length} plant${sorted.length === 1 ? '' : 's'} · ${pl.slices.map(s => `<span class="sb-dot inline" style="background:${s.c}"></span>${esc(s.f)}`).join(' · ')}</div>
      <ul class="list">${sorted.map(p => plantRow(p, esc(p.originGeo))).join('')}</ul>`;
    U.hydrateThumbs(el);
  };
  const select = (key, centre) => {
    state.sel = key;
    const pl = places.get(key);
    if (pl && centre) { view.x = pl.lon * S20 - view.w / 2; view.y = -pl.lat * S20 - view.h / 2; }
    redraw(); showSel();
  };

  const row = (dot, name, sub, attrs) => `<li><button class="row sb-row" ${attrs}><span class="sb-dot" style="background:${dot}"></span><div><div class="name">${name}</div><div class="sub">${esc(sub)}</div></div>${U.icon('chev', 'chev')}</button></li>`;
  const nPl = n => `${n} plant${n === 1 ? '' : 's'}`;
  U.$('#mList', body).innerHTML = `
    ${list.length ? `<div class="section-head"><h3>Places</h3></div><ul class="list">${list.map(pl => row(pl.slices[0].c, esc(pl.label), nPl(pl.plants.length), `data-place="${esc(pl.key)}"`)).join('')}</ul>` : ''}
    ${none.length || unmatched.length || garden.length ? `<div class="section-head"><h3>Not on the map</h3></div><ul class="list">
      ${none.length ? row('#8a948e', 'Origin not set', `${nPl(none.length)}. Open a plant and tap Edit to add its origin.`, 'data-group="none"') : ''}
      ${garden.length ? row('#b9a77a', 'Garden origin or unknown', nPl(garden.length), 'data-group="garden"') : ''}
    </ul>` : ''}
    ${unmatched.length ? `<div class="section-head"><h3>Origin not recognised</h3></div>
      <p class="small">These origins didn't match a place the map knows. Adding the country often fixes it, for example "Hab. Sierra Madre" to "Sierra Madre Oriental, Mexico".</p>
      <ul class="list">${unmatched.sort((a, b) => U.plainName(a).localeCompare(U.plainName(b))).map(p => plantRow(p, `“${esc(p.originGeo)}”`)).join('')}</ul>` : ''}
    ${!plants.length ? `<div class="empty"><p>No plants yet.</p></div>` : ''}`;
  U.hydrateThumbs(U.$('#mList', body));

  body.onclick = e => {
    const t = e.target;
    if (t.closest('[data-plant]')) { sessionStorage.setItem('plantBack', 'collection'); return; }
    const r = t.closest('[data-r]');
    if (r) {
      const reg = REGIONS.find(x => x[0] === r.dataset.r);
      view = reg[2] ? fit(reg[2]) : mine(); redraw();
      return;
    }
    const z = t.closest('[data-z]');
    if (z) { zoomAt(z.dataset.z === 'in' ? 0.5 : 2, view.x + view.w / 2, view.y + view.h / 2); return; }
    if (t.closest('[data-clear]')) { state.sel = null; redraw(); showSel(); return; }
    const pr = t.closest('[data-place]');
    if (pr) {
      const pl = places.get(pr.dataset.place);
      if (view.w > 40 * S20) view = fit([pl.lon - 8, pl.lat - 6, pl.lon + 8, pl.lat + 6]);
      select(pl.key, true);
      svg.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const g = t.closest('[data-group]');
    if (g) {
      const ids = (g.dataset.group === 'none' ? none : garden).map(p => p.id);
      showTaxon({ label: g.dataset.group === 'none' ? 'plants with no origin' : 'garden origin or unknown', ids, status: state.status });
      go('plants');
    }
  };

  // ---- pan and zoom
  const zoomAt = (f, ux, uy) => {
    const nw = Math.min(Math.max(view.w * f, 3 * S20), 380 * S20);
    const r = nw / view.w;
    view.x = ux - (ux - view.x) * r; view.y = uy - (uy - view.y) * r; view.w = nw;
    redraw();
  };
  const toUnits = (cx, cy) => {
    const b = svg.getBoundingClientRect();
    return [view.x + (cx - b.left) / b.width * view.w, view.y + (cy - b.top) / b.height * view.h];
  };
  const ptrs = new Map();
  let moved = 0, pinch = null;
  svg.addEventListener('pointerdown', e => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) moved = 0;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), w: view.w };
    }
  });
  svg.addEventListener('pointermove', e => {
    const prev = ptrs.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    if (ptrs.size === 1) {
      const k = view.w / svg.getBoundingClientRect().width;
      view.x -= (cur.x - prev.x) * k; view.y -= (cur.y - prev.y) * k;
      moved += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y);
      ptrs.set(e.pointerId, cur);
      redraw();
    } else if (ptrs.size === 2 && pinch) {
      ptrs.set(e.pointerId, cur);
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const [ux, uy] = toUnits((a.x + b.x) / 2, (a.y + b.y) / 2);
      zoomAt((pinch.w * pinch.d / Math.max(d, 1)) / view.w, ux, uy);
      moved = 99;
    }
  });
  const end = e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (e.type === 'pointerup' && ptrs.size === 0 && moved < 8) {
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-pt]');
      if (hit) {
        select(hit.dataset.pt, false);
        U.$('#mSel .section-head', body)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const [ux, uy] = toUnits(e.clientX, e.clientY);
    zoomAt(Math.exp(e.deltaY * 0.0015), ux, uy);
  }, { passive: false });

  view = view ? { ...view } : mine();
  render(); showSel();
  const ro = new ResizeObserver(() => { if (!svg.isConnected) { ro.disconnect(); return; } redraw(); });
  ro.observe(svg);
}
