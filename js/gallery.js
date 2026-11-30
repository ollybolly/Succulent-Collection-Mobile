// All photos in one grid, newest first.
import * as S from './store.js';
import * as U from './ui.js';
import { go, top } from './nav.js';

let mode = 'all', q = '';

export async function galleryView(main) {
  top({ title: 'Photos', tab: 'gallery' });
  const photos = (await S.all('photo')).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const plants = new Map((await S.all('plant')).map(p => [p.id, p]));
  const sowings = new Map((await S.all('sowing')).map(s => [s.id, s]));
  const owner = p => plants.get(p.plantId) || sowings.get(p.sowingId);

  main.innerHTML = `<div class="searchbar"><label class="search">${U.icon('search')}<input id="gq" type="search" placeholder="Filter by name" value="${U.esc(q)}"></label></div>
    <div class="chips" id="gc">${[['all', 'All'], ['plants', 'Plants'], ['seeds', 'Seed batches'], ['missing', 'Plants without photos']].map(([k, l]) => `<button class="chip${mode === k ? ' on' : ''}" data-m="${k}">${l}</button>`).join('')}</div>
    <div class="summary" id="gs"></div><div id="gg"></div>`;

  const draw = () => {
    const qq = q.toLowerCase();
    if (mode === 'missing') {
      const have = new Set(photos.map(p => p.plantId));
      const list = [...plants.values()].filter(p => (p.status || 'active') === 'active' && !have.has(p.id) && (!qq || U.plainName(p).toLowerCase().includes(qq)))
        .sort((a, b) => U.plainName(a).localeCompare(U.plainName(b)));
      U.$('#gs', main).textContent = `${list.length} active plant${list.length === 1 ? '' : 's'} still need a photo`;
      U.$('#gg', main).innerHTML = `<ul class="list">${list.map(p => `<li><a class="row" href="#plant/${U.esc(p.id)}"><div class="thumb">${U.icon('camera')}</div><div><div class="name">${U.sciName(p)}</div></div>${U.icon('chev', 'chev')}</a></li>`).join('')}</ul>`;
      return;
    }
    const list = photos.filter(p => {
      if (mode === 'plants' && !p.plantId) return false;
      if (mode === 'seeds' && (p.plantId || !p.sowingId)) return false;
      const o = owner(p);
      return !qq || (o && U.plainName(o).toLowerCase().includes(qq)) || (p.caption || '').toLowerCase().includes(qq);
    });
    U.$('#gs', main).textContent = `${list.length} photo${list.length === 1 ? '' : 's'}`;
    if (!photos.length) { U.$('#gg', main).innerHTML = `<div class="empty">${U.icon('image')}<h2>No photos yet</h2><p>Add photos from a plant or seed batch page.</p></div>`; return; }
    U.$('#gg', main).innerHTML = `<div class="grid">${list.map((p, i) => `<button data-i="${i}" aria-label="Photo"><img data-thumb="${U.esc(p.id)}" alt="" hidden loading="lazy"></button>`).join('')}</div>`;
    U.hydrateThumbs(main);
    U.$('#gg', main).onclick = e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      U.openViewer(list, Number(b.dataset.i), {
        label: p => { const o = owner(p); return o ? `<em class="sp">${U.esc(U.plainName(o))}</em>` : ''; },
        open: p => go(p.plantId ? `plant/${p.plantId}` : `sowing/${p.sowingId}`),
        changed: () => galleryView(main),
      });
    };
  };
  draw();
  U.$('#gq', main).oninput = e => { q = e.target.value; draw(); };
  U.$('#gc', main).onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    mode = b.dataset.m; U.$$('.chip', main).forEach(c => c.classList.toggle('on', c === b)); draw();
  };
}
