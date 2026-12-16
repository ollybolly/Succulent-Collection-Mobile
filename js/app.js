// Start-up and routing.
import * as S from './store.js';
import * as U from './ui.js';
import * as D from './dropbox.js';
import * as P from './plants.js';
import * as W from './sowings.js';
import { galleryView } from './gallery.js';
import { collectionView } from './collection.js';
import { settingsView } from './settings.js';
import { sync, syncSoon, onStatus } from './sync.js';
import { go } from './nav.js';

const main = U.$('#view');
let current = '';

async function route() {
  const h = location.hash.replace(/^#/, '') || 'plants';
  const [a, b, c] = h.split('/');
  const sameView = h === current;
  current = h;
  main.onclick = null;
  if (U.sheetOpen()) U.closeSheet();
  const y = sameView ? window.scrollY : 0;
  let after = null;
  try {
    if (a === 'plants') after = await P.listView(main);
    else if (a === 'plant' && b && c === 'edit') await P.plantForm(main, b);
    else if (a === 'plant' && b) await P.plantView(main, b);
    else if (a === 'new-plant') {
      let pre = null;
      try { pre = JSON.parse(sessionStorage.getItem('prefillPlant') || 'null'); } catch { /* ignore */ }
      sessionStorage.removeItem('prefillPlant');
      await P.plantForm(main, null, pre);
    }
    else if (a === 'seeds') after = await W.listView(main);
    else if (a === 'sowing' && b && c === 'edit') await W.sowingForm(main, b);
    else if (a === 'sowing' && b) await W.sowingView(main, b);
    else if (a === 'new-sowing') await W.sowingForm(main, null);
    else if (a === 'gallery') await galleryView(main);
    else if (a === 'collection') await collectionView(main);
    else if (a === 'settings') await settingsView(main);
    else return go('plants', true);
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="empty"><h2>Something went wrong</h2><p>${U.esc(e.message)}</p></div>`;
  }
  // List screens return to the item you last opened; a refresh keeps your place.
  if (typeof after === 'function') after(sameView ? y : null);
  else window.scrollTo(0, y);
}

// Re-draw read-only screens when another device's changes arrive.
function refreshIfSafe() {
  const h = location.hash.replace(/^#/, '') || 'plants';
  const editing = /edit$|^new-/.test(h) || U.sheetOpen() || !U.$('#viewer').hidden || document.activeElement?.matches('input,textarea,select');
  if (!editing && !/^settings/.test(h)) route();
}

function syncPill() {
  const pill = U.$('#syncPill');
  onStatus(async st => {
    if (!(await D.connected())) { pill.hidden = true; return; }
    pill.hidden = false;
    pill.className = 'sync-pill' + (st.phase === 'busy' ? ' busy' : st.phase === 'error' ? ' err' : '');
    pill.textContent = st.phase === 'busy' ? (st.message || 'Syncing') : st.phase === 'error' ? 'Sync failed' : st.phase === 'offline' ? 'Offline' : 'Synced';
    pill.title = st.error?.message || '';
  });
  pill.onclick = () => {
    const err = U.$('#syncPill').classList.contains('err');
    if (err) U.toast('Could not reach Dropbox. Trying again…');
    sync().catch(e => U.toast(e.message));
  };
}

async function start() {
  U.initSheet();
  U.initSuggest();
  await D.loadKey();
  const back = await D.handleRedirect();
  if (back?.error) { location.hash = 'settings'; setTimeout(() => U.toast(`Dropbox: ${back.error}`, 4000), 300); }
  if (back?.ok) { location.hash = 'settings'; setTimeout(() => U.toast('Dropbox connected'), 300); }

  await S.loadAll();
  syncPill();
  window.addEventListener('hashchange', route);
  await route();

  let bulkTimer;
  S.onChange(info => { if (info.kind === 'bulk') { clearTimeout(bulkTimer); bulkTimer = setTimeout(refreshIfSafe, 300); } });
  window.addEventListener('photos-arrived', refreshIfSafe);
  window.addEventListener('online', () => syncSoon(500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncSoon(800); });

  if (await D.connected()) {
    sync().catch(() => {});
    S.requestPersist();
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('service worker', e));
  }
}

start();
