import { h, btn, field, select, chip, tabs, toast, modal, confirmDialog, emptyState, fmtDate, debounce, promptDialog } from './ui.js';
import { state } from './state.js';
import * as db from '../shared/db.js';
import { TYPE_LABEL } from '../shared/records.js';
import { openDetail } from './detail.js';

export async function renderOrganizer(root, params) {
  let tab = params.get('tab') || 'collections';
  const TABS = [['collections', 'Collections'], ['folders', 'Folders'], ['tags', 'Tags'], ['saved', 'Favorites & bookmarks'], ['reminders', 'Reminders'], ['journal', 'Journal'], ['notes', 'Search notes']];
  const body = h('div', {});
  const recList = (list, empty) => list.length ? h('ul', { class: 'list' }, list.slice(0, 200).map(r => h('li', {}, chip(TYPE_LABEL[r.type]), h('a', { href: '#', style: 'flex:1', onclick: e => { e.preventDefault(); openDetail(r, { onChange: draw }); } }, r.title || r.text.slice(0, 60) || '(untitled)'), h('span', { class: 'small', style: 'color:var(--muted)' }, r.note ? r.note.slice(0, 60) : fmtDate(r.date))))) : h('p', { class: 'sub' }, empty);
  const nameDialog = (title, initial, label = 'Name') => promptDialog({ title, label, value: initial || '' });

  async function crud(store, noun, field2) {
    const items = (await db.getAll(store)).sort((a, b) => a.name.localeCompare(b.name));
    const count = it => state.records.filter(r => store === 'collections' ? r.collections.includes(it.id) : r.folder === it.name).length;
    return h('div', {}, h('div', { class: 'row sp' }, h('p', { class: 'sub', style: 'margin:0' }, store === 'collections' ? 'Collections group any mix of reviews, photos, videos, answers and places. Add records from their detail window or by bulk selection.' : 'Each record can sit in one folder. Choose a folder in a record\'s detail window.'), btn('New ' + noun, { icon: 'plus', cls: 'pri', on: async () => { const n = await nameDialog('New ' + noun); if (!n) return; await db.put(store, { id: db.uid(store[0] + '_'), name: n, createdAt: Date.now() }); draw(); } })),
      items.length ? h('div', { class: 'grid g3', style: 'margin-top:12px' }, items.map(it => h('div', { class: 'card' }, h('h3', {}, it.name), h('p', { class: 'small' }, count(it) + ' record(s)'), h('div', { class: 'row' },
        btn('Show records', { cls: 'sm', on: () => showRecs(it, store) }),
        btn('Rename', { cls: 'sm', on: async () => { const n = await nameDialog('Rename ' + noun, it.name); if (!n) return; if (store === 'folders') { const rs = state.records.filter(r => r.folder === it.name); rs.forEach(r => { r.folder = n; }); await db.putMany('records', rs); } await db.put(store, { ...it, name: n }); draw(); } }),
        btn('Delete', { cls: 'sm danger', on: async () => { if (!await confirmDialog({ title: `Delete ${noun}?`, message: 'Records are kept; only the grouping is removed.', confirmLabel: 'Delete', danger: true })) return; const rs = state.records.filter(r => store === 'collections' ? r.collections.includes(it.id) : r.folder === it.name); rs.forEach(r => { if (store === 'collections') r.collections = r.collections.filter(x => x !== it.id); else r.folder = ''; }); await db.putMany('records', rs); await db.del(store, it.id); draw(); } }))))) : emptyState({ title: `No ${noun}s yet`, text: `Create a ${noun} to start organizing.` }));
  }
  function showRecs(it, store) { const rs = state.records.filter(r => store === 'collections' ? r.collections.includes(it.id) : r.folder === it.name); const m = modal({ title: it.name, wide: true, body: [recList(rs, 'Nothing in here yet.')], actions: [btn('Close', { on: () => m.close() })] }); }

  async function tagsTab() {
    const m = new Map(); state.records.forEach(r => r.tags.forEach(t => m.set(t, (m.get(t) || 0) + 1)));
    const rows = [...m.entries()].sort((a, b) => b[1] - a[1]);
    if (!rows.length) return emptyState({ title: 'No tags yet', text: "Add tags in any record's detail window." });
    const rename = async t => {
      const x = await nameDialog('Rename tag', t, 'Tag'); if (!x) return;
      const rs = state.records.filter(r => r.tags.includes(t)); rs.forEach(r => { r.tags = [...new Set(r.tags.map(y => y === t ? x : y))]; });
      await db.putMany('records', rs); draw();
    };
    const remove = async (t, n) => {
      if (!await confirmDialog({ title: 'Remove tag from all records?', message: `"${t}" will be removed from ${n} record(s).`, confirmLabel: 'Remove tag', danger: true })) return;
      const rs = state.records.filter(r => r.tags.includes(t)); rs.forEach(r => { r.tags = r.tags.filter(y => y !== t); });
      await db.putMany('records', rs); draw();
    };
    const actions = (t, n) => h('div', { class: 'row' },
      h('a', { class: 'btn sm', href: '#/reviews?tag=' + encodeURIComponent(t) }, 'Reviews'),
      h('a', { class: 'btn sm', href: '#/search?q=' + encodeURIComponent(t) }, 'Search'),
      btn('Rename', { cls: 'sm', on: () => rename(t) }), btn('Delete', { cls: 'sm danger', on: () => remove(t, n) }));
    const trs = rows.map(([t, n]) => h('tr', {}, h('td', {}, chip('#' + t)), h('td', {}, n), h('td', {}, actions(t, n))));
    return h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Tag', 'Records', 'Actions'].map(x => h('th', {}, x)))), h('tbody', {}, trs)));
  }
  const saved = () => h('div', { class: 'grid g2' }, [['Favorites', r => r.fav, 'heart'], ['Bookmarks', r => r.bookmark, 'bookmark'], ['Places to revisit', r => r.revisit, 'pin']].map(([t, fn]) => h('div', { class: 'card' }, h('h3', {}, t), recList(state.records.filter(fn), 'Nothing marked yet.'))));

  async function reminders() {
    const items = (await db.getAll('reminders')).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
    const text = h('input', { type: 'text', placeholder: 'e.g. Re-check the opening hours of Cafe Luna', 'aria-label': 'Reminder text', style: 'flex:1;min-width:240px' }), due = h('input', { type: 'datetime-local', 'aria-label': 'Due date' });
    return h('div', {}, h('div', { class: 'row', style: 'margin-bottom:12px' }, text, due, btn('Add reminder', { icon: 'plus', cls: 'pri', on: async () => { if (!text.value.trim()) return toast('Write what you want to be reminded about.', 'err'); await db.put('reminders', { id: db.uid('m_'), text: text.value.trim().slice(0, 300), due: due.value ? new Date(due.value).toISOString() : '', done: false, notified: false, createdAt: Date.now() }); draw(); } })),
      state.settings.notifications ? null : h('p', { class: 'note' }, 'Desktop notifications are turned off in Settings, so due reminders will only be shown here.'),
      items.length ? h('ul', { class: 'list' }, items.map(r => h('li', {}, h('input', { type: 'checkbox', checked: r.done, 'aria-label': 'Done', onchange: async e => { await db.put('reminders', { ...r, done: e.target.checked }); draw(); } }), h('span', { style: 'flex:1;' + (r.done ? 'text-decoration:line-through;color:var(--muted)' : '') }, r.text), r.due ? chip(fmtDate(r.due) + ' ' + new Date(r.due).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), !r.done && Date.parse(r.due) < Date.now() ? 'bad' : '') : null, btn('', { icon: 'trash', cls: 'sm ico', title: 'Delete reminder', on: async () => { await db.del('reminders', r.id); draw(); } })))) : emptyState({ title: 'No reminders', text: 'Reminders are saved on this computer. A desktop notification appears when one is due while your browser is open.' }));
  }
  async function journal() {
    const items = (await db.getAll('journal')).sort((a, b) => b.at - a.at);
    const edit = e => { const t = h('input', { type: 'text', value: e?.title || '', 'aria-label': 'Title' }), b = h('textarea', { 'aria-label': 'Entry', style: 'min-height:200px' }); b.value = e?.body || ''; const m = modal({ title: e ? 'Edit entry' : 'New journal entry', wide: true, body: [field('Title', t), field('Entry', b)], actions: [btn('Cancel', { on: () => m.close() }), btn('Save', { cls: 'pri', on: async () => { await db.put('journal', { id: e?.id || db.uid('j_'), title: t.value.trim().slice(0, 120) || 'Untitled', body: b.value.slice(0, 20000), at: e?.at || Date.now(), updated: Date.now() }); m.close(); draw(); } })] }); };
    return h('div', {}, h('div', { class: 'row sp' }, h('p', { class: 'sub', style: 'margin:0' }, 'A private journal about your contribution habits, goals and ideas.'), btn('New entry', { icon: 'plus', cls: 'pri', on: () => edit() })),
      items.length ? h('div', { style: 'margin-top:12px', class: 'grid' }, items.map(j => h('div', { class: 'card' }, h('div', { class: 'row sp' }, h('h3', {}, j.title), h('span', { class: 'small' }, new Date(j.at).toLocaleDateString())), h('div', { class: 'clip', style: 'white-space:pre-wrap;-webkit-line-clamp:6' }, j.body), h('div', { class: 'row', style: 'margin-top:8px' }, btn('Edit', { cls: 'sm', on: () => edit(j) }), btn('Delete', { cls: 'sm danger', on: async () => { if (await confirmDialog({ title: 'Delete entry?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) { await db.del('journal', j.id); draw(); } } }))))) : emptyState({ title: 'Journal is empty', text: 'Write your first entry.' }));
  }
  async function notes() {
    const j = await db.getAll('journal'), rem = await db.getAll('reminders'), out = h('div', {});
    const go = q => { const toks = q.toLowerCase().split(/\s+/).filter(Boolean); if (!toks.length) return out.replaceChildren(h('p', { class: 'sub' }, 'Type to search your private notes, tags, journal and reminders.')); const has = s => toks.every(t => s.toLowerCase().includes(t));
      const rs = state.records.filter(r => has(r.note + ' ' + r.tags.join(' ') + ' ' + r.folder)), js = j.filter(x => has(x.title + ' ' + x.body)), ms = rem.filter(x => has(x.text));
      out.replaceChildren(h('h3', {}, `Records (${rs.length})`), recList(rs, 'No matching notes or tags.'), h('h3', {}, `Journal (${js.length})`), js.length ? h('ul', { class: 'list' }, js.map(x => h('li', {}, h('b', {}, x.title), h('span', { class: 'small' }, x.body.slice(0, 100))))) : h('p', { class: 'sub' }, 'None.'), h('h3', {}, `Reminders (${ms.length})`), ms.length ? h('ul', { class: 'list' }, ms.map(x => h('li', {}, x.text))) : h('p', { class: 'sub' }, 'None.')); };
    const d = debounce(go, 150); go('');
    return h('div', {}, h('input', { type: 'search', placeholder: 'Search notes, tags, journal, reminders…', 'aria-label': 'Search notes', style: 'width:100%;max-width:520px;margin-bottom:12px', oninput: e => d(e.target.value) }), out);
  }
  async function draw() {
    body.replaceChildren(await ({ collections: () => crud('collections', 'collection'), folders: () => crud('folders', 'folder'), tags: tagsTab, saved: async () => saved(), reminders, journal, notes }[tab])());
    head.replaceChildren(tabs(TABS, tab, k => { tab = k; draw(); }));
  }
  const head = h('div', {});
  root.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Personal Organizer'), h('p', { class: 'sub' }, 'Folders, collections, tags, notes, reminders and a journal. All private and stored only on this computer.'), head, body));
  await draw();
}
