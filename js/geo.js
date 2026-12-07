// Turns a free-text "Geographic origin" into a point on the map.
// Uses data/geo.json (Natural Earth, public domain, plus hand-added succulent regions):
// countries, states and provinces, deserts and other named regions, and towns.
// Towns only count when the country is named too, so "Worcester" alone won't land in England.

let data = null, index = null, loading = null;

export function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Countries most likely in a succulent collection, used to break ties ("Santa Cruz", "Durango").
const PRIORITY = 'MX ZA NA MG US BR AR BO PE CL EC PY YE SO ET KE TZ BW ZW MZ AO LS ES MA OM SA AU IN CN'.split(' ');
const KIND_RANK = { k: 0, r: 1, m: 1, g: 2, t: 3 };
const GARDEN = /\b(cultivat\w*|cultivar|hybrid|garden|nursery|horticultur\w*|unknown|not known|uncertain)\b/;

export async function load() {
  if (data) return data;
  loading ||= fetch('data/geo.json').then(r => { if (!r.ok) throw new Error('map data ' + r.status); return r.json(); }).then(d => {
    data = d;
    index = new Map();
    data.countries = new Map();
    data.places = d.places.map(p => {
      const [name, aliases, a2, lat, lon, ...rest] = p;
      const kind = rest.pop();
      const e = { name, a2, lat, lon, bb: rest.length === 4 ? rest : null, kind };
      if (kind === 'c' && !data.countries.has(a2)) data.countries.set(a2, e);
      for (const n of [name, ...(aliases ? aliases.split('|') : [])]) {
        const k = norm(n);
        // direction words ("Southwestern", "North West") describe part of a place, not a place
        if (!k || (kind !== 'c' && DIRS[k.replace(/ /g, '')])) continue;
        if (!index.has(k)) index.set(k, []);
        const list = index.get(k);
        if (!list.includes(e)) list.push(e);
      }
      return e;
    });
    return data;
  }).catch(err => { loading = null; throw err; });
  return loading;
}
export function loaded() { return !!data; }

const area = e => e.bb ? Math.max(0.01, (e.bb[2] - e.bb[0]) * (e.bb[3] - e.bb[1])) : 0.01;
const rank = e => (KIND_RANK[e.kind] ?? 4) * 100 + (PRIORITY.includes(e.a2) ? PRIORITY.indexOf(e.a2) : 99);

// Words that move the point within a place: "southern Madagascar", "NE Brazil".
const DIRS = {
  north: [1, 0], northern: [1, 0], n: [1, 0], south: [-1, 0], southern: [-1, 0], s: [-1, 0],
  east: [0, 1], eastern: [0, 1], e: [0, 1], west: [0, -1], western: [0, -1], w: [0, -1],
  ne: [1, 1], nw: [1, -1], se: [-1, 1], sw: [-1, -1], northeast: [1, 1], northwest: [1, -1], southeast: [-1, 1], southwest: [-1, -1],
  northeastern: [1, 1], northwestern: [1, -1], southeastern: [-1, 1], southwestern: [-1, -1], central: [0, 0], centre: [0, 0], center: [0, 0],
};
const DIR_WORD = { '1,0': 'Northern', '-1,0': 'Southern', '0,1': 'Eastern', '0,-1': 'Western', '1,1': 'North-eastern', '1,-1': 'North-western', '-1,1': 'South-eastern', '-1,-1': 'South-western', '0,0': 'Central' };

function direction(tokens, start, end, hits) {
  // a direction word that belongs to another place name ("South" in "Eastern Cape, South Africa") doesn't count
  const taken = i => hits.some(h => i >= h.start && i < h.end);
  const one = tokens[start - 1], two = tokens.slice(Math.max(0, start - 2), start).join('');
  if (start >= 2 && DIRS[two] && /^(north|south)/.test(tokens[start - 2]) && !taken(start - 2) && !taken(start - 1)) return DIRS[two];
  if (one && DIRS[one] && !taken(start - 1)) return DIRS[one];
  // after the name, as in "Madagascar (south)"
  const after = tokens[end], after2 = tokens.slice(end, end + 2).join('');
  if (taken(end)) return null;
  if (after && after.length > 2 && /^(north|south)/.test(after) && DIRS[after2] && !taken(end + 1)) return DIRS[after2];
  if (after && after.length > 2 && DIRS[after]) return DIRS[after];
  return null;
}

// Land outlines by country, decoded from the map paths on first use, to keep shifted points on land.
const rings = new Map(), part = new Map();
function ringsOf(a2) {
  if (rings.has(a2)) return rings.get(a2);
  const out = [];
  for (const [c, d] of data.land) {
    if (c !== a2) continue;
    for (const part of d.split('z')) {
      const m = part.match(/M(-?\d+) (-?\d+)l(.*)/);
      if (!m) continue;
      let x = +m[1], y = +m[2];
      const ring = [[x, y]];
      const nums = m[3].match(/-?\d+/g) || [];
      for (let i = 0; i + 1 < nums.length; i += 2) { x += +nums[i]; y += +nums[i + 1]; ring.push([x, y]); }
      out.push(ring);
    }
  }
  rings.set(a2, out);
  return out;
}
function onLand(a2, lat, lon) {
  const rs = ringsOf(a2);
  if (!rs.length) return true;
  const S = data.scale, px = lon * S, py = -lat * S;
  let inside = false;
  for (const r of rs) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

// Move a point towards one side of a place ("southern Madagascar"): walk from the middle
// towards that edge of the place's box, stop at the coast, and settle 65% of the way there.
function shift(e, d) {
  const [w, s, east, n] = e.bb;
  if (!d[0] && !d[1]) return [e.lat, e.lon];
  // a country: the middle of the land in that third of it ("northern Mexico" = Sonora to Tamaulipas)
  if (e.kind === 'c' && ringsOf(e.a2).length) {
    const key = e.a2 + d.join(',');
    if (part.has(key)) return part.get(key);
    const pts = [], N = 36;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const lat = s + (n - s) * i / N, lon = w + (east - w) * j / N;
      if (onLand(e.a2, lat, lon)) pts.push([lat, lon, d[0] * i + d[1] * j]);
    }
    let out = [e.lat, e.lon];
    if (pts.length) {
      const vs = pts.map(p => p[2]), lo = Math.min(...vs), hi = Math.max(...vs);
      const sel = pts.filter(p => p[2] >= hi - (hi - lo) * (d[0] && d[1] ? 0.22 : 0.35));
      const lat = sel.reduce((t, p) => t + p[0], 0) / sel.length, lon = sel.reduce((t, p) => t + p[1], 0) / sel.length;
      // if the middle falls in the sea (a curved coast), use the nearest land point to it
      out = onLand(e.a2, lat, lon) ? [lat, lon] : sel.reduce((b, p) => Math.hypot(p[0] - lat, p[1] - lon) < Math.hypot(b[0] - lat, b[1] - lon) ? p : b).slice(0, 2);
    }
    part.set(key, out);
    return out;
  }
  const tLat = d[0] > 0 ? n : d[0] < 0 ? s : e.lat, tLon = d[1] > 0 ? east : d[1] < 0 ? w : e.lon;
  const land = e.a2 && data.land.some(([c]) => c === e.a2);
  let reach = 1;
  if (land) {
    reach = 0;
    for (let i = 1; i <= 40; i++) {
      const t = i / 40;
      if (!onLand(e.a2, e.lat + (tLat - e.lat) * t, e.lon + (tLon - e.lon) * t)) break;
      reach = t;
    }
  }
  const f = reach * 0.65;
  return [e.lat + (tLat - e.lat) * f, e.lon + (tLon - e.lon) * f];
}

// Returns { status: 'none' | 'garden' | 'unmatched' | 'ok', label, lat, lon, a2, kind }
export function match(text) {
  const raw = String(text || '').trim();
  if (!raw) return { status: 'none' };
  if (!data) return { status: 'unmatched' };
  const tokens = norm(raw).split(' ').filter(Boolean);

  // every run of up to 6 words that names a place
  let hits = [];
  for (let i = 0; i < tokens.length; i++) {
    for (let n = Math.min(6, tokens.length - i); n >= 1; n--) {
      const es = index.get(tokens.slice(i, i + n).join(' '));
      if (es) hits.push({ start: i, end: i + n, es });
    }
  }
  // a name inside a longer name doesn't count on its own ("Cape" in "Northern Cape", "Mexico" in "New Mexico")
  hits = hits.filter(h => !hits.some(o => o !== h && o.start <= h.start && o.end >= h.end && (o.end - o.start) > (h.end - h.start)));

  const countries = [];
  for (const h of hits) for (const e of h.es) if (e.kind === 'c' && !countries.includes(e.a2)) countries.push(e.a2);
  const named = new Set(countries);

  let best = null;
  for (const h of hits) {
    const isCountryName = h.es.some(e => e.kind === 'c');
    let es = h.es.filter(e => e.kind !== 'c' && !isCountryName);
    if (named.size) es = es.filter(e => named.has(e.a2) || (!e.a2 && e.kind === 'g'));
    // with no country named, a town only counts if its name is distinctive and unique
    else es = es.filter(e => e.kind !== 't' || (h.es.length === 1 && e.name.length >= 6 && PRIORITY.slice(0, 4).includes(e.a2)));
    if (!es.length) continue;
    es.sort((a, b) => rank(a) - rank(b));
    const top = es[0];
    const cand = { e: top, h };
    // the most specific place wins: smallest area, then the better-ranked kind
    if (!best || area(top) < area(best.e) || (area(top) === area(best.e) && rank(top) < rank(best.e))) best = cand;
  }

  let e, h;
  if (best) ({ e, h } = best);
  else if (countries.length) {
    e = data.countries.get(countries[0]);
    h = hits.find(x => x.es.includes(e));
  }
  if (!e) return { status: GARDEN.test(norm(raw)) ? 'garden' : 'unmatched' };

  let { lat, lon } = e, dirWord = '';
  const d = h && e.bb && e.kind !== 't' ? direction(tokens, h.start, h.end, hits) : null;
  if (d) {
    [lat, lon] = shift(e, d);
    dirWord = DIR_WORD[d.join(',')];
  }
  const country = e.kind !== 'c' && e.a2 ? data.countries.get(e.a2)?.name : '';
  const place = dirWord ? `${dirWord} ${e.name}` : e.name;
  return {
    status: 'ok', kind: e.kind, a2: e.a2, lat, lon,
    label: country && norm(country) !== norm(e.name) ? `${place}, ${country}` : place,
  };
}
