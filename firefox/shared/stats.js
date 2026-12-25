import { TYPES } from './records.js';
export const pad = n => String(n).padStart(2, '0');
export const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
export const monthKey = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
export function weekKey(d) { d = new Date(d); const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dayKey(x); }
export const keyFor = (d, g) => g === 'daily' ? dayKey(d) : g === 'weekly' ? weekKey(d) : g === 'monthly' ? monthKey(d) : String(new Date(d).getFullYear());
export const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const endOfDay = d => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

export function labelsBetween(from, to, g) {
  const out = []; let d = new Date(from); d.setHours(12, 0, 0, 0);
  const end = new Date(to); end.setHours(12, 0, 0, 0);
  if (g === 'weekly') d = new Date(weekKey(d) + 'T12:00:00');
  if (g === 'monthly') d = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  if (g === 'yearly') d = new Date(d.getFullYear(), 0, 1, 12);
  let guard = 0;
  while (d <= end && guard++ < 6000) {
    out.push(keyFor(d, g));
    if (g === 'daily') d.setDate(d.getDate() + 1); else if (g === 'weekly') d.setDate(d.getDate() + 7);
    else if (g === 'monthly') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1);
  }
  return out;
}
export function series(records, from, to, g) {
  const labels = labelsBetween(from, to, g), idx = new Map(labels.map((l, i) => [l, i]));
  const by = {}; for (const t of TYPES) by[t] = new Array(labels.length).fill(0);
  const total = new Array(labels.length).fill(0);
  const lo = startOfDay(from), hi = endOfDay(to);
  for (const r of records) {
    if (!r.date) continue; const t = new Date(r.date); if (t < lo || t > hi) continue;
    const i = idx.get(keyFor(t, g)); if (i == null) continue; by[r.type][i]++; total[i]++;
  }
  return { labels, by, total };
}
export function counts(records) {
  const c = { total: records.length, undated: 0, questions: 0 }; for (const t of TYPES) c[t] = 0;
  const q = new Set();
  for (const r of records) { c[r.type]++; if (!r.date) c.undated++; if (r.type === 'answer') q.add((r.question || r.title || r.id).toLowerCase()); }
  c.questions = q.size; return c;
}
export function streaks(records) {
  const days = [...new Set(records.filter(r => r.date).map(r => dayKey(r.date)))].sort();
  if (!days.length) return { longest: 0, current: 0, activeDays: 0 };
  const ts = days.map(d => Date.parse(d + 'T12:00:00Z'));
  let longest = 1, run = 1;
  for (let i = 1; i < ts.length; i++) { run = Math.round((ts[i] - ts[i - 1]) / 864e5) === 1 ? run + 1 : 1; longest = Math.max(longest, run); }
  const today = Date.parse(dayKey(new Date()) + 'T12:00:00Z');
  let current = 0, last = ts[ts.length - 1];
  if (Math.round((today - last) / 864e5) <= 1) { current = 1; for (let i = ts.length - 1; i > 0; i--) { if (Math.round((ts[i] - ts[i - 1]) / 864e5) === 1) current++; else break; } }
  return { longest, current, activeDays: days.length };
}
export const MILESTONES = [1, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
export function milestones(records) {
  const dated = records.filter(r => r.date).sort((a, b) => a.date.localeCompare(b.date));
  return MILESTONES.map(n => ({ n, date: n <= dated.length ? dated[n - 1].date : '', reached: n <= records.length }));
}
export function groupCount(records, fn) { const m = new Map(); for (const r of records) { const k = fn(r); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]); }
export function ratingDist(records) { const d = [0, 0, 0, 0, 0]; for (const r of records) if (r.type === 'review' && r.rating) d[Math.min(5, Math.max(1, Math.round(r.rating))) - 1]++; return d; }
