import { getAll, putMany, count } from './shared/db.js';
import { getSettings, saveSettings } from './shared/settings.js';
import { upsertRecords } from './shared/records.js';
import { saveLocalBackup } from './shared/backup.js';

const DASH = chrome.runtime.getURL('dashboard/index.html');
const openDash = (hash = '') => chrome.tabs.create({ url: DASH + (hash ? '#' + hash : '') });

chrome.action.onClicked.addListener(() => openDash(''));
if (chrome.commands && chrome.commands.onCommand) chrome.commands.onCommand.addListener(c => { if (c === 'open-dashboard') openDash(''); });
if (chrome.notifications && chrome.notifications.onClicked) chrome.notifications.onClicked.addListener(id => { chrome.notifications.clear(id); openDash(id.startsWith('due') ? '/organizer?tab=reminders' : '/backup'); });

function setupMenus() {
  if (!chrome.contextMenus || !chrome.contextMenus.create) return; // not available on Firefox for Android
  chrome.contextMenus.removeAll(() => {
    const mk = o => { try { chrome.contextMenus.create(o, () => void chrome.runtime.lastError); } catch (e) { /* menu type not supported here */ } };
    mk({ id: 'search', title: 'Search MapContrib Pro for "%s"', contexts: ['selection'] });
    mk({ id: 'capture', title: 'MapContrib Pro: capture visible contributions', contexts: ['page'], documentUrlPatterns: ['https://www.google.com/maps/*'] });
  });
}
if (chrome.contextMenus && chrome.contextMenus.onClicked) chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'search') openDash('/search?q=' + encodeURIComponent(info.selectionText || ''));
  else if (info.menuItemId === 'capture' && tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { type: 'mcp-capture' }).catch(() => {});
});

async function schedule() {
  const s = await getSettings();
  for (const n of ['mcp-backup', 'mcp-remind', 'mcp-due']) await chrome.alarms.clear(n);
  if (s.autoBackup !== 'off') chrome.alarms.create('mcp-backup', { delayInMinutes: 5, periodInMinutes: s.autoBackup === 'daily' ? 1440 : 10080 });
  if (s.notifications && s.reminderDays > 0) chrome.alarms.create('mcp-remind', { delayInMinutes: 60, periodInMinutes: 1440 });
  if (s.notifications) chrome.alarms.create('mcp-due', { delayInMinutes: 2, periodInMinutes: 30 });
}
chrome.runtime.onInstalled.addListener(async d => { setupMenus(); await schedule(); if (d.reason === 'install') openDash('/sources'); });
chrome.runtime.onStartup.addListener(() => { setupMenus(); schedule(); });

const notify = (id, title, message) => { if (chrome.notifications && chrome.notifications.create) chrome.notifications.create(id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title, message }); };

chrome.alarms.onAlarm.addListener(async a => {
  try {
    const s = await getSettings();
    if (a.name === 'mcp-backup') {
      if ((await count('records')) === 0) return;
      const period = (s.autoBackup === 'daily' ? 1 : 7) * 864e5;
      if (Date.now() - (s.lastBackupAt || 0) < period * 0.9) return;
      await saveLocalBackup('auto');
    } else if (a.name === 'mcp-remind') {
      if ((await count('records')) === 0) return;
      if (Date.now() - (s.lastBackupAt || 0) > s.reminderDays * 864e5) notify('backup-' + Date.now(), 'Time for a MapContrib Pro backup', 'Your last backup is more than ' + s.reminderDays + ' days old. Open the Backup & Export Center.');
    } else if (a.name === 'mcp-due') {
      const items = await getAll('reminders'), now = Date.now(), due = items.filter(r => r.due && !r.done && !r.notified && Date.parse(r.due) <= now);
      for (const r of due) notify('due-' + r.id, 'MapContrib Pro reminder', String(r.text || '').slice(0, 120));
      if (due.length) await putMany('reminders', due.map(r => ({ ...r, notified: true })));
    }
  } catch (e) { console.warn('MapContrib Pro alarm error', e); }
});

const num = v => Number.isFinite(+v) ? +v : undefined;
async function saveCaptured(msg) {
  const list = Array.isArray(msg.records) ? msg.records.slice(0, 5000) : [];
  const rep = await upsertRecords(list, 'page');
  const st = msg.stats;
  if (st && typeof st === 'object') {
    const s = await getSettings(), g = { ...s.guide };
    if (num(st.level) !== undefined) g.level = num(st.level);
    if (num(st.points) !== undefined) g.points = num(st.points);
    if (st.reported && typeof st.reported === 'object') g.reported = { ...(g.reported || {}), ...Object.fromEntries(Object.entries(st.reported).filter(([k, v]) => ['review', 'photo', 'video', 'answer', 'edit', 'place'].includes(k) && Number.isFinite(+v)).map(([k, v]) => [k, +v])) };
    g.capturedAt = Date.now();
    await saveSettings({ guide: g });
  }
  return rep;
}
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (!msg || typeof msg.type !== 'string') return;
  if (msg.type === 'mcp-save') { saveCaptured(msg).then(send, e => send({ error: String(e.message || e) })); return true; }
  if (msg.type === 'mcp-open') { openDash(String(msg.hash || '')); send({ ok: true }); }
  if (msg.type === 'mcp-reschedule') { schedule().then(() => send({ ok: true })); return true; }
  if (msg.type === 'mcp-backup-now') { saveLocalBackup('manual').then(send, e => send({ error: String(e.message || e) })); return true; }
});
