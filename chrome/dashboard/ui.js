const NS = 'http://www.w3.org/2000/svg';
const P = {
  home: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10', star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  image: 'M3 3h18v18H3z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 21', video: 'M23 7l-7 5 7 5V7z M1 5h15v14H1z',
  message: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', pin: 'M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  chart: 'M18 20V10 M12 20V4 M6 20v-6', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35',
  folder: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z', award: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M8.21 13.89L7 23l5-3 5 3-1.21-9.12',
  archive: 'M21 8v13H3V8 M1 3h22v5H1z M10 12h4', download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3', upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12',
  gear: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6', info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-4 M12 8h.01',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 1v2 M12 21v2 M4.22 4.22l1.42 1.42 M18.36 18.36l1.42 1.42 M1 12h2 M21 12h2 M4.22 19.78l1.42-1.42 M18.36 5.64l1.42-1.42', moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z',
  menu: 'M3 12h18 M3 6h18 M3 18h18', x: 'M18 6L6 18 M6 6l12 12', plus: 'M12 5v14 M5 12h14',
  copy: 'M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  ext: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14L21 3', trash: 'M3 6h18 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6 M10 11v6 M14 11v6 M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
  tag: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z M7 7h.01', bookmark: 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z',
  heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0', edit: 'M12 20h9 M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  check: 'M20 6L9 17l-5-5', alert: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01', up: 'M18 15l-6-6-6 6', down: 'M6 9l6 6 6-6',
  filter: 'M22 3H2l8 9.46V19l4 2v-8.54L22 3z', grid: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z', list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01',
  coffee: 'M18 8h1a4 4 0 0 1 0 8h-1 M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z M6 1v3 M10 1v3 M14 1v3', book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  refresh: 'M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15'
};
export function icon(name, size = 18) {
  const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[name] || P.info); s.append(p); return s;
}
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v; else if (v === true) e.setAttribute(k, ''); else e.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
export const btn = (label, opts = {}) => h('button', { class: 'btn ' + (opts.cls || ''), type: 'button', onclick: opts.on, title: opts.title, 'aria-label': opts.aria || (opts.icon && !label ? opts.title : null), disabled: opts.disabled }, opts.icon ? icon(opts.icon, opts.size || 16) : null, label);
export function toast(msg, kind = 'ok', ms = 4000) {
  const t = h('div', { class: 'toast ' + (kind === 'err' ? 'err' : ''), role: kind === 'err' ? 'alert' : 'status' }, msg);
  document.getElementById('toasts').append(t); setTimeout(() => t.remove(), ms);
}
export function modal({ title, body, actions = [], wide = false }) {
  const prev = document.activeElement;
  const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); if (prev && prev.focus) prev.focus(); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const ov = h('div', { class: 'overlay', onmousedown: e => { if (e.target === ov) close(); } },
    h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', {}, h('h2', {}, title), btn('', { icon: 'x', title: 'Close', on: close, cls: 'ico' })),
      h('div', { class: 'body' }, body), actions.length ? h('footer', {}, actions) : null));
  document.body.append(ov); document.addEventListener('keydown', key, true);
  const f = ov.querySelector('input,textarea,select,.modal footer button,header button'); if (f) f.focus();
  return { close, el: ov };
}
export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false, typed = '' }) {
  return new Promise(res => {
    let input = null, done = false;
    const fin = v => { if (done) return; done = true; m.close(); res(v); };
    const ok = btn(confirmLabel, { cls: danger ? 'danger fill' : 'pri', on: () => fin(true), disabled: !!typed });
    if (typed) input = h('input', { type: 'text', 'aria-label': 'Type ' + typed + ' to confirm', oninput: () => { ok.disabled = input.value.trim() !== typed; } });
    const m = modal({ title, body: [h('p', { style: 'margin:0' }, message), typed ? h('label', { class: 'fld' }, `Type "${typed}" to confirm`, input) : null], actions: [btn('Cancel', { on: () => fin(false) }), ok] });
    m.el.addEventListener('mousedown', e => { if (e.target === m.el) fin(false); });
    const esc = e => { if (e.key === 'Escape') { document.removeEventListener('keydown', esc); fin(false); } }; document.addEventListener('keydown', esc);
  });
}
export const spinner = () => h('div', { class: 'boot', style: 'height:240px', role: 'status', 'aria-label': 'Loading' }, h('div', { class: 'spinner' }));
export function pager(total, page, size, onPage) {
  const pages = Math.max(1, Math.ceil(total / size)); if (pages <= 1) return h('div');
  const b = (l, p, dis, cur) => h('button', { class: 'btn sm' + (cur ? ' pri' : ''), type: 'button', disabled: dis, 'aria-current': cur ? 'page' : null, onclick: () => onPage(p) }, l);
  const nums = new Set([1, pages, page - 1, page, page + 1]); const out = []; let last = 0;
  for (const n of [...nums].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b)) { if (n - last > 1) out.push(h('span', {}, '…')); out.push(b(String(n), n, false, n === page)); last = n; }
  return h('nav', { class: 'pager', 'aria-label': 'Pagination' }, b('‹ Prev', page - 1, page <= 1), out, b('Next ›', page + 1, page >= pages), h('span', { class: 'small', style: 'color:var(--muted)' }, `${total.toLocaleString()} items`));
}
export function emptyState({ title, text, action }) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 220 110'); s.setAttribute('aria-hidden', 'true');
  const add = (t, a) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); s.append(e); };
  add('path', { d: 'M20 85 C60 20 90 100 120 55 S185 30 200 70', fill: 'none', stroke: 'var(--line)', 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' });
  add('circle', { cx: 20, cy: 85, r: 7, fill: 'var(--primary)' }); add('circle', { cx: 200, cy: 70, r: 7, fill: 'var(--park)' });
  add('path', { d: 'M120 55c0-12-12-20-12-30a12 12 0 0 1 24 0c0 10-12 18-12 30z', fill: 'var(--pin)' }); add('circle', { cx: 120, cy: 25, r: 4.5, fill: 'var(--surface)' });
  return h('div', { class: 'empty' }, s, h('h3', {}, title), text ? h('p', {}, text) : null, action || null);
}
export const fmtDate = (iso, approx) => iso ? (approx ? '≈ ' : '') + new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
export const stars = n => n ? h('span', { class: 'stars', title: n + ' / 5', 'aria-label': n + ' out of 5 stars' }, '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n))) : h('span', { class: 'small' }, '—');
export const chip = (t, cls = '') => h('span', { class: 'chip ' + cls }, t);
export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export async function copyText(text, msg = 'Copied to clipboard') {
  try { await navigator.clipboard.writeText(text); } catch { const t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  toast(msg);
}
export const field = (label, input, hint) => h('label', { class: 'fld' }, label, input, hint ? h('span', { class: 'hint' }, hint) : null);
export const select = (opts, value, on, attrs = {}) => h('select', { ...attrs, onchange: e => on(e.target.value) }, opts.map(([v, l]) => { const o = h('option', { value: v }, l); if (v === value) o.selected = true; return o; }));
export function tabs(items, active, onSel) { return h('div', { class: 'tabs', role: 'tablist' }, items.map(([k, l]) => h('button', { role: 'tab', type: 'button', class: k === active ? 'on' : '', 'aria-selected': k === active ? 'true' : 'false', onclick: () => onSel(k) }, l))); }
export const pct = (n, d) => d ? Math.round(n / d * 100) : 0;

export function promptDialog({ title, label = 'Name', value = '', confirmLabel = 'Save', max = 60 }) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; m.close(); res(v); };
    const i = h('input', { type: 'text', value, maxlength: max, 'aria-label': label, onkeydown: e => { if (e.key === 'Enter' && i.value.trim()) fin(i.value.trim()); } });
    const m = modal({ title, body: [field(label, i)], actions: [btn('Cancel', { on: () => fin(null) }), btn(confirmLabel, { cls: 'pri', on: () => { if (i.value.trim()) fin(i.value.trim()); } })] });
    m.el.addEventListener('mousedown', e => { if (e.target === m.el) fin(null); });
    const esc = e => { if (e.key === 'Escape') { document.removeEventListener('keydown', esc, true); fin(null); } }; document.addEventListener('keydown', esc, true);
  });
}
