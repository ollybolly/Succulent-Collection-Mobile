// Collection view: a sunburst of families and genera, with a breakdown list underneath.
// Tap a family to zoom in to its genera (and their species); tap a genus or species
// to open the plant list filtered to it; tap the centre to zoom back out.
import * as S from './store.js';
import * as U from './ui.js';
import { go, top } from './nav.js';
import { showTaxon } from './plants.js';
import { mapView } from './collection-map.js';

const { esc } = U;
const NO_FAMILY = 'Family not set';
const HUES = ['#2e7d5b', '#c2185b', '#d9822b', '#3f6fb5', '#8e5bb5', '#5c8d2e', '#b5543f', '#24918f', '#9c7a2f', '#6a6a94', '#c0507a', '#4f8a6e'];

const state = { focus: null, status: 'active', mode: 'sunburst', view: null, sel: null, pick: null, order: 'size' };
try { state.order = localStorage.getItem('sbOrder') || 'size'; } catch { /* ignore */ }

// Families in APG IV order (Angiosperm Phylogeny Group, 2016), for the "Related" order.
// Covers families found in succulent collections; older family names sit with the family they're now part of.
// Families not listed go after these, A to Z.
const APG = [
  'Dioscoreaceae', 'Colchicaceae', 'Liliaceae', 'Orchidaceae', 'Hypoxidaceae', 'Iridaceae',
  'Asphodelaceae', 'Xanthorrhoeaceae', 'Aloaceae', 'Amaryllidaceae', 'Asparagaceae', 'Agavaceae', 'Dracaenaceae', 'Ruscaceae', 'Hyacinthaceae',
  'Commelinaceae', 'Bromeliaceae',
  'Crassulaceae', 'Vitaceae', 'Zygophyllaceae', 'Fabaceae', 'Moraceae', 'Urticaceae', 'Cucurbitaceae', 'Oxalidaceae',
  'Euphorbiaceae', 'Passifloraceae', 'Geraniaceae', 'Burseraceae', 'Anacardiaceae', 'Sapindaceae', 'Malvaceae', 'Bombacaceae', 'Sterculiaceae',
  'Moringaceae', 'Caricaceae', 'Capparaceae', 'Brassicaceae',
  'Plumbaginaceae', 'Polygonaceae', 'Caryophyllaceae', 'Amaranthaceae', 'Chenopodiaceae', 'Aizoaceae', 'Mesembryanthemaceae', 'Phytolaccaceae', 'Nyctaginaceae', 'Molluginaceae',
  'Didiereaceae', 'Basellaceae', 'Talinaceae', 'Montiaceae', 'Anacampserotaceae', 'Portulacaceae', 'Cactaceae',
  'Fouquieriaceae', 'Rubiaceae', 'Apocynaceae', 'Asclepiadaceae', 'Boraginaceae', 'Convolvulaceae', 'Solanaceae',
  'Gesneriaceae', 'Plantaginaceae', 'Acanthaceae', 'Pedaliaceae', 'Lamiaceae', 'Campanulaceae', 'Asteraceae', 'Araliaceae', 'Apiaceae',
].map(f => f.toLowerCase());
const apgRank = name => { const i = APG.indexOf(name.toLowerCase()); return i < 0 ? APG.length : i; };
export const ORDERS = [['size', 'Largest first'], ['az', 'A–Z'], ['related', 'Related families']];

// Lighten a hex colour by mixing with white (t = 0..1).
function tint(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const mix = c => Math.round(c + (255 - c) * t);
  const r = mix(n >> 16), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}

export function build(plants, order = 'size') {
  const fams = new Map();
  for (const p of plants) {
    const f = (p.family || '').trim() || NO_FAMILY;
    const g = (p.genus || '').trim() || 'Unknown';
    const sp = (p.species || '').trim();
    if (!fams.has(f)) fams.set(f, new Map());
    const gens = fams.get(f);
    if (!gens.has(g)) gens.set(g, new Map());
    const spp = gens.get(g);
    spp.set(sp, (spp.get(sp) || 0) + 1);
  }
  const families = [...fams].map(([name, gens]) => {
    const genera = [...gens].map(([gname, spp]) => {
      const species = [...spp].map(([s, n]) => ({ name: s, n })).sort(order === 'size' ? (a, b) => b.n - a.n || a.name.localeCompare(b.name) : (a, b) => a.name.localeCompare(b.name));
      return { name: gname, n: species.reduce((t, s) => t + s.n, 0), species };
    }).sort(order === 'size' ? (a, b) => b.n - a.n || a.name.localeCompare(b.name) : (a, b) => a.name.localeCompare(b.name));
    return { name, n: genera.reduce((t, g) => t + g.n, 0), genera };
  }).sort((a, b) => (a.name === NO_FAMILY) - (b.name === NO_FAMILY)
    || (order === 'size' ? b.n - a.n : order === 'related' ? apgRank(a.name) - apgRank(b.name) : 0)
    || a.name.localeCompare(b.name));
  // Stable colour per family: by alphabetical order, so colours don't shift as counts change.
  const alpha = [...families].map(f => f.name).sort();
  for (const f of families) f.colour = f.name === NO_FAMILY ? '#8a948e' : HUES[alpha.indexOf(f.name) % HUES.length];
  return families;
}

// Path for an annular sector between angles a0..a1 (radians, 0 = 12 o'clock) and radii r0..r1.
function sector(cx, cy, r0, r1, a0, a1) {
  const full = a1 - a0 >= Math.PI * 2 - 1e-6;
  if (full) a1 = a0 + Math.PI * 2 - 1e-4;
  const p = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r1} ${r1} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r0} ${r0} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
}

// A label inside a slice: along the arc when there is room, else across the ring, else none.
function label(cx, cy, r0, r1, a0, a1, text) {
  const mid = (a0 + a1) / 2, rm = (r0 + r1) / 2, span = (a1 - a0) * rm, depth = r1 - r0;
  const cw = 6.3;
  const x = cx + rm * Math.sin(mid), y = cy - rm * Math.cos(mid);
  const deg = mid * 180 / Math.PI;
  const fit = (room, t) => (t.length * cw <= room ? t : (room / cw >= 5 ? t.slice(0, Math.floor(room / cw) - 1) + '…' : null));
  let t = fit(span - 8, text), rot;
  if (t && span >= depth) {
    rot = deg > 90 && deg < 270 ? deg + 180 : deg;           // along the arc, kept upright
  } else {
    t = (a1 - a0) > 0.16 ? fit(depth - 8, text) : null;       // across the ring
    rot = deg < 180 ? deg - 90 : deg + 90;
  }
  if (!t) return '';
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" class="sb-label" text-anchor="middle" dominant-baseline="central">${esc(t)}</text>`;
}

export { state };
export async function collectionView(main) {
  top({ title: 'Collection', tab: 'collection' });
  const all = await S.all('plant');
  const plants = all.filter(p => state.status === 'all' || (p.status || 'active') === 'active');
  const families = build(plants, state.order);
  if (state.focus && !families.find(f => f.name === state.focus)) state.focus = null;
  const nGenera = families.reduce((t, f) => t + f.genera.length, 0);

  const root = main;
  main.innerHTML = `
    <div class="seg" id="cMode" role="tablist">${[['sunburst', 'Sunburst'], ['map', 'Map']].map(([k, l]) => `<button role="tab" aria-selected="${state.mode === k}" class="${state.mode === k ? 'on' : ''}" data-m="${k}">${l}</button>`).join('')}</div>
    <div class="chips" id="cChips">${[['active', 'Active plants'], ['all', 'All plants']].map(([k, l]) => `<button class="chip${state.status === k ? ' on' : ''}" data-s="${k}">${l}</button>`).join('')}
      ${state.mode === 'sunburst' ? `<select id="cOrder" class="order-select" aria-label="Order of the chart">${ORDERS.map(([k, l]) => `<option value="${k}"${state.order === k ? ' selected' : ''}>Order: ${l}</option>`).join('')}</select>` : ''}</div>
    <div id="cBody"></div>`;
  U.$('#cChips', main).onclick = e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    state.status = b.dataset.s; collectionView(root);
  };
  U.$('#cOrder', main)?.addEventListener('change', e => {
    state.order = e.target.value;
    try { localStorage.setItem('sbOrder', state.order); } catch { /* ignore */ }
    collectionView(root);
  });
  U.$('#cMode', main).onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === state.mode) return;
    state.mode = b.dataset.m; collectionView(root);
  };
  const body = U.$('#cBody', main);
  if (state.mode === 'map') return mapView(body, plants, families);

  body.innerHTML = `
    <div class="summary">${families.length} ${families.length === 1 ? 'family' : 'families'} · ${nGenera} ${nGenera === 1 ? 'genus' : 'genera'} · ${plants.length} plant${plants.length === 1 ? '' : 's'}</div>
    ${plants.length ? `<div class="sb-wrap"><svg id="sb" class="sb" role="img" aria-label="Collection by family and genus"></svg></div>
      <p class="small sb-hint" id="sbHint"></p>
      <div id="sbList"></div>` : `<div class="empty">${U.icon('cactus')}<h2>No plants yet</h2><p>Add plants or import your collection to see it here.</p></div>`}`;
  if (!plants.length) return;
  main = body;

  const svg = U.$('#sb', main);
  let ro = null, centre = () => '';
  const draw = () => {
    if (!svg.isConnected) { ro?.disconnect(); return; }
    const size = Math.min(svg.clientWidth || 360, 460);
    const c = size / 2, R = c - 4, r0 = R * 0.30, r1 = R * 0.64;
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.style.height = `${size}px`;
    let html = '';
    const focus = state.focus && families.find(f => f.name === state.focus);
    const pick = state.pick;
    // a tapped slice is outlined and the rest fade, so its name can be read in the centre
    const cls = (genus, species) => !pick ? 'sb-slice'
      : !pick.fam && pick.genus === genus && (pick.species === undefined ? species === undefined : pick.species === species) ? 'sb-slice sel'
      : 'sb-slice dim';
    const famCls = name => !pick ? 'sb-slice' : pick.fam === name ? 'sb-slice sel' : 'sb-slice dim';
    const fit = t => t.length > 17 ? t.slice(0, 16) + '…' : t;
    const centrePick = () => {
      const pick = state.pick;
      if (pick.fam) {
        const f = families.find(x => x.name === pick.fam), n = f ? f.n : 0, l1 = fit(pick.fam);
        const fs = l1.length > 12 ? 12 : 14, y0 = c - 18;
        return `<g class="sb-back" data-clear="1"><circle cx="${c}" cy="${c}" r="${r0 - 2}" class="sb-centre"/>
          <text x="${c}" y="${y0}" class="sb-fam" style="font-size:${fs}px" text-anchor="middle">${esc(l1)}</text>
          <text x="${c}" y="${y0 + 19}" class="sb-small" text-anchor="middle">${n} plant${n === 1 ? '' : 's'}</text></g>
          <text x="${c}" y="${y0 + 39}" class="sb-small sb-link sb-open" data-zoomfam="1" text-anchor="middle">Zoom in ›</text>`;
      }
      const g = families.flatMap(f => f.genera).find(x => x.name === pick.genus);
      const sp = pick.species !== undefined ? g?.species.find(x => x.name === pick.species) : null;
      const n = sp ? sp.n : g ? g.n : 0;
      const l1 = fit(pick.genus), l2 = pick.species !== undefined ? fit(pick.species || 'sp.') : '';
      const fs = Math.max(l1.length, l2.length) > 12 ? 12 : 14;
      const y0 = c - (l2 ? 26 : 18);
      return `<g class="sb-back" data-clear="1"><circle cx="${c}" cy="${c}" r="${r0 - 2}" class="sb-centre"/>
        <text x="${c}" y="${y0}" class="sb-fam sb-it" style="font-size:${fs}px" text-anchor="middle">${esc(l1)}</text>
        ${l2 ? `<text x="${c}" y="${y0 + 17}" class="sb-fam sb-it" style="font-size:${fs}px" text-anchor="middle">${esc(l2)}</text>` : ''}
        <text x="${c}" y="${y0 + (l2 ? 35 : 19)}" class="sb-small" text-anchor="middle">${n} plant${n === 1 ? '' : 's'}</text></g>
        <text x="${c}" y="${y0 + (l2 ? 55 : 39)}" class="sb-small sb-link sb-open" data-open="1" text-anchor="middle">Show plants ›</text>`;
    };
    if (!focus) {
      // Families inside, genera outside.
      let a = 0;
      for (const f of families) {
        const da = f.n / plants.length * Math.PI * 2;
        html += `<path d="${sector(c, c, r0, r1, a, a + da)}" fill="${f.colour}" class="${famCls(f.name)}" data-fam="${esc(f.name)}"><title>${esc(f.name)}: ${f.n}</title></path>`;
        html += label(c, c, r0, r1, a, a + da, f.name);
        let b = a;
        f.genera.forEach((g, i) => {
          const db = g.n / plants.length * Math.PI * 2;
          html += `<path d="${sector(c, c, r1, R, b, b + db)}" fill="${tint(f.colour, 0.28 + (i % 3) * 0.14)}" class="${cls(g.name)}" data-genus="${esc(g.name)}"><title>${esc(g.name)}: ${g.n}</title></path>`;
          html += label(c, c, r1, R, b, b + db, g.name);
          b += db;
        });
        a += da;
      }
      centre = () => state.pick ? centrePick() : `<circle cx="${c}" cy="${c}" r="${r0 - 2}" class="sb-centre"/><text x="${c}" y="${c - 6}" class="sb-big" text-anchor="middle">${plants.length}</text><text x="${c}" y="${c + 14}" class="sb-small" text-anchor="middle">plants</text>`;
    } else {
      // Zoomed in: genera inside, species outside.
      let a = 0;
      focus.genera.forEach((g, i) => {
        const da = g.n / focus.n * Math.PI * 2;
        const col = tint(focus.colour, (i % 3) * 0.16);
        html += `<path d="${sector(c, c, r0, r1, a, a + da)}" fill="${col}" class="${cls(g.name)}" data-genus="${esc(g.name)}"><title>${esc(g.name)}: ${g.n}</title></path>`;
        html += label(c, c, r0, r1, a, a + da, g.name);
        let b = a;
        g.species.forEach((s, j) => {
          const db = s.n / focus.n * Math.PI * 2;
          html += `<path d="${sector(c, c, r1, R, b, b + db)}" fill="${tint(focus.colour, 0.4 + (j % 2) * 0.16)}" class="${cls(g.name, s.name)}" data-genus="${esc(g.name)}" data-species="${esc(s.name)}"><title>${esc(g.name)} ${esc(s.name || 'sp.')}: ${s.n}</title></path>`;
          html += label(c, c, r1, R, b, b + db, s.name || 'sp.');
          b += db;
        });
        a += da;
      });
      centre = () => state.pick ? centrePick() : `<g class="sb-back" data-back="1"><circle cx="${c}" cy="${c}" r="${r0 - 2}" class="sb-centre"/><text x="${c}" y="${c - 10}" class="sb-fam" text-anchor="middle">${esc(focus.name.length > 14 ? focus.name.slice(0, 13) + '…' : focus.name)}</text><text x="${c}" y="${c + 8}" class="sb-small" text-anchor="middle">${focus.n} plant${focus.n === 1 ? '' : 's'}</text><text x="${c}" y="${c + 26}" class="sb-small sb-link" text-anchor="middle">‹ all families</text></g>`;
    }
    svg.innerHTML = html + `<g id="sbC">${centre()}</g>`;
    // draw the tapped slice above its neighbours (but under the labels) so its outline shows in full
    const sel = svg.querySelector('.sb-slice.sel');
    if (sel) svg.insertBefore(sel, svg.querySelector('.sb-label') || svg.querySelector('.sb-centre, .sb-back'));
    U.$('#sbHint', main).textContent = focus
      ? 'Tap a genus or species, or press and hold then slide, to read names in the centre. Tap the centre to go back.'
      : 'Tap a family to zoom in. Tap a genus, or press and hold then slide, to read names in the centre.';
  };

  const list = () => {
    const focus = state.focus && families.find(f => f.name === state.focus);
    const row = (dot, name, sub, attrs) => `<li><button class="row sb-row" ${attrs}><span class="sb-dot" style="background:${dot}"></span><div><div class="name">${name}</div><div class="sub">${esc(sub)}</div></div>${U.icon('chev', 'chev')}</button></li>`;
    U.$('#sbList', main).innerHTML = focus
      ? `<div class="section-head"><h3>${esc(focus.name)}</h3><button class="text-btn" data-back="1">All families</button></div><ul class="list">${focus.genera.map((g, i) => row(tint(focus.colour, (i % 3) * 0.16), `<em class="sp">${esc(g.name)}</em>`, `${g.n} plant${g.n === 1 ? '' : 's'} · ${g.species.length} ${g.species.length === 1 ? 'species' : 'species'}`, `data-genus="${esc(g.name)}"`)).join('')}</ul>`
      : `<div class="section-head"><h3>Families</h3></div><ul class="list">${families.map(f => row(f.colour, esc(f.name), `${f.n} plant${f.n === 1 ? '' : 's'} · ${f.genera.length} ${f.genera.length === 1 ? 'genus' : 'genera'}`, `data-fam="${esc(f.name)}"`)).join('')}</ul>`;
  };

  const zoom = fam => { state.focus = fam; state.pick = null; draw(); list(); };
  const openTaxon = (genus, species) => {
    showTaxon({ genus, species, status: state.status });
    go('plants');
  };
  // Press and hold on the chart, then slide: the slice under the finger is named in the centre.
  // Holding first leaves an ordinary swipe free to scroll the page.
  let scrub = null, justScrubbed = false;
  // Update the highlight and the centre without rebuilding the slices (a finger is on one of them).
  const mark = () => {
    const p = state.pick;
    for (const el of svg.querySelectorAll('.sb-slice')) {
      const d = el.dataset;
      const on = !p ? null : p.fam !== undefined ? d.fam === p.fam
        : d.fam === undefined && d.genus === p.genus && d.species === p.species;
      el.classList.toggle('sel', on === true);
      el.classList.toggle('dim', on === false);
    }
    const sel = svg.querySelector('.sb-slice.sel');
    if (sel) svg.insertBefore(sel, svg.querySelector('.sb-label') || svg.querySelector('#sbC'));
    svg.querySelector('#sbC').innerHTML = centre();
  };
  const pickAt = (x, y) => {
    const el = document.elementFromPoint(x, y)?.closest('#sb [data-genus], #sb [data-fam]');
    if (!el) return;
    const next = el.dataset.fam !== undefined ? { fam: el.dataset.fam } : { genus: el.dataset.genus, species: el.dataset.species };
    const cur = state.pick;
    if (cur && cur.fam === next.fam && cur.genus === next.genus && cur.species === next.species) return;
    state.pick = next; mark();
  };
  svg.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.target.closest('[data-open],[data-zoomfam],[data-clear],[data-back]')) return;
    const t = e.touches[0];
    scrub = { x: t.clientX, y: t.clientY, on: false };
    scrub.timer = setTimeout(() => { if (scrub) { scrub.on = true; pickAt(scrub.x, scrub.y); } }, 220);
  }, { passive: true });
  svg.addEventListener('touchmove', e => {
    if (!scrub) return;
    const t = e.touches[0];
    if (!scrub.on) {
      if (Math.hypot(t.clientX - scrub.x, t.clientY - scrub.y) > 8) { clearTimeout(scrub.timer); scrub = null; }
      return;
    }
    e.preventDefault();            // holding: the finger reads the chart instead of scrolling
    pickAt(t.clientX, t.clientY);
  }, { passive: false });
  const endScrub = () => {
    if (!scrub) return;
    clearTimeout(scrub.timer);
    if (scrub.on) { justScrubbed = true; setTimeout(() => { justScrubbed = false; }, 500); }   // the name stays; the lift isn't a tap
    scrub = null;
  };
  svg.addEventListener('touchend', endScrub);
  svg.addEventListener('touchcancel', endScrub);
  svg.addEventListener('contextmenu', e => e.preventDefault());
  // With a mouse, hovering names slices too.
  svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pickAt(e.clientX, e.clientY); });

  main.onclick = e => {
    if (justScrubbed) { justScrubbed = false; return; }
    if (e.target.closest('[data-zoomfam]') && state.pick?.fam) { zoom(state.pick.fam); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const inChart = !!e.target.closest('#sb');
    if (e.target.closest('[data-open]') && state.pick) return openTaxon(state.pick.genus, state.pick.species);
    if (e.target.closest('[data-clear]')) { state.pick = null; return draw(); }
    const el = e.target.closest('[data-back],[data-fam],[data-genus]');
    if (!el) { if (inChart && state.pick) { state.pick = null; draw(); } return; }
    if (el.dataset.back) return zoom(null);
    if (el.dataset.fam !== undefined) { zoom(el.dataset.fam); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (el.dataset.genus !== undefined) {
      const genus = el.dataset.genus, species = el.dataset.species;
      // in the chart: first tap names the slice, a second tap on it opens its plants. List rows open straight away.
      if (!inChart) return openTaxon(genus, species);
      const same = state.pick && !state.pick.fam && state.pick.genus === genus && state.pick.species === species;
      if (same) return openTaxon(genus, species);
      state.pick = { genus, species };
      draw();
    }
  };

  draw(); list();
  ro = new ResizeObserver(() => draw());
  ro.observe(svg);
}
