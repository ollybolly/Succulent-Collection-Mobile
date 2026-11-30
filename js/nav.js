// Top bar, tabs and hash routes.
import { $, $$, esc } from './ui.js';

export function go(hash, replace = false) {
  if (replace) { history.replaceState(null, '', '#' + hash); window.dispatchEvent(new HashChangeEvent('hashchange')); }
  else location.hash = hash;
}

export function top({ title = '', back = null, action = '', tab = null }) {
  $('#title').innerHTML = esc(title);
  document.title = title ? `${title} · Succulents` : 'Succulent Collection';
  const b = $('#backBtn');
  b.hidden = !back;
  b.onclick = back ? () => go(back) : null;
  $('#topAction').innerHTML = action;
  if (tab) for (const a of $$('.tabbar a')) a.classList.toggle('on', a.dataset.tab === tab);
}
