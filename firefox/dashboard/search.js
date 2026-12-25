import { h, btn, field, select, chip, stars, fmtDate, pager, emptyState, debounce, toast, modal, confirmDialog } from './ui.js';
import { state } from './state.js';
import * as db from '../shared/db.js';
import { TYPES, TYPE_PLURAL, TYPE_LABEL, findDuplicates } from '../shared/records.js';
import { matches, sortRecords } from '../shared/query.js';
import { openDetail } from './detail.js';
import { exportRecords, FORMATS } from './exporting.js';

export async function renderSearch(root, params) {
  const f = { q: params.get('q') || '', types: [], from: '', to: '', ratingMin: '', ratingMax: '', category: '', location: '', tag: '', flag: '', status: '', fav: false, sort: 'relevance' };
  let page = 1, list = [];
  const results = h('div', {}), side = h('div', {}), dups = findDuplicates(state.records);
  const loadSide = async () => {
    const all = await db.getAll('searches'), saved = all.filter(s => s.kind === 'saved'), hist = all.filter(s => s.kind === 'history').sort((a, b) => b.at - a.at).slice(0, 10);
    const apply = c => { Object.assign(f, { q: '', types: [], from: '', to: '', ratingMin: '', ratingMax: '', category: '', location: '', tag: '', flag: '', status: '', fav: false }, c.criteria); build(); run(false); };
    side.replaceChildren(h('div', { class: 'card' }, h('h3', {}, 'Saved searches'), saved.length ? h('ul', { class: 'list' }, saved.map(s => h('li', {}, h('a', { href: '#', style: 'flex:1', onclick: e => { e.preventDefault(); apply(s); } }, s.name), btn('', { icon: 'trash', cls: 'sm ico', title: 'Delete saved search', on: async () => { await db.del('searches', s.id); loadSide(); } })))) : h('p', { class: 'small' }, 'None yet. Set filters, then choose "Save this search".')),
      h('div', { class: 'card', style: 'margin-top:12px' }, h('h3', {}, 'Search history'), hist.length ? h('ul', { class: 'list' }, hist.map(s => h('li', {}, h('a', { href: '#', onclick: e => { e.preventDefault(); apply(s); } }, s.name)))) : h('p', { class: 'small' }, 'Your recent searches appear here.'),
        hist.length ? btn('Clear history', { cls: 'sm', on: async () => { await db.delMany('searches', all.filter(s => s.kind === 'history').map(s => s.id)); loadSide(); } }) : null));
  };
  const crit = () => Object.fromEntries(Object.entries(f).filter(([k, v]) => k !== 'sort' && v && (!Array.isArray(v) || v.length)));
  async function run(record = true) {
    const c = { dups, outdatedMonths: state.settings.outdatedMonths };
    list = sortRecords(state.records.filter(r => matches(r, f, c)), f.sort, f.q); page = 1; draw();
    const cr = crit();
    if (record && Object.keys(cr).length) { const name = f.q || Object.keys(cr).join(', '), old = (await db.getAll('searches')).filter(s => s.kind === 'history'); const same = old.find(s => JSON.stringify(s.criteria) === JSON.stringify(cr)); if (same) await db.del('searches', same.id); await db.put('searches', { id: db.uid('h_'), kind: 'history', name: name.slice(0, 60), criteria: cr, at: Date.now() }); const keep = old.sort((a, b) => b.at - a.at).slice(30); if (keep.length) await db.delMany('searches', keep.map(s => s.id)); loadSide(); }
  }
  function draw() {
    const size = state.settings.pageSize, items = list.slice((page - 1) * size, page * size);
    const anyFilter = Object.keys(crit()).length;
    results.replaceChildren(h('div', { class: 'row sp', style: 'margin-bottom:8px' }, h('b', {}, anyFilter ? `${list.length.toLocaleString()} result(s)` : 'Enter a search or choose filters'),
      h('div', { class: 'row' }, select([['', 'Export results…'], ...FORMATS], '', v => { if (v) exportRecords(list, v, 'search', 'Search results'); }))),
      !anyFilter ? emptyState({ title: 'Search everything', text: 'Reviews, photos, videos, answers, added places, edits, notes and tags are all searchable from here.' }) :
      !items.length ? emptyState({ title: 'No matches', text: 'Try fewer filters or different words.' }) :
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Type', 'Business', 'Details', 'Date'].map(x => h('th', {}, x)))), h('tbody', {}, items.map(r => h('tr', { style: 'cursor:pointer', tabindex: 0, onclick: () => openDetail(r, { onChange: draw }), onkeydown: e => { if (e.key === 'Enter') openDetail(r, { onChange: draw }); } },
        h('td', {}, chip(TYPE_LABEL[r.type])), h('td', {}, h('b', {}, r.title || '(untitled)'), r.address ? h('div', { class: 'small' }, r.address) : null), h('td', { class: 'txt' }, r.rating ? stars(r.rating) : null, h('div', { class: 'clip' }, r.text || r.question || ''), r.tags.map(t => chip('#' + t))), h('td', {}, fmtDate(r.date, r.dateApprox))))))),
      pager(list.length, page, size, p => { page = p; draw(); }));
  }
  const form = h('div', {});
  function build() {
    const upd = (k, v) => { f[k] = v; };
    const tagsAll = [...new Set(state.records.flatMap(r => r.tags))].sort(), cats = [...new Set(state.records.map(r => r.category).filter(Boolean))].sort();
    form.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'filters' },
      field('Search text', h('input', { type: 'search', value: f.q, placeholder: 'Business, text, tags, notes…', style: 'min-width:240px', oninput: e => upd('q', e.target.value), onkeydown: e => { if (e.key === 'Enter') run(); } })),
      field('Location contains', h('input', { type: 'text', value: f.location, oninput: e => upd('location', e.target.value) })),
      field('Category contains', h('input', { type: 'text', value: f.category, list: 'cat-list', oninput: e => upd('category', e.target.value) })), h('datalist', { id: 'cat-list' }, cats.map(c => h('option', { value: c }))),
      field('From', h('input', { type: 'date', value: f.from, onchange: e => upd('from', e.target.value) })), field('To', h('input', { type: 'date', value: f.to, onchange: e => upd('to', e.target.value) })),
      field('Min stars', select([['', 'Any'], ...[1, 2, 3, 4, 5].map(n => [String(n), String(n)])], f.ratingMin, v => upd('ratingMin', v))), field('Max stars', select([['', 'Any'], ...[1, 2, 3, 4, 5].map(n => [String(n), String(n)])], f.ratingMax, v => upd('ratingMax', v))),
      field('Tag', select([['', 'Any'], ...tagsAll.map(t => [t, t])], f.tag, v => upd('tag', v))), field('Status', select([['', 'Any'], ['approved', 'Approved'], ['pending', 'Pending'], ['rejected', 'Rejected']], f.status, v => upd('status', v))),
      field('Flag', select([['', 'None'], ['notext', 'Review without text'], ['outdated', 'Outdated'], ['nolocation', 'No location'], ['duplicate', 'Possible duplicate'], ['edited', 'Has edit history']], f.flag, v => upd('flag', v))),
      field('Sort by', select([['relevance', 'Relevance'], ['newest', 'Newest'], ['oldest', 'Oldest'], ['name', 'Name'], ['high', 'Rating high'], ['low', 'Rating low']], f.sort, v => upd('sort', v)))),
      h('div', { class: 'row', style: 'margin-bottom:10px' }, h('b', {}, 'Types:'), TYPES.map(t => h('label', { style: 'display:flex;gap:5px;align-items:center' }, h('input', { type: 'checkbox', checked: f.types.includes(t), onchange: e => { f.types = e.target.checked ? [...f.types, t] : f.types.filter(x => x !== t); } }), TYPE_PLURAL[t])), h('label', { style: 'display:flex;gap:5px;align-items:center' }, h('input', { type: 'checkbox', checked: f.fav, onchange: e => { f.fav = e.target.checked; } }), 'Favorites only')),
      h('div', { class: 'row' }, btn('Search', { cls: 'pri', icon: 'search', on: () => run() }), btn('Clear', { on: () => { Object.assign(f, { q: '', types: [], from: '', to: '', ratingMin: '', ratingMax: '', category: '', location: '', tag: '', flag: '', status: '', fav: false }); build(); run(false); } }),
        btn('Save this search', { icon: 'bookmark', on: () => { const cr = crit(); if (!Object.keys(cr).length) return toast('Set some filters first.', 'err'); const inp = h('input', { type: 'text', value: f.q || 'My search', 'aria-label': 'Name' }); const m = modal({ title: 'Save this search', body: [field('Name', inp)], actions: [btn('Cancel', { on: () => m.close() }), btn('Save', { cls: 'pri', on: async () => { await db.put('searches', { id: db.uid('s_'), kind: 'saved', name: inp.value.trim().slice(0, 60) || 'Search', criteria: cr, at: Date.now() }); m.close(); toast('Search saved'); loadSide(); } })] }); } }))));
  }
  root.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Search'), h('p', { class: 'sub' }, 'One search across every kind of contribution, with combined filters, saved searches and history.'), h('div', { class: 'grid', style: 'grid-template-columns:minmax(0,1fr) 280px;align-items:start' }, h('div', {}, form, h('div', { style: 'height:12px' }), results), side)));
  build(); await loadSide(); if (f.q) run(); else draw();
}
