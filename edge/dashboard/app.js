import { h, icon, btn, modal, toast, spinner, $ } from './ui.js';
import { state, reload, applyTheme, updateSettings } from './state.js';
import { clearCharts } from './charts.js';
import { renderOverview } from './overview.js';
import { renderManager, CONFIG } from './manager.js';
import { renderAnalytics } from './analytics.js';
import { renderSearch } from './search.js';
import { renderOrganizer } from './organizer.js';
import { renderGuides } from './guides.js';
import { renderBackup } from './backup.js';
import { renderSources } from './sources.js';
import { renderSettings, renderAbout } from './settings.js';

const NAV = [
  ['dashboard', 'Dashboard', 'home'], ['grp', 'Manage'],
  ['reviews', 'Reviews', 'star', 'review'], ['photos', 'Photos', 'image', 'photo'], ['videos', 'Videos', 'video', 'video'], ['answers', 'Q&A', 'message', 'answer'], ['places', 'Places', 'pin'],
  ['grp', 'Understand'], ['analytics', 'Analytics', 'chart'], ['search', 'Search', 'search'], ['guides', 'Local Guides', 'award'],
  ['grp', 'Keep safe'], ['organizer', 'Organizer', 'folder'], ['backup', 'Backup & Export', 'archive'], ['sources', 'Import & Capture', 'upload'],
  ['grp', 'App'], ['settings', 'Settings', 'gear'], ['about', 'About', 'info']
];
const ROUTES = {
  dashboard: (r) => renderOverview(r), reviews: (r, p) => renderManager(r, 'reviews', p), photos: (r, p) => renderManager(r, 'photos', p), videos: (r, p) => renderManager(r, 'videos', p),
  answers: (r, p) => renderManager(r, 'answers', p), places: (r, p) => renderManager(r, 'places', p), analytics: r => renderAnalytics(r), search: (r, p) => renderSearch(r, p),
  guides: r => renderGuides(r), organizer: (r, p) => renderOrganizer(r, p), backup: (r, p) => renderBackup(r, p), sources: r => renderSources(r), settings: r => renderSettings(r), about: r => renderAbout(r)
};
let current = 'dashboard', main, side, searchInput, token = 0;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, ''), [path, qs] = raw.split('?');
  const name = ROUTES[path] ? path : 'dashboard';
  return { name, params: new URLSearchParams(qs || '') };
}
async function route() {
  const { name, params } = parseHash(), my = ++token; current = name; clearCharts();
  side.querySelectorAll('.nav a').forEach(a => { a.classList.toggle('on', a.dataset.r === name); if (a.dataset.r === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  side.classList.remove('open');
  const view = h('div', {}); view.append(spinner()); main.replaceChildren(view);
  try { await ROUTES[name](view, params); if (my !== token) return; scrollTo(0, 0); document.title = 'MapContrib Pro – ' + (NAV.find(n => n[0] === name)?.[1] || ''); }
  catch (e) { console.error(e); view.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'err-box', role: 'alert' }, h('b', {}, 'Something went wrong showing this page. '), String(e.message || e), h('div', { style: 'margin-top:8px' }, btn('Try again', { on: route }))))); }
}
function counts() { const c = {}; for (const r of state.records) c[r.type] = (c[r.type] || 0) + 1; return c; }
function buildSide() {
  const c = counts();
  side = h('aside', { class: 'side', 'aria-label': 'Main navigation' }, h('div', { class: 'brand' }, h('img', { src: '../icons/icon48.png', alt: '' }), h('div', {}, h('b', {}, 'MapContrib Pro'), h('span', {}, 'Contributions manager'))),
    h('nav', { class: 'nav' }, NAV.map(([id, label, ic, type]) => id === 'grp' ? h('div', { class: 'grp' }, label) : h('a', { href: '#/' + id, 'data-r': id }, icon(ic, 17), label, type && c[type] ? h('span', { class: 'n' }, c[type].toLocaleString()) : (id === 'places' && (c.place || c.edit) ? h('span', { class: 'n' }, ((c.place || 0) + (c.edit || 0)).toLocaleString()) : null)))),
    h('div', { class: 'foot' }, h('a', { class: 'btn', href: 'https://bayhatter.github.io', target: '_blank', rel: 'noopener noreferrer', title: 'Support the developer' }, icon('coffee', 16), 'Support'), btn('Theme', { icon: 'moon', on: toggleTheme, title: 'Toggle light/dark (Shift+T)' })));
  return side;
}
async function toggleTheme() { const dark = document.documentElement.dataset.theme === 'dark'; await updateSettings({ theme: dark ? 'light' : 'dark' }); route(); }
function shortcuts() {
  modal({ title: 'Keyboard shortcuts', body: h('ul', { class: 'list' }, [['/', 'Focus search'], ['g d / r / p / s / a / o / b', 'Go to Dashboard / Reviews / Photos / Search / Analytics / Organizer / Backup'], ['Shift+T', 'Toggle theme'], ['?', 'This help']].map(([k, d]) => h('li', {}, h('span', { class: 'kbd' }, k), d))) });
}
let gPending = false;
function keys(e) {
  if (e.target.closest('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('.overlay')) return;
  if (e.key === '/') { e.preventDefault(); searchInput.focus(); }
  else if (e.key === '?') shortcuts();
  else if (e.key === 'T' && e.shiftKey) toggleTheme();
  else if (gPending) { const m = { d: 'dashboard', r: 'reviews', p: 'photos', s: 'search', a: 'analytics', o: 'organizer', b: 'backup' }[e.key]; gPending = false; if (m) location.hash = '#/' + m; }
  else if (e.key === 'g') { gPending = true; setTimeout(() => { gPending = false; }, 1200); }
}
async function init() {
  const app = $('#app');
  try { await reload(); } catch (e) { app.replaceChildren(h('div', { class: 'boot' }, h('div', { class: 'err-box', role: 'alert' }, 'MapContrib Pro could not open its local database: ' + e.message + '. Make sure the browser is not in a mode that blocks extension storage, then reload.'))); return; }
  applyTheme();
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
  searchInput = h('input', { type: 'search', placeholder: 'Search all contributions…  ( / )', 'aria-label': 'Search all contributions', onkeydown: e => { if (e.key === 'Enter' && searchInput.value.trim()) { location.hash = '#/search?q=' + encodeURIComponent(searchInput.value.trim()); searchInput.blur(); } } });
  main = h('main', { class: 'main-body', id: 'view' });
  const support = h('section', { class: 'support', 'aria-label': 'Support the developer' },
    h('a', { class: 'coffee', href: 'https://bayhatter.github.io', target: '_blank', rel: 'noopener noreferrer' }, icon('coffee', 26), 'Buy Me A Coffee'),
    h('p', {}, 'I am a solo developer, please support me so that I can keep this extension updated and develop more free extensions.'));
  const top = h('div', { class: 'top' }, btn('', { icon: 'menu', cls: 'menu-btn ico', title: 'Menu', on: () => side.classList.toggle('open') }), h('div', { class: 'search' }, icon('search', 16), searchInput),
    h('div', { class: 'grow' }), btn('Refresh', { icon: 'refresh', cls: 'sm', on: async () => { await reload(); applyTheme(); buildAndMount(); route(); toast('Refreshed'); } }));
  const wrap = h('div', { class: 'main' }, support, top, main);
  function buildAndMount() { const old = side; buildSide(); if (old) old.replaceWith(side); else app.replaceChildren(side, wrap); }
  buildAndMount();
  addEventListener('hashchange', route); addEventListener('keydown', keys);
  // keep sidebar counts fresh after data changes
  addEventListener('focus', async () => { await reload(); const o = side; buildSide(); o.replaceWith(side); side.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.r === current)); });
  addEventListener('error', e => toast('Unexpected error: ' + e.message, 'err'));
  addEventListener('unhandledrejection', e => toast('Unexpected error: ' + (e.reason && e.reason.message || e.reason), 'err'));
  await route();
}
init();
