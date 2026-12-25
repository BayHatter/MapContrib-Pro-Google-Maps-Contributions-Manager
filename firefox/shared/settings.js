export const DEFAULT_WIDGETS = ['stats', 'timeline', 'recent', 'summaries', 'growth', 'breakdown', 'coverage'];
export const DEFAULTS = {
  theme: 'system', density: 'comfortable', pageSize: 25, outdatedMonths: 24,
  autoBackup: 'weekly', backupKeep: 5, reminderDays: 14, notifications: true,
  widgets: DEFAULT_WIDGETS.map(id => ({ id, on: true })),
  guide: {}, lastBackupAt: 0, lastExportAt: 0
};
export async function getSettings() {
  const r = await chrome.storage.local.get('settings');
  const s = { ...DEFAULTS, ...(r.settings || {}) };
  // make sure every widget exists exactly once
  const seen = new Set(); const w = [];
  for (const x of s.widgets || []) if (DEFAULT_WIDGETS.includes(x.id) && !seen.has(x.id)) { seen.add(x.id); w.push({ id: x.id, on: x.on !== false }); }
  for (const id of DEFAULT_WIDGETS) if (!seen.has(id)) w.push({ id, on: true });
  s.widgets = w;
  return s;
}
export async function saveSettings(patch) {
  const s = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ settings: s });
  return s;
}
export function cleanSettings(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of Object.keys(DEFAULTS)) if (k in o) out[k] = o[k];
  return out;
}
