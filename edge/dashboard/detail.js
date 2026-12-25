import { h, icon, btn, modal, toast, confirmDialog, copyText, field, select, chip, stars, fmtDate } from './ui.js';
import { state } from './state.js';
import * as db from '../shared/db.js';
import { TYPES, TYPE_LABEL, mapsLink, originalUrl, isGoogleMedia, normalizeRecord, upsertRecords, STATUSES, EDIT_KINDS } from '../shared/records.js';

export const detailsText = r => [r.title, r.address, r.category && 'Category: ' + r.category, mapsLink(r)].filter(Boolean).join('\n');
export async function downloadOriginal(r) {
  const url = originalUrl(r.mediaUrl);
  if (!url) return toast('No media link is stored for this item.', 'err');
  try {
    if (chrome.downloads && chrome.downloads.download) await chrome.downloads.download({ url, saveAs: true });
    else window.open(url, '_blank', 'noopener');
  } catch (e) { window.open(url, '_blank', 'noopener'); }
}

export async function openDetail(rec, { onChange } = {}) {
  const [cols, folders] = await Promise.all([db.getAll('collections'), db.getAll('folders')]);
  const d = { tags: [...rec.tags], note: rec.note, fav: rec.fav, bookmark: rec.bookmark, revisit: rec.revisit, collections: [...rec.collections], folder: rec.folder };
  const tagBox = h('div', {});
  const known = [...new Set(state.records.flatMap(r => r.tags))];
  const renderTags = () => tagBox.replaceChildren(...d.tags.map(t => h('button', { class: 'chip info', type: 'button', title: 'Remove tag', onclick: () => { d.tags = d.tags.filter(x => x !== t); renderTags(); } }, t + ' ×')));
  const tagIn = h('input', { type: 'text', list: 'tag-suggest', placeholder: 'Add a tag and press Enter', 'aria-label': 'Add tag', onkeydown: e => { if ((e.key === 'Enter' || e.key === ',') && tagIn.value.trim()) { e.preventDefault(); const t = tagIn.value.trim().replace(/,/g, '').slice(0, 40); if (!d.tags.includes(t)) d.tags.push(t); tagIn.value = ''; renderTags(); } } });
  renderTags();
  const kv = [['Type', TYPE_LABEL[rec.type]], ['Business', rec.title || '—'], ['Address', rec.address || '—'], ['Category', rec.category || '—'], ['Date', fmtDate(rec.date, rec.dateApprox)]];
  if (rec.rating) kv.push(['Rating', stars(rec.rating)]);
  if (rec.question) kv.push(['Question', rec.question]);
  if (rec.type === 'place' || rec.type === 'edit') kv.push(['Status', rec.status === 'unknown' ? 'Not available' : rec.status], ['Edit kind', rec.editKind || '—']);
  kv.push(['Data source', { import: 'Imported file', page: 'Captured from page', manual: 'Added manually', backup: 'Backup' }[rec.source] || rec.source]);
  const media = (rec.mediaUrl || rec.thumb) && rec.type !== 'review' ? h('img', { src: rec.thumb || rec.mediaUrl, alt: rec.title || 'Contribution', referrerpolicy: 'no-referrer', style: 'max-width:100%;max-height:300px;border-radius:10px;align-self:center' }) : null;
  const colChecks = cols.length ? cols.map(c => h('label', { style: 'display:flex;gap:6px;align-items:center' }, h('input', { type: 'checkbox', checked: d.collections.includes(c.id), onchange: e => { d.collections = e.target.checked ? [...d.collections, c.id] : d.collections.filter(x => x !== c.id); } }), c.name)) : [h('span', { class: 'small', style: 'color:var(--muted)' }, 'No collections yet – create them in Organizer.')];
  const flag = (k, l) => h('label', { style: 'display:flex;gap:6px;align-items:center' }, h('input', { type: 'checkbox', checked: d[k], onchange: e => { d[k] = e.target.checked; } }), l);
  const hist = rec.history && rec.history.length ? h('div', {}, h('b', {}, 'Edit history seen by this extension'), h('ul', { class: 'list' }, [...rec.history].reverse().map(x => h('li', {}, h('span', { class: 'small' }, new Date(x.at).toLocaleString()), x.rating ? stars(x.rating) : null, h('span', {}, x.status && x.status !== 'unknown' ? '[' + x.status + '] ' : '', x.text || '(no text)'))))) : null;
  const note = h('textarea', { 'aria-label': 'Private note', placeholder: 'Private note (stored only on this computer)', oninput: e => { d.note = e.target.value; } }); note.value = d.note;
  const folderSel = select([['', 'No folder'], ...folders.map(f => [f.name, f.name])], d.folder, v => { d.folder = v; });
  const body = [media, h('dl', { class: 'kv' }, kv.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    rec.text ? h('div', { class: 'note', style: 'white-space:pre-wrap' }, rec.text) : (rec.type === 'review' ? chip('Review has no text', 'warn') : null), hist,
    h('hr', { style: 'width:100%;border:0;border-top:1px solid var(--line)' }), h('b', {}, 'Personal organization'),
    h('div', {}, tagBox, tagIn, h('datalist', { id: 'tag-suggest' }, known.map(t => h('option', { value: t })))),
    note, h('div', { class: 'row' }, flag('fav', '♥ Favorite'), flag('bookmark', 'Bookmark'), flag('revisit', 'Place to revisit'), field('Folder', folderSel)), h('div', { class: 'row' }, h('b', {}, 'Collections:'), colChecks)];
  const url = mapsLink(rec);
  const actions = [];
  if (url) actions.push(h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener noreferrer' }, icon('ext', 16), 'Open in Google Maps'));
  actions.push(btn('Copy details', { icon: 'copy', on: () => copyText(detailsText(rec)) }));
  if (rec.text) actions.push(btn(rec.type === 'answer' ? 'Copy answer' : 'Copy text', { icon: 'copy', on: () => copyText(rec.text) }));
  if (rec.mediaUrl && isGoogleMedia(rec.mediaUrl)) actions.push(h('a', { class: 'btn', href: originalUrl(rec.mediaUrl), target: '_blank', rel: 'noopener noreferrer' }, icon('image', 16), 'View original'), btn('Download original', { icon: 'download', on: () => downloadOriginal(rec) }));
  actions.push(btn('Remove from local data', { icon: 'trash', cls: 'danger', on: async () => {
    if (!await confirmDialog({ title: 'Remove this record?', message: 'This removes the record, notes and tags from MapContrib Pro on this computer only. Nothing is changed or deleted on Google Maps.', confirmLabel: 'Remove', danger: true })) return;
    await db.del('records', rec.id); state.records = state.records.filter(r => r.id !== rec.id); m.close(); toast('Record removed locally'); onChange && onChange();
  } }));
  actions.push(btn('Save', { cls: 'pri', icon: 'check', on: async () => {
    Object.assign(rec, d, { updatedAt: Date.now() }); await db.put('records', rec); toast('Saved'); m.close(); onChange && onChange();
  } }));
  const m = modal({ title: rec.title || TYPE_LABEL[rec.type], body, actions, wide: true });
}

export function openRecordForm(type, { onChange } = {}) {
  const v = { type, title: '', address: '', category: '', date: new Date().toISOString().slice(0, 10), rating: '', text: '', question: '', placeUrl: '', mediaUrl: '', status: 'unknown', editKind: '' };
  const inp = (k, label, attrs = {}, hint) => field(label, h('input', { type: 'text', ...attrs, oninput: e => { v[k] = e.target.value; } }), hint);
  const body = [h('p', { class: 'note', style: 'margin:0' }, 'Records you add here are stored only in this extension and are marked as "Added manually". They are not sent to Google.'),
    field('Type', select(TYPES.map(t => [t, TYPE_LABEL[t]]), type, x => { v.type = x; })), inp('title', 'Business / place name'), inp('address', 'Address'), inp('category', 'Category'),
    field('Date', h('input', { type: 'date', value: v.date, oninput: e => { v.date = e.target.value; } })), field('Rating (1–5, reviews)', h('input', { type: 'number', min: 1, max: 5, step: 1, oninput: e => { v.rating = e.target.value; } })),
    field('Review / answer / note text', h('textarea', { oninput: e => { v.text = e.target.value; } })), inp('question', 'Question (answers)'), inp('placeUrl', 'Google Maps link', { placeholder: 'https://www.google.com/maps/…' }), inp('mediaUrl', 'Photo or video link (optional)'),
    field('Status (edits / places)', select(STATUSES.map(s => [s, s]), 'unknown', x => { v.status = x; })), field('Edit kind', select(EDIT_KINDS.map(s => [s, s || '—']), '', x => { v.editKind = x; }))];
  const m = modal({ title: 'Add a record manually', body, actions: [btn('Cancel', { on: () => m.close() }), btn('Add record', { cls: 'pri', on: async () => {
    const rec = normalizeRecord({ ...v, date: v.date ? v.date + 'T12:00:00' : '' }, 'manual');
    if (!rec) return toast('Add at least a name, text, or a link.', 'err');
    rec.externalId = ''; rec.source = 'manual'; rec.id = 'r_m' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await db.put('records', rec); state.records.push(rec); toast('Record added'); m.close(); onChange && onChange();
  } })] });
}
