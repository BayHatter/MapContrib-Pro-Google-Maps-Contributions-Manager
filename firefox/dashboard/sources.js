import { h, btn, chip, toast, emptyState, modal, spinner } from './ui.js';
import { state, reload } from './state.js';
import { parseFiles, readZip } from '../shared/parsers.js';
import { upsertRecords, TYPE_PLURAL } from '../shared/records.js';
import { openRecordForm } from './detail.js';

async function readFiles(fileList) {
  const out = [];
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name)) { try { out.push(...await readZip(await f.arrayBuffer())); } catch (e) { out.push({ name: f.name, text: '', error: e.message }); } }
    else out.push({ name: f.name, text: await f.text() });
  }
  return out;
}
export function renderSources(root) {
  const result = h('div', {});
  async function handle(fileList) {
    if (!fileList.length) return;
    result.replaceChildren(spinner());
    try {
      const files = await readFiles([...fileList]), parsed = parseFiles(files.filter(f => !f.error));
      files.filter(f => f.error).forEach(f => parsed.errors.push(`${f.name}: ${f.error}`));
      const rep = await upsertRecords(parsed.records, 'import'); await reload();
      result.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Import finished'),
        h('p', {}, chip(rep.added + ' new', 'ok'), chip(rep.updated + ' updated', 'info'), chip(rep.unchanged + ' already saved'), rep.invalid ? chip(rep.invalid + ' skipped (not enough data)', 'warn') : null),
        Object.keys(rep.byType).length ? h('p', {}, 'New records: ', Object.entries(rep.byType).map(([t, n]) => chip(`${TYPE_PLURAL[t]}: ${n}`))) : null,
        parsed.backup ? h('p', { class: 'note' }, 'This is a full MapContrib Pro backup. Use "Restore" in Backup & Export to load it.') : null,
        h('details', {}, h('summary', {}, 'Files read (' + parsed.files.length + ')'), h('ul', { class: 'list' }, parsed.files.map(f => h('li', {}, h('span', { style: 'flex:1;word-break:break-all' }, f.name), f.skipped ? chip(f.skipped, 'warn') : chip(f.count + ' items', 'ok'))))),
        parsed.errors.length ? h('div', { class: 'err-box' }, parsed.errors.map(e => h('div', {}, e))) : null,
        h('div', { class: 'row', style: 'margin-top:8px' }, h('a', { class: 'btn pri', href: '#/dashboard' }, 'Go to dashboard'))));
      toast(`Imported ${rep.added} new, ${rep.updated} updated`);
    } catch (e) { result.replaceChildren(h('div', { class: 'err-box', role: 'alert' }, 'Import failed: ' + e.message)); }
  }
  const input = h('input', { type: 'file', multiple: true, accept: '.json,.csv,.zip', style: 'display:none', onchange: e => { handle(e.target.files); e.target.value = ''; } });
  const drop = h('div', { class: 'drop', ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files); } },
    h('p', { style: 'margin:0 0 8px' }, h('b', {}, 'Drop Google Takeout files here'), ' (.zip, .json or .csv)'), btn('Choose files', { cls: 'pri', icon: 'upload', on: () => input.click() }), input);
  root.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Import & Capture'), h('p', { class: 'sub' }, 'MapContrib Pro only works with contribution data your own Google account makes available. There are three supported ways to bring it in.'),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, '1. Google Takeout import (most reliable)'), h('p', {}, 'Download your own data from Google Takeout (Maps contributions, reviews, photos metadata), then drop the ZIP or the extracted JSON/CSV files below. Re-importing later updates existing records and keeps your notes and tags.'), h('a', { class: 'btn', href: 'https://takeout.google.com/', target: '_blank', rel: 'noopener noreferrer' }, 'Open Google Takeout'), h('div', { style: 'height:12px' }), drop),
      h('div', { class: 'card' }, h('h2', {}, '2. Capture from your contributions page'), h('p', {}, 'Open your own contributions page in Google Maps. A small MapContrib Pro button appears at the bottom-left. Scroll so the items you want are loaded, then press "Capture visible items". You can also right-click the page and choose the MapContrib Pro menu entry.'),
        h('p', { class: 'note' }, 'Capture reads only what is already on screen and never scrolls, clicks or changes anything on Google Maps. Google can change its page layout at any time, so this method may stop working; Takeout import is the dependable fallback. Dates such as "2 years ago" are approximate and are marked with ≈.'), h('a', { class: 'btn pri', href: 'https://www.google.com/maps/contrib/', target: '_blank', rel: 'noopener noreferrer' }, 'Open my contributions page')),
      h('div', { class: 'card' }, h('h2', {}, '3. Add or import your own records'), h('p', {}, 'Add a record by hand, or import a CSV/JSON file previously exported from MapContrib Pro (it is recognized automatically by the importer above).'), h('div', { class: 'row' }, ['review', 'photo', 'video', 'answer', 'place', 'edit'].map(t => btn('Add ' + t, { cls: 'sm', icon: 'plus', on: () => openRecordForm(t, { onChange: () => { toast('Added'); } }) })))),
      h('div', { class: 'card' }, h('h2', {}, 'What is and is not available'), h('ul', { class: 'list' }, [
        ['Reviews, ratings, text, dates', 'Takeout + page capture'], ['Photo & video links and dates', 'Takeout + page capture (links, not files)'], ['Answers, added places, edits', 'Whatever your Takeout files or page expose'],
        ['Approval status of edits', 'Only if present in your data; otherwise shown as "Not available"'], ['Points, level, badges', 'Page header capture or manual entry'], ['Automatic live sync', 'Not available – Google offers no supported way']].map(([a, b]) => h('li', {}, h('b', { style: 'flex:1' }, a), h('span', { class: 'small', style: 'flex:1' }, b))))))), result);
}
