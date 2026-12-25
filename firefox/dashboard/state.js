import { getAll } from '../shared/db.js';
import { getSettings, saveSettings } from '../shared/settings.js';
export const state = { records: [], settings: null };
export async function reload() { state.records = await getAll('records'); state.settings = await getSettings(); }
export function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.density = state.settings.density;
}
export async function updateSettings(patch) { state.settings = await saveSettings(patch); applyTheme(); return state.settings; }
