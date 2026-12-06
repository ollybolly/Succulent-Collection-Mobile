// Dropbox sign-in (OAuth 2 with PKCE) and the few API calls the app needs.
// Tokens stay on this device. Each person signs in to their own Dropbox.

import { DROPBOX_APP_KEY } from './config.js';
import { getMeta, setMeta, delMeta } from './store.js';

const AUTH = 'https://www.dropbox.com/oauth2/authorize';
const TOKEN = 'https://api.dropboxapi.com/oauth2/token';
const API = 'https://api.dropboxapi.com/2/';
const CONTENT = 'https://content.dropboxapi.com/2/';

let appKey = DROPBOX_APP_KEY;
export async function loadKey() {
  const k = await getMeta('dbxAppKey');
  if (k) appKey = k;
  return appKey;
}
export async function setKey(k) { appKey = (k || '').trim(); await setMeta('dbxAppKey', appKey); }
export const hasKey = () => !!appKey;
export const getKey = () => appKey;

export const redirectUri = () => location.origin + location.pathname;
export const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function challengeFor(verifier) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(d));
}

// Build the Dropbox sign-in link. With redirect=false Dropbox shows a code to paste back.
// A sign-in already under way is reused, so a code Dropbox has shown still works
// even if the page reloads before it is pasted.
export async function authUrl({ redirect }) {
  if (!appKey) throw new Error('No Dropbox app key set');
  const mode = redirect ? '1' : '0';
  let verifier = localStorage.getItem('dbx_verifier');
  let state = localStorage.getItem('dbx_state');
  if (!verifier || !state || localStorage.getItem('dbx_redirect') !== mode) {
    verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    state = b64url(crypto.getRandomValues(new Uint8Array(12)));
    localStorage.setItem('dbx_verifier', verifier);
    localStorage.setItem('dbx_state', state);
    localStorage.setItem('dbx_redirect', mode);
  }
  const p = new URLSearchParams({
    client_id: appKey, response_type: 'code', code_challenge: await challengeFor(verifier),
    code_challenge_method: 'S256', token_access_type: 'offline', state,
  });
  if (redirect) p.set('redirect_uri', redirectUri());
  return `${AUTH}?${p}`;
}

async function tokenRequest(params) {
  const r = await fetch(TOKEN, { method: 'POST', body: new URLSearchParams({ client_id: appKey, ...params }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `Dropbox sign-in failed (${r.status})`);
  return j;
}

async function storeTokens(j) {
  const t = {
    access: j.access_token,
    refresh: j.refresh_token || (await getMeta('dbxTokens'))?.refresh,
    expires: Date.now() + (j.expires_in || 14400) * 1000 - 60000,
    account: j.account_id || (await getMeta('dbxTokens'))?.account,
  };
  await setMeta('dbxTokens', t);
  return t;
}

// Finish sign-in with the code (from the redirect, or pasted by the person).
export async function finishSignIn(code, state) {
  const verifier = localStorage.getItem('dbx_verifier');
  if (!verifier) throw new Error('Sign-in expired. Please start again.');
  if (state && state !== localStorage.getItem('dbx_state')) throw new Error('Sign-in did not match. Please start again.');
  const params = { code: code.trim(), grant_type: 'authorization_code', code_verifier: verifier };
  if (localStorage.getItem('dbx_redirect') === '1') params.redirect_uri = redirectUri();
  const j = await tokenRequest(params);
  localStorage.removeItem('dbx_verifier'); localStorage.removeItem('dbx_state'); localStorage.removeItem('dbx_redirect');
  await storeTokens(j);
  try {
    const acct = await call('users/get_current_account', null);
    await setMeta('dbxAccount', { name: acct.name?.display_name, email: acct.email });
  } catch { /* not essential */ }
}

// Called on start-up: if Dropbox sent us back with ?code=..., finish signing in.
export async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return null;
  history.replaceState(null, '', location.pathname + location.hash);
  if (q.has('error')) return { error: q.get('error_description') || q.get('error') };
  try { await finishSignIn(q.get('code'), q.get('state')); return { ok: true }; }
  catch (e) { return { error: e.message }; }
}

export async function connected() { return !!(await getMeta('dbxTokens'))?.refresh; }
export async function account() { return getMeta('dbxAccount'); }

export async function signOut() {
  const t = await getMeta('dbxTokens');
  if (t?.access) { try { await fetch(API + 'auth/token/revoke', { method: 'POST', headers: { Authorization: `Bearer ${t.access}` } }); } catch { /* ignore */ } }
  await delMeta('dbxTokens'); await delMeta('dbxAccount'); await delMeta('lastSync'); await delMeta('remoteRev');
}

async function accessToken(force = false) {
  let t = await getMeta('dbxTokens');
  if (!t?.refresh) throw Object.assign(new Error('Not connected to Dropbox'), { code: 'not_connected' });
  if (force || !t.access || Date.now() > t.expires) {
    const j = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh });
    t = await storeTokens(j);
  }
  return t.access;
}

// Dropbox wants non-ASCII characters in this header escaped.
const argHeader = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

async function authed(doFetch) {
  let tok = await accessToken();
  let r = await doFetch(tok);
  if (r.status === 401) { tok = await accessToken(true); r = await doFetch(tok); }
  if (r.status === 429 || r.status >= 500) {
    const wait = Math.min(10, Number(r.headers.get('Retry-After')) || 2);
    await new Promise(res => setTimeout(res, wait * 1000));
    r = await doFetch(tok);
  }
  return r;
}

async function failure(r) {
  const text = await r.text().catch(() => '');
  let summary = text;
  try { summary = JSON.parse(text).error_summary || text; } catch { /* plain text */ }
  return Object.assign(new Error(`Dropbox: ${summary || r.status}`), { status: r.status, summary });
}

export async function call(endpoint, body) {
  const r = await authed(tok => fetch(API + endpoint, {
    method: 'POST',
    headers: body === null ? { Authorization: `Bearer ${tok}` } : { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: body === null ? undefined : JSON.stringify(body),
  }));
  if (!r.ok) throw await failure(r);
  return r.json();
}

// Returns { blob, meta } or null if the file does not exist.
export async function download(path) {
  const r = await authed(tok => fetch(CONTENT + 'files/download', {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Dropbox-API-Arg': argHeader({ path }) },
  }));
  if (r.status === 409) {
    const e = await failure(r);
    if (/not_found/.test(e.summary)) return null;
    throw e;
  }
  if (!r.ok) throw await failure(r);
  let meta = null;
  try { meta = JSON.parse(r.headers.get('Dropbox-API-Result')); } catch { /* header hidden */ }
  return { blob: await r.blob(), meta };
}

// A small JPEG made by Dropbox. Returns a Blob or null.
export async function thumbnailOf(path) {
  const arg = { resource: { '.tag': 'path', path }, format: 'jpeg', size: 'w640h480', mode: 'bestfit' };
  const r = await authed(tok => fetch(CONTENT + 'files/get_thumbnail_v2', {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Dropbox-API-Arg': argHeader(arg) },
  }));
  if (r.status === 409) return null;
  if (!r.ok) throw await failure(r);
  return r.blob();
}

export async function upload(path, blob, mode = 'overwrite') {
  const r = await authed(tok => fetch(CONTENT + 'files/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tok}`, 'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': argHeader({ path, mode, mute: true, autorename: false }),
    },
    body: blob,
  }));
  if (!r.ok) throw await failure(r);
  return r.json();
}

export async function metadata(path) {
  try { return await call('files/get_metadata', { path }); }
  catch (e) { if (e.status === 409 && /not_found/.test(e.summary)) return null; throw e; }
}

export async function del(path) {
  try { await call('files/delete_v2', { path }); }
  catch (e) { if (!(e.status === 409 && /not_found/.test(e.summary))) throw e; }
}
