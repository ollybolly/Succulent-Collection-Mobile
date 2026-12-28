// Seed batch screens: list, batch page with stages, counts and photos, and the batch form.
import * as S from './store.js';
import * as U from './ui.js';
import { go, top } from './nav.js';
import { syncSoon } from './sync.js';

const { esc, icon, field, input, dateInput, numInput, textarea, select, suggest, datalist, fmtDate } = U;
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';

export const SOWING_EVENTS = ['first watering', 'fungicide treatment', 'pesticide treatment', 'heat treatment',
  'pathogen observed - fungus', 'pathogen observed - rot', 'pathogen observed - other', 'thinned', 'pricked out', 'other'];
const STAGES = [['sowDate', 'Sown'], ['firstGerm', 'First germination'], ['enclosureOpened', 'Enclosure opened'], ['enclosureRemoved', 'Enclosure removed']];

let filter = 'active';

async function latestCount(id) {
  return (await S.children('count', 'sowingId', id)).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null;
}

export async function listView(main) {
  top({ title: 'Seed batches', tab: 'seeds' });
  const sowings = await S.all('sowing');
  const photos = await S.all('photo');
  const counts = await S.all('count');
  main.innerHTML = `<div class="chips" id="chips">${['active', 'finished', 'all'].map(s => `<button class="chip${filter === s ? ' on' : ''}" data-s="${s}">${cap(s)}</button>`).join('')}</div>
    <div id="rows"></div><button class="fab" id="add" aria-label="New seed batch">${icon('plus')}</button>`;
  const draw = () => {
    const rows = sowings.filter(s => filter === 'all' || (s.status || 'active') === filter)
      .sort((a, b) => (b.sowDate || '').localeCompare(a.sowDate || ''));
    if (!sowings.length) { U.$('#rows', main).innerHTML = `<div class="empty">${icon('sprout')}<h2>No seed batches yet</h2><p>Tap + to record a sowing.</p></div>`; return; }
    if (!rows.length) { U.$('#rows', main).innerHTML = `<div class="empty"><p>No ${filter} batches.</p></div>`; return; }
    U.$('#rows', main).innerHTML = `<ul class="list">${rows.map(s => {
      const ph = photos.filter(p => p.sowingId === s.id && !p.plantId).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
      const c = counts.filter(x => x.sowingId === s.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
      const sub = [s.sowDate ? `sown ${fmtDate(s.sowDate)} (${U.ago(s.sowDate)})` : null,
        c?.surviving != null ? `${c.surviving}${s.nSeeds ? ` of ${s.nSeeds}` : ''} alive` : (s.nSeeds ? `${s.nSeeds} seeds` : null)].filter(Boolean).join(' · ');
      return `<li data-id="${esc(s.id)}"><a class="row" href="#sowing/${esc(s.id)}"><div class="thumb">${ph ? `<img data-thumb="${esc(ph.id)}" alt="" hidden>` : icon('sprout')}</div>
        <div><div class="name">${U.sciName(s)}</div><div class="sub">${esc(sub)}</div></div>${icon('chev', 'chev')}</a></li>`;
    }).join('')}</ul>`;
    U.hydrateThumbs(main);
  };
  draw();
  U.$('#chips', main).onclick = e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    filter = b.dataset.s; U.$$('.chip', main).forEach(c => c.classList.toggle('on', c === b)); draw();
  };
  U.$('#add', main).onclick = () => go('new-sowing');

  return keepY => {
    if (keepY != null) { window.scrollTo(0, keepY); return; }
    const last = sessionStorage.getItem('lastSowing');
    const el = last && main.querySelector(`li[data-id="${CSS.escape(last)}"]`);
    if (el) el.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
  };
}

export async function sowingView(main, id) {
  const s = await S.get(id);
  if (!s) { top({ title: 'Seed batch', back: 'seeds', tab: 'seeds' }); main.innerHTML = `<div class="empty"><h2>Batch not found</h2></div>`; return; }
  sessionStorage.setItem('lastSowing', id);
  top({ title: U.plainName(s), back: 'seeds', tab: 'seeds', action: `<button class="text-btn strong" id="editBtn">Edit</button>` });
  U.$('#editBtn').onclick = () => go(`sowing/${id}/edit`);

  const counts = (await S.children('count', 'sowingId', id)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const events = await S.children('sowingEvent', 'sowingId', id);
  const photos = (await S.all('photo')).filter(p => p.sowingId === id && !p.plantId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const grads = (await S.all('plant')).filter(p => p.sowingId === id);
  const latest = counts[0];
  const germDays = s.firstGerm && s.sowDate ? U.daysBetween(s.sowDate, s.firstGerm) : null;
  const pct = latest?.surviving != null && s.nSeeds ? Math.round(latest.surviving / s.nSeeds * 100) : null;

  const facts = [
    ['Seed origin', s.seedOrigin], ['Seed age', s.seedAge], ['Enclosure', s.enclosureType],
    ['Heat mat', s.heatMat ? (s.heatMatNotes || 'Yes') : (s.heatMatNotes || null)],
    ['Lighting', s.lightsNotes], ['Watering', s.wateringNotes],
    ['Days to first germination', germDays != null ? String(germDays) : null],
  ].filter(f => f[1]);

  const chartPts = counts.filter(c => c.surviving != null && c.date).map(c => ({ x: c.date, y: c.surviving }));
  if (s.nSeeds && s.sowDate && chartPts.length) chartPts.push({ x: s.sowDate, y: s.nSeeds });
  const chart = U.lineChart([{ name: 'Surviving', colour: 'var(--brand)', points: chartPts }], { marks: events.filter(e => e.date).map(e => ({ x: e.date, label: e.eventType })) });

  const items = [
    ...counts.map(c => ({ date: c.date || '', cls: 'measure', id: c.id, what: c.surviving != null ? `${c.surviving} surviving${s.nSeeds ? ` (${Math.round(c.surviving / s.nSeeds * 100)}%)` : ''}` : 'Count', det: c.notes, pics: photos.filter(p => p.countId === c.id) })),
    ...events.map(e => ({ date: e.date || '', cls: /pathogen/.test(e.eventType || '') ? 'flower' : 'event', id: e.id, what: cap(e.eventType || 'Event'), det: e.notes })),
  ];
  const loose = photos.filter(p => !p.countId);
  const byDate = new Map();
  for (const p of loose) { const d = p.date || ''; if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(p); }
  for (const [d, pics] of byDate) items.push({ date: d, cls: 'photo', what: pics.length > 1 ? `${pics.length} photos` : 'Photo', det: pics.map(p => p.caption).filter(Boolean).join('\n'), pics, noEdit: true });
  for (const [k, l] of STAGES) if (s[k]) items.push({ date: s[k], cls: 'event', what: l, noEdit: true });
  items.sort((a, b) => b.date.localeCompare(a.date));

  main.innerHTML = `
    <div class="hero">${photos.length ? `<img id="heroImg" alt="">` : `<div class="hero-empty">${icon('camera')}<div>No photos yet</div></div>`}</div>
    <div class="title-block"><h2>${U.sciName(s)}</h2><div class="common">Sown ${fmtDate(s.sowDate)} · ${U.ago(s.sowDate)}${s.status === 'finished' ? ' · finished' : ''}</div></div>
    <div class="stat-row">
      <div class="stat"><div class="n">${s.nSeeds ?? '–'}</div><div class="k">seeds sown</div></div>
      <div class="stat"><div class="n">${latest?.surviving ?? '–'}</div><div class="k">surviving</div></div>
      <div class="stat"><div class="n">${pct != null ? pct + '%' : '–'}</div><div class="k">of seeds</div></div>
    </div>
    <div class="quick four">
      <button data-q="camera">${icon('camera')}Take photo</button>
      <button data-q="library">${icon('image')}Add photos</button>
      <button data-q="paste">${icon('paste')}Paste photo</button>
      <button data-q="count">${icon('count')}Count</button>
      <button data-q="event">${icon('alert')}Event</button>
      <button data-q="grad">${icon('graduate')}Graduate</button>
      <button data-q="edit">${icon('edit')}Details</button>
    </div>
    <ul class="stages">${STAGES.map(([k, l]) => `<li class="stage${s[k] ? ' done' : ''}"><span class="dot">${s[k] ? icon('tick') : ''}</span>
      <div><div class="lbl">${l}</div><div class="dt">${s[k] ? `${fmtDate(s[k])} · ${U.ago(s[k])}` : 'Not yet'}</div></div>
      <button data-stage="${k}">${s[k] ? 'Change' : 'Set'}</button></li>`).join('')}</ul>
    ${facts.length ? `<div class="facts">${facts.map(([k, v]) => `<div class="fact"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>` : ''}
    ${s.notes ? `<div class="notes">${esc(s.notes)}</div>` : ''}
    ${grads.length ? `<div class="section-head"><h3>Graduated plants</h3></div><ul class="list">${grads.map(p => `<li><a class="row" href="#plant/${esc(p.id)}"><div class="thumb">${icon('cactus')}</div><div><div class="name">${U.sciName(p)}</div><div class="sub">${p.acquired ? fmtDate(p.acquired) : ''}</div></div>${icon('chev', 'chev')}</a></li>`).join('')}</ul>` : ''}
    ${chart ? `<div class="section-head"><h3>Survival</h3></div>${chart}` : ''}
    <div class="section-head"><h3>History</h3></div>
    ${items.length ? `<ul class="timeline">${items.map(it => {
      const inner = `<div class="when">${it.date ? `${fmtDate(it.date)} · ${U.ago(it.date)}` : 'No date'}</div><div class="what">${esc(it.what)}</div>${it.det ? `<div class="det">${esc(it.det)}</div>` : ''}`;
      const pics = it.pics?.length ? `<div class="pics">${it.pics.map(ph => `<button data-photo="${esc(ph.id)}" aria-label="Open photo"><img data-thumb="${esc(ph.id)}" alt="" hidden></button>`).join('')}</div>` : '';
      return `<li class="tl ${it.cls}">${it.noEdit ? inner : `<button class="tl-hit" data-rec="${esc(it.id)}">${inner}</button>`}${pics}</li>`;
    }).join('')}</ul>` : '<p class="small">Nothing recorded yet.</p>'}`;

  if (photos.length) U.hydrateFull(U.$('#heroImg', main), photos[0].id);
  U.hydrateThumbs(main);
  const refresh = () => sowingView(main, id);
  const vActs = { changed: refresh };
  if (photos.length) U.$('.hero', main).onclick = () => U.openViewer(photos, 0, vActs);

  main.onclick = async e => {
    const q = e.target.closest('[data-q]')?.dataset.q;
    if (q === 'camera' || q === 'library' || q === 'paste') {
      const files = await U.pickPhotos(q);
      if (files.length) U.photoSheet(files, { sowingId: id }, refresh);
      return;
    }
    if (q === 'count') return countSheet(s, null, refresh);
    if (q === 'event') return eventSheet(id, null, refresh);
    if (q === 'edit') return go(`sowing/${id}/edit`);
    if (q === 'grad') {
      sessionStorage.setItem('prefillPlant', JSON.stringify({
        genus: s.genus, species: s.species, cultivar: s.cultivar, source: 'seed', sowingId: id, acquired: S.today(),
        notes: s.seedOrigin ? `Seed from ${s.seedOrigin}` : undefined,
      }));
      return go('new-plant');
    }
    const st = e.target.closest('[data-stage]')?.dataset.stage;
    if (st) return stageSheet(s, st, refresh);
    const pid = e.target.closest('[data-photo]')?.dataset.photo;
    if (pid) return U.openViewer(photos, photos.findIndex(p => p.id === pid), vActs);
    const hit = e.target.closest('[data-rec]');
    if (hit) {
      const r = await S.get(hit.dataset.rec);
      if (r?.type === 'count') countSheet(s, r, refresh);
      if (r?.type === 'sowingEvent') eventSheet(id, r, refresh);
    }
  };
}

function stageSheet(s, key, after) {
  const label = STAGES.find(x => x[0] === key)[1];
  U.openSheet({
    title: label,
    body: `<form class="form">${field('Date', dateInput(key, s[key] || S.today(), ))}</form>
      ${s[key] && key !== 'sowDate' ? `<div class="btn-row"><button type="button" class="btn secondary block" id="clr">Clear date</button></div>` : ''}`,
    onOpen: root => {
      const c = U.$('#clr', root);
      if (c) c.onclick = async () => { const r = await S.get(s.id); delete r[key]; await S.save(r); syncSoon(); U.closeSheet(); after(); };
    },
    async onSave(form) {
      const v = U.readForm(form);
      const r = await S.get(s.id);
      if (v[key]) r[key] = v[key]; else if (key !== 'sowDate') delete r[key];
      await S.save(r); syncSoon(); after();
    },
  });
}

const delBtn = rec => rec ? `<div class="btn-row"><button type="button" class="btn danger block" id="delRec">Delete this entry</button></div>` : '';
function wireDelete(root, rec, after) {
  const b = U.$('#delRec', root);
  if (b) b.onclick = async () => { if (await U.confirmSheet('Delete entry', 'Delete this entry from every device?')) { await S.removeTree(rec.id); syncSoon(); after(); } };
}

function countSheet(s, rec, after) {
  const r = rec || { type: 'count', sowingId: s.id, date: S.today() };
  let files = [];
  U.openSheet({
    title: rec ? 'Edit count' : 'Seedling count',
    body: `<form class="form">
      <div class="two">${field('Date', dateInput('date', r.date))}${field(`Surviving${s.nSeeds ? ` (of ${s.nSeeds})` : ''}`, numInput('surviving', r.surviving, '1'))}</div>
      ${field('Notes', textarea('notes', r.notes, 2))}
      <div class="pick-row"><button type="button" class="btn secondary" data-cp="camera">${icon('camera')}Photo</button><button type="button" class="btn secondary" data-cp="library">${icon('image')}Library</button><button type="button" class="btn secondary" data-cp="paste">${icon('paste')}Paste</button></div>
      <div class="preview" id="cPrev"></div></form>${delBtn(rec)}`,
    onOpen: root => {
      wireDelete(root, r, after);
      root.addEventListener('click', async e => {
        const b = e.target.closest('[data-cp]'); if (!b) return;
        const got = await U.pickPhotos(b.dataset.cp);
        files = files.concat(got);
        U.$('#cPrev', root).innerHTML = files.map(f => `<img src="${URL.createObjectURL(f)}" alt="">`).join('');
      });
    },
    async onSave(form) {
      U.applyForm(r, U.readForm(form));
      await S.save(r);
      if (files.length) U.$('#sheetSave').textContent = 'Saving…';
      for (const f of files) await U.savePhoto(f, { sowingId: s.id, countId: r.id, date: r.date || S.today() });
      syncSoon(); after();
    },
  });
}

function eventSheet(sowingId, rec, after) {
  const r = rec || { type: 'sowingEvent', sowingId, date: S.today(), eventType: SOWING_EVENTS[0] };
  U.openSheet({
    title: rec ? 'Edit event' : 'Batch event',
    body: `<form class="form">${field('Date', dateInput('date', r.date))}
      ${field('Type', select('eventType', SOWING_EVENTS.map(t => [t, cap(t)]), r.eventType))}
      ${field('Notes', textarea('notes', r.notes), 'Product used, concentration, affected seedlings…')}</form>${delBtn(rec)}`,
    onOpen: root => wireDelete(root, r, after),
    async onSave(form) { U.applyForm(r, U.readForm(form)); await S.save(r); syncSoon(); after(); },
  });
}

export async function sowingForm(main, id) {
  const existing = id ? await S.get(id) : null;
  if (id && !existing) { go('seeds', true); return; }
  const s = existing ? { ...existing } : { type: 'sowing', sowDate: S.today(), status: 'active' };
  top({ title: existing ? 'Edit batch' : 'New seed batch', back: existing ? `sowing/${id}` : 'seeds', tab: 'seeds', action: `<button class="text-btn strong" id="saveSow">Save</button>` });
  const [genera, origins, encl] = await Promise.all([
    U.distinct('plant', 'genus', await U.distinct('sowing', 'genus')), U.distinct('sowing', 'seedOrigin'),
    U.distinct('sowing', 'enclosureType', ['zip-lock bag', 'clear lidded tub', 'propagator', 'cling wrap', 'none']),
  ]);
  main.innerHTML = `<form class="form" id="sf" autocomplete="off">
    <fieldset><legend>Seed</legend>
      ${field('Genus *', suggest('genus', s.genus, 'dlG', 'required autocapitalize="words"'))}
      <div class="two">${field('Species', input('species', s.species, 'autocapitalize="none"'))}${field('Cultivar or form', input('cultivar', s.cultivar))}</div>
      ${field('Seed origin', suggest('seedOrigin', s.seedOrigin, 'dlO'), 'Supplier, collector or your own pollination')}
      <div class="two">${field('Seed age', input('seedAge', s.seedAge, 'placeholder="e.g. 2024 harvest"'))}${field('Number of seeds', numInput('nSeeds', s.nSeeds, '1'))}</div>
    </fieldset>
    <fieldset><legend>Sowing</legend>
      <div class="two">${field('Sow date *', dateInput('sowDate', s.sowDate) .replace('<input', '<input required'))}${field('Status', select('status', [['active', 'Active'], ['finished', 'Finished']], s.status || 'active'))}</div>
      ${field('Enclosure', suggest('enclosureType', s.enclosureType, 'dlE'))}
      <label class="check"><input type="checkbox" name="heatMat" ${s.heatMat ? 'checked' : ''}> Heat mat</label>
      ${field('Heat mat notes', input('heatMatNotes', s.heatMatNotes))}
      ${field('Lighting', input('lightsNotes', s.lightsNotes))}
      ${field('Watering', input('wateringNotes', s.wateringNotes))}
    </fieldset>
    ${field('Notes', textarea('notes', s.notes, 4))}
    ${datalist('dlG', genera)}${datalist('dlO', origins)}${datalist('dlE', encl)}
    <button class="btn block" type="submit">Save batch</button>
    ${existing ? `<div class="btn-row"><button type="button" class="btn danger block" id="delSow">Delete batch</button></div>` : ''}
  </form>`;
  const form = U.$('#sf', main);
  const submit = async () => {
    if (!form.reportValidity()) return;
    const v = U.readForm(form);
    if (v.genus) v.genus = v.genus[0].toUpperCase() + v.genus.slice(1);
    const rec = U.applyForm(existing ? await S.get(id) : { type: 'sowing' }, v);
    if (!rec.heatMat) delete rec.heatMat;
    await S.save(rec); syncSoon(); U.toast('Saved'); go(`sowing/${rec.id}`, true);
  };
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  U.$('#saveSow').onclick = submit;
  if (existing) U.$('#delSow', main).onclick = async () => {
    if (await U.confirmSheet('Delete batch', 'Delete this seed batch with its counts, events and photos from every device? Plants graduated from it are kept.')) {
      await S.removeTree(id); syncSoon(); go('seeds', true);
    }
  };
}
