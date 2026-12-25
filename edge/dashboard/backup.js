import { h, btn, field, select, chip, tabs, toast, confirmDialog, modal, emptyState, spinner } from './ui.js';
import { state, reload, updateSettings } from './state.js';
import * as db from '../shared/db.js';
import { TYPES, TYPE_PLURAL } from '../shared/records.js';
import { toCSV, toJSON, recordsReport, download, printHTML, stamp } from '../shared/export.js';
import { snapshot, saveLocalBackup, restoreBackup, validateBackup } from '../shared/backup.js';
import { FORMATS, exportRecords } from './exporting.js';
import { fmtDate } from './ui.js';

const ago = t => t ? new Date(t).toLocaleString() : 'never';
export async function renderBackup(root, params) {
  let tab = params.get('tab') || 'export';
  const body = h('div', {}), head = h('div', {});
  const cols = await db.getAll('collections');
  async function exportTab() {
    const o = { scope: 'all', format: 'csv', from: '', to: '', types: new Set(TYPES), onlyFav: false, onlyTagged: false, collection: '' };
    const sum = h('p', { class: 'small' });
    const pick = () => state.records.filter(r => o.types.has(r.type) && (!o.from || (r.date && r.date >= o.from)) && (!o.to || (r.date && r.date <= o.to + 'T23:59:59.999Z')) && (!o.onlyFav || r.fav) && (!o.onlyTagged || r.tags.length) && (!o.collection || r.collections.includes(o.collection)));
    const upd = () => { sum.textContent = `${pick().length.toLocaleString()} record(s) selected for export.`; };
    const presets = [['all', 'All accessible records', TYPES], ['review', 'Reviews only', ['review']], ['photo', 'Photo metadata only', ['photo']], ['video', 'Video metadata', ['video']], ['answer', 'Questions & answers', ['answer']], ['places', 'Place edits & added places', ['place', 'edit']]];
    const typeBox = h('div', { class: 'row' }); const drawTypes = () => typeBox.replaceChildren(...TYPES.map(t => h('label', { style: 'display:flex;gap:5px;align-items:center' }, h('input', { type: 'checkbox', checked: o.types.has(t), onchange: e => { e.target.checked ? o.types.add(t) : o.types.delete(t); upd(); } }), TYPE_PLURAL[t])));
    drawTypes(); upd();
    return h('div', { class: 'grid g2' }, h('div', { class: 'card' }, h('h2', {}, 'Export records'),
      h('p', { class: 'note' }, 'Exports contain contribution metadata (text, dates, links, your notes and tags). Original Google-hosted photos and videos are not included – only links to them.'),
      field('What to export', select(presets.map(p => [p[0], p[1]]), 'all', v => { o.types = new Set(presets.find(p => p[0] === v)[2]); drawTypes(); upd(); })), h('div', { style: 'height:8px' }), typeBox, h('div', { style: 'height:8px' }),
      h('div', { class: 'row' }, field('From date', h('input', { type: 'date', onchange: e => { o.from = e.target.value; upd(); } })), field('To date', h('input', { type: 'date', onchange: e => { o.to = e.target.value; upd(); } })), field('Collection', select([['', 'Any'], ...cols.map(c => [c.id, c.name])], '', v => { o.collection = v; upd(); }))),
      h('div', { class: 'row', style: 'margin:8px 0' }, h('label', { style: 'display:flex;gap:5px' }, h('input', { type: 'checkbox', onchange: e => { o.onlyFav = e.target.checked; upd(); } }), 'Favorites only'), h('label', { style: 'display:flex;gap:5px' }, h('input', { type: 'checkbox', onchange: e => { o.onlyTagged = e.target.checked; upd(); } }), 'Tagged only')),
      field('Format', select(FORMATS, 'csv', v => { o.format = v; })), sum, btn('Export', { cls: 'pri', icon: 'download', on: () => exportRecords(pick(), o.format, 'export', 'Contributions export') })),
      h('div', { class: 'card' }, h('h2', {}, 'Other exports'), h('p', {}, 'Analytics reports (CSV, HTML, PDF) are exported from the Analytics page, using the date range and grouping you choose there.'), h('a', { class: 'btn', href: '#/analytics' }, 'Open Analytics'),
        h('p', { class: 'small', style: 'margin-top:12px' }, 'Last export: ' + ago(state.settings.lastExportAt))));
  }
  async function backupTab() {
    const list = (await db.getAll('backups')).sort((a, b) => b.at - a.at), s = state.settings;
    const file = h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let data; try { data = JSON.parse(await f.text()); validateBackup(data); } catch (err) { return toast(err.message || 'Could not read that file.', 'err'); }
      askRestore(data, f.name);
    } });
    function askRestore(data, name) {
      let mode = 'merge'; const n = data.records.length;
      const m = modal({ title: 'Restore backup', body: [h('p', { style: 'margin:0' }, `${name}: ${n.toLocaleString()} record(s), created ${ago(Date.parse(data.createdAt))}.`),
        field('How to restore', select([['merge', 'Merge – keep current data, add what is missing'], ['replace', 'Replace – overwrite everything on this computer']], 'merge', v => { mode = v; })), h('p', { class: 'small' }, 'Tip: create a backup of your current data first if you choose Replace.')],
        actions: [btn('Cancel', { on: () => m.close() }), btn('Restore', { cls: 'pri', on: async () => { if (mode === 'replace' && !await confirmDialog({ title: 'Replace all local data?', message: 'All records, collections, notes and settings on this computer will be overwritten by the backup.', confirmLabel: 'Replace everything', danger: true })) return; try { const r = await restoreBackup(data, mode); await reload(); m.close(); toast(`Restored ${r.records} record(s)`); draw(); } catch (e) { toast('Restore failed: ' + e.message, 'err'); } } })] });
    }
    return h('div', { class: 'grid g2' }, h('div', { class: 'card' }, h('h2', {}, 'Manual backup & restore'), h('p', {}, 'A backup file contains all records, collections, folders, notes, tags, journal, reminders, saved searches and settings. Keep it somewhere safe.'),
      h('div', { class: 'row' }, btn('Download full backup', { cls: 'pri', icon: 'download', on: async () => { const snap = await snapshot(); download(`mapcontrib-backup-${stamp()}.json`, 'application/json', JSON.stringify(snap)); await updateSettings({ lastBackupAt: Date.now() }); toast('Backup downloaded'); draw(); } }), btn('Restore from file', { icon: 'upload', on: () => file.click() }), file),
      h('p', { class: 'small', style: 'margin-top:12px' }, 'Last backup: ' + ago(s.lastBackupAt)), h('p', { class: 'small' }, 'Backups hold only the metadata this extension stores. They do not contain your original photos or videos from Google Maps.')),
      h('div', { class: 'card' }, h('h2', {}, 'Automatic local backups'), h('div', { class: 'row' }, field('Schedule', select([['off', 'Off'], ['daily', 'Daily'], ['weekly', 'Weekly']], s.autoBackup, async v => { await updateSettings({ autoBackup: v }); chrome.runtime.sendMessage({ type: 'mcp-reschedule' }); toast('Saved'); })),
        field('Keep latest', select([['3', '3'], ['5', '5'], ['10', '10'], ['20', '20']], String(s.backupKeep), async v => { await updateSettings({ backupKeep: +v }); })), field('Remind me after', select([['0', 'Never'], ['7', '7 days'], ['14', '14 days'], ['30', '30 days'], ['90', '90 days']], String(s.reminderDays), async v => { await updateSettings({ reminderDays: +v }); chrome.runtime.sendMessage({ type: 'mcp-reschedule' }); toast('Saved'); }))),
        h('p', { class: 'small' }, 'Automatic backups are kept inside the browser (not as files) and need the browser to be open to run. Download a manual backup for an off-computer copy.'),
        btn('Back up now', { icon: 'archive', on: async () => { try { const r = await saveLocalBackup('manual'); await reload(); toast(`Backed up ${r.count} record(s)`); draw(); } catch (e) { toast('Backup failed: ' + e.message, 'err'); } } })),
      h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h2', {}, 'Stored local backups'), list.length ? h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Created', 'Type', 'Records', 'Size', ''].map(x => h('th', {}, x)))), h('tbody', {}, list.map(b => h('tr', {}, h('td', {}, ago(b.at)), h('td', {}, chip(b.kind)), h('td', {}, b.count), h('td', {}, (b.size / 1024).toFixed(1) + ' KB'), h('td', {}, h('div', { class: 'row' }, btn('Restore', { cls: 'sm', on: () => askRestore(JSON.parse(b.data), 'Stored backup') }), btn('Download', { cls: 'sm', on: () => download(`mapcontrib-backup-${stamp()}.json`, 'application/json', b.data) }), btn('Delete', { cls: 'sm danger', on: async () => { await db.del('backups', b.id); draw(); } })))))))) : emptyState({ title: 'No stored backups', text: 'Press "Back up now" or turn on a schedule.' })));
  }
  async function draw() {
    head.replaceChildren(tabs([['export', 'Export'], ['backup', 'Backup & restore']], tab, k => { tab = k; draw(); }));
    body.replaceChildren(spinner()); body.replaceChildren(await (tab === 'export' ? exportTab() : backupTab()));
  }
  root.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Backup & Export Center'), h('p', { class: 'sub' }, 'Export what this extension holds, back it up, and restore it. Re-import exported CSV/JSON files from Import & Capture.'), head, body));
  await draw();
}
