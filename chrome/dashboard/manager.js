import { h, icon, btn, toast, confirmDialog, copyText, field, select, chip, stars, fmtDate, pager, emptyState, debounce, modal, promptDialog } from './ui.js';
import { state } from './state.js';
import * as db from '../shared/db.js';
import { TYPE_LABEL, findDuplicates, hasLocation, mapsLink, isGoogleMedia } from '../shared/records.js';
import { matches, sortRecords } from '../shared/query.js';
import { openDetail, openRecordForm, detailsText, downloadOriginal } from './detail.js';
import { exportRecords, FORMATS } from './exporting.js';

export const CONFIG = {
  reviews: { types: ['review'], title: 'Review Manager', sub: 'Search, tag, annotate and export your published reviews.', view: 'table' },
  photos: { types: ['photo'], title: 'Photo Manager', sub: 'Browse the photo contributions this extension has on record. Photo files stay on Google; this stores links and metadata.', view: 'gallery' },
  videos: { types: ['video'], title: 'Video Manager', sub: 'Organize the video contributions you have imported or captured.', view: 'gallery' },
  answers: { types: ['answer'], title: 'Questions & Answers', sub: 'Your answers to questions about places.', view: 'table' },
  places: { types: ['place', 'edit'], title: 'Place Contributions', sub: 'Places you added and edits you suggested. Approval status is shown only when your data includes it.', view: 'table' }
};
const SORTS = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['name', 'Name A–Z'], ['high', 'Rating high–low'], ['low', 'Rating low–high']];

export async function renderManager(root, key, params) {
  const cfg = CONFIG[key], isMedia = key === 'photos' || key === 'videos';
  const [cols, folders] = await Promise.all([db.getAll('collections'), db.getAll('folders')]);
  const f = { q: params.get('q') || '', from: '', to: '', rating: '', category: '', status: '', editKind: '', tag: params.get('tag') || '', collection: params.get('collection') || '', flag: '', fav: false, sort: 'newest', types: cfg.types, folder: '' };
  let page = 1, view = cfg.view; const sel = new Set(); let dups = new Map(), list = [];
  const outdated = state.settings.outdatedMonths;
  const body = h('div', {}), stats = h('div', { class: 'row', style: 'margin-bottom:12px' }), bulk = h('div', {});
  const base = () => state.records.filter(r => cfg.types.includes(r.type));
  const categories = () => [...new Set(base().map(r => r.category).filter(Boolean))].sort();
  const tags = () => [...new Set(base().flatMap(r => r.tags))].sort();

  function compute() {
    const all = base(); dups = findDuplicates(all);
    list = sortRecords(all.filter(r => matches(r, f, { dups, outdatedMonths: outdated })), f.sort, f.q);
    const n = all.length, dated = all.filter(r => r.date);
    stats.replaceChildren(chip(`${n.toLocaleString()} total`, 'info'), chip(`${list.length.toLocaleString()} shown`),
      key === 'reviews' ? [chip(`${all.filter(r => r.text).length} with text`), chip(`${all.filter(r => !r.text).length} without text`, 'warn'), chip(`avg ${(all.filter(r => r.rating).reduce((s, r) => s + r.rating, 0) / (all.filter(r => r.rating).length || 1)).toFixed(2)} ★`)] : null,
      isMedia ? [chip(`${all.filter(r => !hasLocation(r)).length} without location`, 'warn'), chip(`${all.filter(r => dups.has(r.id)).length} possible duplicates`, 'warn')] : null,
      key === 'places' ? [chip(`${all.filter(r => r.type === 'place').length} added`), chip(`${all.filter(r => r.status === 'approved').length} approved`, 'ok'), chip(`${all.filter(r => r.status === 'pending').length} pending`, 'warn'), chip(`${all.filter(r => r.status === 'rejected').length} rejected`, 'bad')] : null,
      dated.length ? chip(`${fmtDate(dated.map(r => r.date).sort()[0])} → ${fmtDate(dated.map(r => r.date).sort().pop())}`) : null);
  }
  function flagsFor(r) {
    const out = [];
    if (r.type === 'review' && !r.text) out.push(chip('No text', 'warn'));
    if (r.date && Date.parse(r.date) < Date.now() - outdated * 2629800000 && (r.type === 'review')) out.push(chip('Older than ' + outdated + ' mo', 'warn'));
    if (r.history && r.history.length) out.push(chip('Edited ×' + r.history.length, 'info'));
    if (dups.has(r.id)) out.push(chip('Possible duplicate', 'warn'));
    if (isMedia && !hasLocation(r)) out.push(chip('No location', 'warn'));
    if (r.fav) out.push(chip('♥', 'bad')); if (r.bookmark) out.push(chip('Bookmarked', 'ok'));
    r.tags.slice(0, 3).forEach(t => out.push(chip('#' + t)));
    return out;
  }
  const open = r => openDetail(r, { onChange: () => { compute(); draw(); } });
  const check = r => h('input', { type: 'checkbox', checked: sel.has(r.id), 'aria-label': 'Select ' + (r.title || 'record'), onchange: e => { e.target.checked ? sel.add(r.id) : sel.delete(r.id); drawBulk(); } });
  const rowActions = r => h('div', { class: 'row', style: 'gap:4px;flex-wrap:nowrap' }, btn('', { icon: 'edit', title: 'Details & notes', cls: 'sm ico', on: () => open(r) }),
    r.text ? btn('', { icon: 'copy', title: 'Copy text', cls: 'sm ico', on: () => copyText(r.text) }) : null,
    mapsLink(r) ? h('a', { class: 'btn sm ico', href: mapsLink(r), target: '_blank', rel: 'noopener noreferrer', title: 'Open in Google Maps', 'aria-label': 'Open in Google Maps' }, icon('ext', 15)) : null);
  const place = r => h('div', {}, h('b', {}, r.title || '(untitled)'), r.address ? h('div', { class: 'small' }, r.address) : null, r.category ? chip(r.category) : null);

  function table(items) {
    const heads = { reviews: ['Business', 'Rating', 'Review', 'Date', 'Flags'], answers: ['Business', 'Question', 'Answer', 'Date', 'Flags'], places: ['Place', 'Kind', 'Status', 'Date', 'Flags'], photos: ['', 'Business / location', 'Date', 'Flags'], videos: ['', 'Business / location', 'Date', 'Flags'] }[key];
    const cells = r => ({
      reviews: [h('td', {}, place(r)), h('td', {}, stars(r.rating)), h('td', { class: 'txt' }, r.text ? h('div', { class: 'clip' }, r.text) : chip('No text', 'warn')), h('td', {}, fmtDate(r.date, r.dateApprox)), h('td', {}, flagsFor(r))],
      answers: [h('td', {}, place(r)), h('td', { class: 'txt' }, h('div', { class: 'clip' }, r.question || '—')), h('td', { class: 'txt' }, h('div', { class: 'clip' }, r.text || '—')), h('td', {}, fmtDate(r.date, r.dateApprox)), h('td', {}, flagsFor(r))],
      places: [h('td', {}, place(r)), h('td', {}, chip(r.type === 'place' ? 'Added' : 'Edit'), r.editKind ? chip(r.editKind) : null), h('td', {}, r.status === 'unknown' ? h('span', { class: 'small' }, 'Not available') : chip(r.status, r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn')), h('td', {}, fmtDate(r.date, r.dateApprox)), h('td', {}, flagsFor(r))],
      photos: [h('td', {}, r.thumb || r.mediaUrl ? h('img', { src: r.thumb || r.mediaUrl, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', width: 56, height: 42, style: 'object-fit:cover;border-radius:6px' }) : null), h('td', {}, place(r)), h('td', {}, fmtDate(r.date, r.dateApprox)), h('td', {}, flagsFor(r))],
    }[key === 'videos' ? 'photos' : key]);
    const all = h('input', { type: 'checkbox', 'aria-label': 'Select all on this page', checked: items.length && items.every(r => sel.has(r.id)), onchange: e => { items.forEach(r => e.target.checked ? sel.add(r.id) : sel.delete(r.id)); draw(); } });
    return h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, all), heads.map(x => h('th', {}, x)), h('th', {}, 'Actions'))),
      h('tbody', {}, items.map(r => h('tr', {}, h('td', {}, check(r)), cells(r), h('td', {}, rowActions(r)))))));
  }
  function gallery(items) {
    return h('div', { class: 'gallery' }, items.map(r => h('div', { class: 'tile' }, h('button', { class: 'im', type: 'button', style: 'border:0;padding:0;cursor:pointer;width:100%', onclick: () => open(r), 'aria-label': 'Open ' + (r.title || 'item') },
      r.thumb || r.mediaUrl ? h('img', { src: r.thumb || r.mediaUrl, alt: r.title || 'Contribution', loading: 'lazy', referrerpolicy: 'no-referrer' }) : icon(key === 'videos' ? 'video' : 'image', 32)),
      h('div', { class: 't' }, h('label', { style: 'display:flex;gap:6px;align-items:center' }, check(r), h('b', { class: 'clip', style: '-webkit-line-clamp:1' }, r.title || '(no place)')), h('div', { class: 'small' }, fmtDate(r.date, r.dateApprox)), flagsFor(r)))));
  }
  function drawBulk() {
    if (!sel.size) return bulk.replaceChildren();
    const chosen = () => state.records.filter(r => sel.has(r.id));
    bulk.replaceChildren(h('div', { class: 'bulk' }, h('b', {}, sel.size + ' selected'),
      btn('Export CSV', { icon: 'download', on: () => exportRecords(chosen(), 'csv', 'selection') }), btn('Export JSON', { on: () => exportRecords(chosen(), 'json', 'selection') }),
      btn('Add tag', { icon: 'tag', on: async () => { const t = await promptDialog({ title: 'Add tag', label: 'Tag to add to the selected records', max: 40, confirmLabel: 'Add tag' }); if (!t) return; chosen().forEach(r => { if (!r.tags.includes(t)) r.tags.push(t); }); await db.putMany('records', chosen()); toast('Tag added'); compute(); draw(); } }),
      cols.length ? btn('Add to collection', { icon: 'folder', on: () => pickCollection() }) : null,
      btn('Favorite', { icon: 'heart', on: async () => { chosen().forEach(r => { r.fav = true; }); await db.putMany('records', chosen()); compute(); draw(); } }),
      isMedia ? btn('Download originals', { icon: 'download', on: async () => { const ph = chosen().filter(r => isGoogleMedia(r.mediaUrl)); if (!ph.length) return toast('None of the selected items has a downloadable original.', 'err'); if (!await confirmDialog({ title: 'Download originals?', message: `Your browser will ask where to save ${ph.length} file(s), one at a time.`, confirmLabel: 'Start' })) return; for (const r of ph.slice(0, 50)) await downloadOriginal(r); } }) : null,
      btn('Remove locally', { icon: 'trash', on: async () => { if (!await confirmDialog({ title: 'Remove selected records?', message: `Removes ${sel.size} record(s) from MapContrib Pro on this computer. Google Maps is not changed.`, confirmLabel: 'Remove', danger: true })) return; const ids = [...sel]; await db.delMany('records', ids); state.records = state.records.filter(r => !sel.has(r.id)); sel.clear(); compute(); draw(); toast('Removed locally'); } }),
      btn('Clear', { on: () => { sel.clear(); draw(); } })));
  }
  function pickCollection() {
    const m = modal({ title: 'Add to collection', body: cols.map(c => btn(c.name, { on: async () => { const rs = state.records.filter(r => sel.has(r.id)); rs.forEach(r => { if (!r.collections.includes(c.id)) r.collections.push(c.id); }); await db.putMany('records', rs); m.close(); toast('Added to ' + c.name); } })) });
  }
  function draw() {
    const size = state.settings.pageSize, pages = Math.max(1, Math.ceil(list.length / size)); page = Math.min(page, pages);
    const items = list.slice((page - 1) * size, page * size);
    body.replaceChildren(!items.length ? emptyState({ title: base().length ? 'No matches' : 'Nothing here yet', text: base().length ? 'Try clearing a filter.' : 'Import your Google Takeout export, capture from your contributions page, or add a record manually.', action: base().length ? null : h('a', { class: 'btn pri', href: '#/sources' }, 'Add data') }) : (view === 'gallery' ? gallery(items) : table(items)),
      pager(list.length, page, size, p => { page = p; draw(); scrollTo(0, 0); }));
    drawBulk();
  }
  const upd = (k, v) => { f[k] = v; page = 1; compute(); draw(); };
  const dq = debounce(v => upd('q', v), 200);
  const filters = h('div', { class: 'filters' },
    field('Search', h('input', { type: 'search', placeholder: 'Business, text, notes…', value: f.q, oninput: e => dq(e.target.value), style: 'min-width:200px' })),
    field('From', h('input', { type: 'date', onchange: e => upd('from', e.target.value) })), field('To', h('input', { type: 'date', onchange: e => upd('to', e.target.value) })),
    key === 'reviews' ? field('Stars', select([['', 'Any'], ...[5, 4, 3, 2, 1].map(n => [String(n), n + ' ★'])], '', v => upd('rating', v))) : null,
    field('Category', select([['', 'All'], ...categories().map(c => [c, c])], '', v => upd('category', v))),
    key === 'places' ? [field('Status', select([['', 'Any'], ['approved', 'Approved'], ['pending', 'Pending'], ['rejected', 'Rejected']], '', v => upd('status', v))), field('Edit kind', select([['', 'Any'], ['address', 'Address'], ['hours', 'Opening hours'], ['contact', 'Contact info'], ['category', 'Category'], ['name', 'Name'], ['other', 'Other']], '', v => upd('editKind', v))), field('Show', select([['', 'Added + edits'], ['place', 'Added only'], ['edit', 'Edits only']], '', v => { f.types = v ? [v] : cfg.types; upd('x', 0); }))] : null,
    field('Tag', select([['', 'Any'], ...tags().map(t => [t, t])], f.tag, v => upd('tag', v))),
    field('Collection', select([['', 'Any'], ...cols.map(c => [c.id, c.name])], f.collection, v => upd('collection', v))),
    field('Folder', select([['', 'Any'], ...folders.map(x => [x.name, x.name])], '', v => upd('folder', v))),
    field('Quick filter', select([['', 'None'], ...(key === 'reviews' ? [['notext', 'Without text'], ['outdated', 'Older than ' + outdated + ' months'], ['edited', 'Edited reviews']] : []), ...(isMedia ? [['nolocation', 'No location info']] : []), ['duplicate', 'Possible duplicates'], ['undated', 'No date']], '', v => upd('flag', v))),
    field('Sort', select(SORTS.filter(s => key === 'reviews' || !['high', 'low'].includes(s[0])), 'newest', v => upd('sort', v))),
    h('label', { style: 'display:flex;gap:6px;align-items:center;padding-bottom:8px' }, h('input', { type: 'checkbox', onchange: e => upd('fav', e.target.checked) }), 'Favorites'));
  const exportSel = select([['', 'Export filtered…'], ...FORMATS], '', v => { if (v) exportRecords(list, v, key, cfg.title); });
  const toggle = isMedia ? btn(view === 'gallery' ? 'Table view' : 'Gallery view', { icon: view === 'gallery' ? 'list' : 'grid', on: e => { view = view === 'gallery' ? 'table' : 'gallery'; e.currentTarget.lastChild.textContent = view === 'gallery' ? 'Table view' : 'Gallery view'; draw(); } }) : null;
  root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'row sp' }, h('div', {}, h('h1', {}, cfg.title), h('p', { class: 'sub' }, cfg.sub)),
    h('div', { class: 'row' }, toggle, exportSel, btn('Add manually', { icon: 'plus', on: () => openRecordForm(cfg.types[0], { onChange: () => { compute(); draw(); } }) }))), stats, filters, body, bulk));
  compute(); draw();
}
