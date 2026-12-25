import { h, btn, field, select, chip, toast, confirmDialog, modal } from './ui.js';
import { state, reload, updateSettings, applyTheme } from './state.js';
import * as db from '../shared/db.js';
import { TYPES, TYPE_PLURAL } from '../shared/records.js';
import { DEFAULTS } from '../shared/settings.js';

export async function renderSettings(root) {
  const s = state.settings; let est = null; try { est = await navigator.storage.estimate(); } catch {}
  const save = (k, num) => async v => { await updateSettings({ [k]: num ? +v : v }); toast('Saved'); };
  const wipe = async (label, fn, typed) => { if (!await confirmDialog({ title: label + '?', message: 'This cannot be undone. Your data on Google Maps is not affected.', confirmLabel: 'Delete', danger: true, typed })) return; await fn(); await reload(); applyTheme(); toast('Deleted'); renderSettings(root); };
  const dataRow = (label, desc, fn, typed) => h('div', { class: 'row sp', style: 'padding:8px 0;border-bottom:1px solid var(--line)' }, h('div', {}, h('b', {}, label), h('div', { class: 'small' }, desc)), btn('Delete', { cls: 'danger sm', icon: 'trash', on: () => wipe(label, fn, typed) }));
  root.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'Settings'), h('p', { class: 'sub' }, 'Preferences are stored locally in your browser profile.'),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Appearance & lists'), h('div', { class: 'grid' },
        field('Theme', select([['system', 'Match system'], ['light', 'Light'], ['dark', 'Dark']], s.theme, save('theme'))), field('Density', select([['comfortable', 'Comfortable'], ['compact', 'Compact']], s.density, save('density'))),
        field('Rows per page', select([['10', '10'], ['25', '25'], ['50', '50'], ['100', '100']], String(s.pageSize), save('pageSize', true))),
        field('Treat reviews as possibly outdated after', select([['6', '6 months'], ['12', '12 months'], ['24', '24 months'], ['36', '3 years'], ['60', '5 years']], String(s.outdatedMonths), save('outdatedMonths', true)), 'Based only on the review date; the extension cannot see whether a business has changed.'),
        h('label', { style: 'display:flex;gap:8px;align-items:center' }, h('input', { type: 'checkbox', checked: s.notifications, onchange: async e => { await updateSettings({ notifications: e.target.checked }); chrome.runtime.sendMessage({ type: 'mcp-reschedule' }); toast('Saved'); } }), 'Desktop notifications for backup and personal reminders'))),
      h('div', { class: 'card' }, h('h2', {}, 'Keyboard shortcuts'), h('ul', { class: 'list' }, [['/', 'Focus search'], ['g then d', 'Dashboard'], ['g then r', 'Reviews'], ['g then p', 'Photos'], ['g then s', 'Search'], ['g then a', 'Analytics'], ['g then o', 'Organizer'], ['g then b', 'Backup & Export'], ['Shift+T', 'Toggle light/dark'], ['?', 'Show shortcuts'], ['Browser shortcut', 'Open the dashboard from anywhere where your browser supports extension shortcuts (see your browser\'s extension shortcut settings)']].map(([k, d]) => h('li', {}, h('span', { class: 'kbd', style: 'min-width:110px' }, k), d)))),
      h('div', { class: 'card' }, h('h2', {}, 'Storage'), est ? h('p', {}, `Using about ${(est.usage / 1048576).toFixed(1)} MB. ${state.records.length.toLocaleString()} records.`) : null, h('div', { class: 'row' }, btn('Reset dashboard layout', { on: async () => { await updateSettings({ widgets: DEFAULTS.widgets }); toast('Layout reset'); } }))),
      h('div', { class: 'card' }, h('h2', {}, 'Data deletion'), h('p', { class: 'sub' }, 'You are in control of everything stored by this extension.'),
        TYPES.map(t => dataRow(TYPE_PLURAL[t], `Remove all ${TYPE_PLURAL[t].toLowerCase()} stored locally`, async () => db.delMany('records', state.records.filter(r => r.type === t).map(r => r.id)))),
        dataRow('Notes, tags & favorites', 'Clears private notes, tags, favorites, bookmarks and collection links from all records', async () => { const rs = state.records.map(r => ({ ...r, note: '', tags: [], fav: false, bookmark: false, revisit: false, collections: [], folder: '' })); await db.putMany('records', rs); }),
        dataRow('Organizer data', 'Collections, folders, journal, reminders, saved searches and history', async () => { for (const x of ['collections', 'folders', 'journal', 'reminders', 'searches']) await db.clear(x); }),
        dataRow('Local backups', 'Automatic backups stored in the browser', async () => db.clear('backups')),
        dataRow('Everything', 'All records, organizer data, backups and settings', async () => { for (const x of ['records', 'collections', 'folders', 'journal', 'reminders', 'searches', 'backups']) await db.clear(x); await chrome.storage.local.clear(); }, 'DELETE')))));
}

export function renderAbout(root) {
  root.replaceChildren(h('div', { class: 'page' }, h('h1', {}, 'About MapContrib Pro'), h('p', { class: 'sub' }, 'Version ' + chrome.runtime.getManifest().version + ' · Author: Bayhatter'),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'What it does'), h('p', {}, 'MapContrib Pro helps you organize, search, analyze and back up your own Google Maps contributions: reviews, photos, videos, answers, added places and suggested edits.')),
      h('div', { class: 'card' }, h('h2', {}, 'Support the developer'), h('p', {}, 'I am a solo developer, please support me so that I can keep this extension updated and develop more free extensions.'), h('a', { class: 'btn pri', href: 'https://bayhatter.github.io', target: '_blank', rel: 'noopener noreferrer' }, 'Buy Me A Coffee / Support')),
      h('div', { class: 'card' }, h('h2', {}, 'Privacy'), h('ul', {}, ['Everything is stored on this computer, in your browser profile.', 'No servers, no analytics, no tracking, no account and no API key.', 'No Google credentials are read, stored or sent.', 'The extension never changes or deletes anything on Google Maps.'].map(t => h('li', {}, t)))),
      h('div', { class: 'card' }, h('h2', {}, 'Permissions explained'), h('ul', {}, [['storage / unlimitedStorage', 'Keep your settings and large contribution histories locally.'], ['alarms / notifications', 'Scheduled local backups, backup reminders and your own reminders.'], ['contextMenus', 'Right-click shortcuts for search and capture (where the browser supports them).'], ['downloads', 'Save original photos you ask to download.'], ['google.com/maps pages', 'Shows the optional capture button on your contributions page.']].map(([a, b]) => h('li', {}, h('b', {}, a + ': '), b)))),
      h('div', { class: 'card' }, h('h2', {}, 'Honest limitations'), h('ul', {}, ['Google offers no supported live-sync interface, so data arrives by Takeout import, on-screen capture, or manual entry.', 'Statistics Google does not expose (such as points history or approval status) show as "Not available" unless you enter them.', 'Page capture can break if Google changes its layout; Takeout import is the dependable method.', 'Photos and videos stay on Google – only links and metadata are stored here.'].map(t => h('li', {}, t)))))));
}
