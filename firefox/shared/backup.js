import { getAll, putMany, clear, put, delMany, uid } from './db.js';
import { getSettings, saveSettings, cleanSettings } from './settings.js';
import { normalizeRecord, mergeRecord } from './records.js';
const LISTS = ['collections', 'folders', 'journal', 'reminders', 'searches'];

export async function snapshot() {
  const records = await getAll('records'), out = { format: 'mapcontrib-pro-backup', version: 1, createdAt: new Date().toISOString(), records };
  for (const s of LISTS) out[s] = await getAll(s);
  out.settings = await getSettings();
  return out;
}
export async function saveLocalBackup(kind = 'manual') {
  const snap = await snapshot(), data = JSON.stringify(snap), at = Date.now();
  await put('backups', { id: 'b_' + at.toString(36), at, kind, count: snap.records.length, size: data.length, data });
  const keep = (await getSettings()).backupKeep || 5, all = (await getAll('backups')).sort((a, b) => b.at - a.at);
  if (all.length > keep) await delMany('backups', all.slice(keep).map(b => b.id));
  await saveSettings({ lastBackupAt: at });
  return { at, count: snap.records.length, size: data.length };
}
export function validateBackup(o) {
  if (!o || typeof o !== 'object' || o.format !== 'mapcontrib-pro-backup' || !Array.isArray(o.records)) throw new Error('This file is not a MapContrib Pro backup.');
  const records = o.records.map(r => normalizeRecord(r, 'backup')).filter(Boolean);
  const lists = {};
  for (const s of LISTS) lists[s] = (Array.isArray(o[s]) ? o[s] : []).filter(x => x && typeof x.id === 'string');
  return { records, lists, settings: cleanSettings(o.settings), skipped: o.records.length - records.length };
}
export async function restoreBackup(o, mode = 'merge') {
  const v = validateBackup(o);
  if (mode === 'replace') {
    await clear('records'); for (const s of LISTS) await clear(s);
    await putMany('records', v.records); for (const s of LISTS) await putMany(s, v.lists[s]);
    await saveSettings(v.settings);
    return { records: v.records.length, skipped: v.skipped };
  }
  const have = new Map((await getAll('records')).map(r => [r.id, r])), out = [];
  for (const r of v.records) { const old = have.get(r.id); if (!old) out.push(r); else { const m = mergeRecord(old, r); if (m.changed) out.push(m.rec); } }
  await putMany('records', out);
  for (const s of LISTS) { const ids = new Set((await getAll(s)).map(x => x.id)); await putMany(s, v.lists[s].filter(x => !ids.has(x.id))); }
  return { records: out.length, skipped: v.skipped };
}
export { uid };
