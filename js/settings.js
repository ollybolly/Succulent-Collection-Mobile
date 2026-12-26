// Settings: Dropbox connection, import from the desktop app, backups.
import * as S from './store.js';
import * as U from './ui.js';
import * as D from './dropbox.js';
import { top } from './nav.js';
import { sync, writeTables, tablesAsCsv } from './sync.js';
import { readDesktopDb, importDesktop } from './import.js';
import { APP_NAME } from './config.js';

export const VERSION = '1.2.11';
const { esc, icon } = U;
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export async function settingsView(main) {
  top({ title: 'Settings', tab: 'settings' });
  const connected = await D.connected();
  const acct = connected ? await D.account() : null;
  const last = await S.getMeta('lastSync');
  const est = navigator.storage?.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const counts = {};
  for (const t of ['plant', 'sowing', 'photo']) counts[t] = (await S.all(t)).length;
  const awaitingCode = !!localStorage.getItem('dbx_verifier') && localStorage.getItem('dbx_redirect') === '0';

  let dbx;
  if (!D.hasKey()) {
    dbx = `<p>To save your collection to Dropbox, this copy of the app needs a Dropbox app key. The README explains how to make one (it takes about five minutes).</p>
      <form class="form" id="keyForm">${U.field('Dropbox app key', U.input('key', '', 'autocapitalize="none" autocomplete="off" spellcheck="false"'))}
      <p class="small">Add this address as a redirect URI in the Dropbox app settings:<br><code>${esc(D.redirectUri())}</code></p>
      <button class="btn" type="submit">Save key</button></form>`;
  } else if (!connected) {
    dbx = `<p>Your records and photos are saved on this device. Connect Dropbox to back them up and use them on other devices.</p>
      <div class="btn-row"><a class="btn" id="connect" href="#" rel="noopener">${icon('dropbox')}Connect Dropbox</a></div>
      <div id="codeBox" ${awaitingCode ? '' : 'hidden'}>
        <form class="form" id="codeForm">${U.field('Code from Dropbox', U.input('code', '', 'autocapitalize="none" autocomplete="off" spellcheck="false"'), 'After allowing access, Dropbox shows a code. Copy it, come back here and paste it.')}
        <button class="btn" type="submit">Finish connecting</button></form>
        <p class="small">If Dropbox didn't open, copy the sign-in link, paste it into Safari, then bring the code back here.</p>
        <button type="button" class="btn secondary" id="copyLink">Copy sign-in link</button></div>
      <p class="small">App key: <code>${esc(D.getKey())}</code> · <button class="text-btn" id="changeKey" style="font-size:13px;min-height:0;padding:0">change</button></p>`;
  } else {
    dbx = `<p class="status">Connected${acct?.name ? ` as ${esc(acct.name)}` : ''}</p>
      <p>Last synced: ${last ? `${U.fmtDate(last.slice(0, 10))} at ${new Date(last).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })}` : 'not yet'}</p>
      <p class="small">Files are in your Dropbox under <code>Apps/${esc(APP_NAME)}</code> (or the folder name you gave the Dropbox app).</p>
      <div class="btn-row"><button class="btn" id="syncNow">Sync now</button><button class="btn secondary" id="tables">Save CSV tables to Dropbox</button></div>
      <button class="text-btn" id="disconnect">Disconnect Dropbox on this device</button>`;
  }

  main.innerHTML = `
    <section class="card"><h3>Dropbox</h3>${dbx}</section>

    <section class="card"><h3>Import from the desktop app</h3>
      <p>Bring in plants, seed batches and history from the R Shiny app. Choose <code>collection.db</code>, then the photos from its <code>www/photos</code> folder. This works best in a browser on your computer. Anything already imported is skipped, so you can run it again.</p>
      <form class="form" id="impForm">
        ${U.field('Database file (collection.db)', '<input type="file" name="db">')}
        ${U.field('Photos (optional)', '<input type="file" name="photos" accept="image/*" multiple>', 'Select all the files in www/photos')}
        <label class="check"><input type="checkbox" id="asFolder"> Choose a whole folder instead</label>
        <button class="btn" type="submit">Import</button>
        <div id="impOut" class="small"></div><div class="progress" id="impBar" hidden><i></i></div>
      </form>
    </section>

    ${U.isAppleTouch() ? (() => { const ms = U.measureShortcut(); return `<section class="card"><h3>Measure app button</h3>
      <p>Add a button to the measurement form that opens the iPhone's Measure app. It works through a Shortcut, which you set up once on each iPhone or iPad:</p>
      <ol class="steps">
        <li>Open the <strong>Shortcuts</strong> app and tap <strong>+</strong>.</li>
        <li>Tap <strong>Search Actions</strong> (or <strong>Add Action</strong>), find <strong>Open App</strong> and add it.</li>
        <li>Tap <strong>App</strong> in the action and choose <strong>Measure</strong>.</li>
        <li>Tap the name at the top, choose <strong>Rename</strong> and call it <strong>${esc(ms.name)}</strong>. Tap <strong>Done</strong>.</li>
      </ol>
      <form class="form" id="msForm">
        <label class="check"><input type="checkbox" name="on" ${ms.on ? 'checked' : ''}> Show the button when adding a measurement</label>
        ${U.field('Shortcut name', `<input name="name" value="${esc(ms.name)}" autocapitalize="words">`, 'Must match the Shortcut\'s name exactly')}
        <div class="btn-row"><a class="btn secondary" id="msTest" href="${esc(ms.url)}">${U.icon('ruler')}Test it</a></div>
      </form>
    </section>`; })() : ''}

    <section class="card"><h3>Backup</h3>
      <p id="bkInfo">${pl(counts.plant, 'plant', 'plants')}, ${pl(counts.sowing, 'seed batch', 'seed batches')} and ${pl(counts.photo, 'photo', 'photos')} on this device${est ? `, using about ${(est.usage / 1048576).toFixed(0)} MB` : ''}.</p>
      <div class="btn-row"><button class="btn secondary" id="dlJson">Download records (JSON)</button><button class="btn secondary" id="dlCsv">Download plant list (CSV)</button></div>
      ${persisted ? '<p class="small">This device has been asked to keep the app\'s data.</p>' : '<button class="text-btn" id="persist">Ask this device to keep the app\'s data</button>'}
    </section>

    <section class="card share-card"><h3>Share the app</h3>
      <p>Let someone scan this with their phone camera. It opens the app's page on GitHub, which explains what the app does and how to set it up.</p>
      <div class="qr"><img src="icons/qr-github.svg" alt="QR code for github.com/ollybolly/Succulent-Collection-Mobile" width="200" height="200"></div>
      <p class="small qr-url">github.com/ollybolly/Succulent-Collection-Mobile</p>
      ${navigator.share ? '<div class="btn-row"><button class="btn secondary" id="shareLink">Send the link</button></div>' : ''}
    </section>

    <section class="card"><h3>About</h3>
      <p>Succulent Collection ${VERSION}. A phone companion to the Cactus &amp; Succulent Collection Tracker. Your data stays on your devices and in your own Dropbox.</p>
      <p class="small">On iPhone, open this page in Safari, tap Share, then Add to Home Screen.</p>
      <p class="small">Map data from <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> (public domain).</p>
      <button class="text-btn" id="wipe" style="color:var(--warn)">Remove all data from this device</button>
    </section>`;

  const refresh = () => settingsView(main);
  U.$('#shareLink', main)?.addEventListener('click', () => navigator.share({
    title: 'Succulent Collection', text: 'A phone app for keeping track of a cactus and succulent collection', url: 'https://github.com/ollybolly/Succulent-Collection-Mobile',
  }).catch(() => {}));

  const msForm = U.$('#msForm', main);
  if (msForm) {
    const upd = () => {
      U.setMeasureShortcut({ on: msForm.elements.on.checked, name: msForm.elements.name.value });
      U.$('#msTest', main).href = U.measureShortcut().url;
    };
    msForm.addEventListener('change', upd);
    msForm.elements.name.addEventListener('input', upd);
    msForm.addEventListener('submit', e => e.preventDefault());
  }

  U.$('#keyForm', main)?.addEventListener('submit', async e => {
    e.preventDefault();
    const k = e.target.elements.key.value.trim();
    if (!/^[a-z0-9]{8,}$/i.test(k)) return U.toast('That does not look like an app key');
    await D.setKey(k); refresh();
  });
  U.$('#changeKey', main)?.addEventListener('click', async () => { await D.setKey(''); refresh(); });

  // The sign-in link is prepared before the tap: iPhone only opens a link that is ready
  // the moment it is tapped. In the home-screen app, Dropbox can't send us back
  // automatically, so it opens in its own sheet and shows a code to paste.
  const connectBtn = U.$('#connect', main);
  if (connectBtn) {
    const standalone = D.isStandalone();
    let signInUrl = null;
    D.authUrl({ redirect: !standalone }).then(url => {
      signInUrl = url;
      connectBtn.href = url;
      if (standalone) connectBtn.target = '_blank';
    }).catch(e => U.toast(e.message));
    connectBtn.addEventListener('click', e => {
      if (!signInUrl) { e.preventDefault(); U.toast('Getting the sign-in link ready. Tap again in a moment.'); return; }
      if (standalone) U.$('#codeBox', main).hidden = false;
    });
    U.$('#copyLink', main)?.addEventListener('click', async () => {
      if (!signInUrl) return;
      try { await navigator.clipboard.writeText(signInUrl); U.toast('Sign-in link copied'); }
      catch { prompt('Copy this link', signInUrl); }
    });
  }
  U.$('#codeForm', main)?.addEventListener('submit', async e => {
    e.preventDefault();
    try { await D.finishSignIn(e.target.elements.code.value); U.toast('Dropbox connected'); await sync().catch(() => {}); refresh(); }
    catch (err) { U.toast(err.message); }
  });
  U.$('#syncNow', main)?.addEventListener('click', async e => {
    e.target.disabled = true;
    try { await sync(); U.toast('Synced'); } catch (err) { U.toast(err.message); }
    refresh();
  });
  U.$('#tables', main)?.addEventListener('click', async e => {
    e.target.disabled = true;
    try { const n = await writeTables(); U.toast(`${n} tables saved to the tables folder`); } catch (err) { U.toast(err.message); }
    e.target.disabled = false;
  });
  U.$('#disconnect', main)?.addEventListener('click', async () => {
    if (await U.confirmSheet('Disconnect Dropbox', 'Stop syncing on this device? Your data stays here and in Dropbox.', 'Disconnect')) { await D.signOut(); refresh(); }
  });

  // Import
  const impForm = U.$('#impForm', main);
  U.$('#asFolder', main).onchange = e => {
    const inp = impForm.elements.photos;
    if (e.target.checked) inp.setAttribute('webkitdirectory', ''); else inp.removeAttribute('webkitdirectory');
  };
  impForm.addEventListener('submit', async e => {
    e.preventDefault();
    const out = U.$('#impOut', main), bar = U.$('#impBar', main);
    const dbFile = impForm.elements.db.files[0];
    if (!dbFile) return U.toast('Choose collection.db first');
    const photoFiles = new Map([...impForm.elements.photos.files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name)).map(f => [f.name, f]));
    const btn = impForm.querySelector('button[type=submit]');
    btn.disabled = true;
    const t0 = Date.now();
    const step = msg => { out.textContent = msg; };
    try {
      const t = await readDesktopDb(dbFile, step);
      step(`Found ${pl(t.plants.length, 'plant', 'plants')}, ${pl(t.sowings.length, 'seed batch', 'seed batches')} and ${pl(t.photos.length, 'photo', 'photos')}. Saving records…`);
      bar.hidden = false;
      const stats = await importDesktop(t, photoFiles, p => {
        if (p.phase === 'photos') {
          step(`Preparing photo ${p.done} of ${p.total}: ${p.name}`);
          U.$('i', bar).style.width = `${Math.round(p.done / p.total * 100)}%`;
        }
      });
      bar.hidden = true;
      const secs = Math.round((Date.now() - t0) / 1000);
      out.textContent = `Imported ${pl(stats.plants, 'plant', 'plants')}, ${pl(stats.sowings, 'seed batch', 'seed batches')}, ${pl(stats.entries, 'history entry', 'history entries')} and ${pl(stats.photos, 'photo', 'photos')} in ${secs} s.` +
        (stats.photosMissing ? ` ${pl(stats.photosMissing, 'photo was', 'photos were')} not imported because the files weren't selected. You can run the import again with them.` : '') +
        (stats.failed.length ? ` ${pl(stats.failed.length, 'photo', 'photos')} could not be read: ${stats.failed.slice(0, 5).join(', ')}${stats.failed.length > 5 ? '…' : ''}` : '');
      const n = {};
      for (const k of ['plant', 'sowing', 'photo']) n[k] = (await S.all(k)).length;
      U.$('#bkInfo', main).textContent = `${pl(n.plant, 'plant', 'plants')}, ${pl(n.sowing, 'seed batch', 'seed batches')} and ${pl(n.photo, 'photo', 'photos')} on this device.`;
      if (await D.connected()) sync().catch(() => {});
    } catch (err) { console.error(err); bar.hidden = true; out.textContent = `Import failed: ${err.message}`; }
    btn.disabled = false;
  });

  // Backups
  const save = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  U.$('#dlJson', main).onclick = async () => {
    const records = [...(await S.loadAll()).values()].filter(r => !r.deleted).map(S.portable);
    save(new Blob([JSON.stringify({ format: 'succulent-collection', version: 1, saved: S.nowIso(), records }, null, 1)], { type: 'application/json' }), `succulents-${S.today()}.json`);
  };
  U.$('#dlCsv', main).onclick = async () => {
    const t = await tablesAsCsv();
    save(new Blob([t.plants], { type: 'text/csv' }), `plants-${S.today()}.csv`);
  };
  U.$('#persist', main)?.addEventListener('click', async () => { const ok = await S.requestPersist(); U.toast(ok ? 'Done' : 'This browser did not agree. Adding the app to your home screen helps.'); refresh(); });
  U.$('#wipe', main).onclick = async () => {
    if (await U.confirmSheet('Remove all data', 'Remove every record and photo from this device? Anything already synced stays in Dropbox and comes back when you reconnect.', 'Remove')) {
      await S.wipeAll(); localStorage.clear(); location.reload();
    }
  };
}
