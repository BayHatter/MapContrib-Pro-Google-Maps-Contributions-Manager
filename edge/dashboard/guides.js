import { h, btn, field, chip, modal, toast, emptyState, fmtDate } from './ui.js';
import { state, updateSettings } from './state.js';
import { counts, milestones } from '../shared/stats.js';
import { TYPES, TYPE_PLURAL } from '../shared/records.js';

// Points needed to reach each Local Guides level, as publicly documented by Google (may change).
const LEVELS = [[1, 0], [2, 5], [3, 50], [4, 250], [5, 500], [6, 1500], [7, 5000], [8, 15000], [9, 50000], [10, 100000]];
export function renderGuides(root) {
  const g = state.settings.guide || {}, c = counts(state.records), ms = milestones(state.records);
  const redraw = () => renderGuides(root);
  const have = g.points != null || g.level != null;
  const lvl = g.points != null ? [...LEVELS].reverse().find(l => g.points >= l[1])[0] : g.level;
  const next = LEVELS.find(l => l[0] === (lvl || 0) + 1);
  const edit = () => {
    const v = { level: g.level ?? '', points: g.points ?? '', badges: (g.badges || []).join(', '), achievements: (g.achievements || []).join('\n') };
    const inp = (k, label, type = 'text') => field(label, h('input', { type, value: String(v[k]), oninput: e => { v[k] = e.target.value; } }));
    const hist = [...(g.pointsHistory || [])];
    const hb = h('div', {}); const dh = () => hb.replaceChildren(...hist.map((x, i) => h('div', { class: 'row' }, h('span', {}, `${x.date}: ${x.points} pts ${x.note || ''}`), btn('', { icon: 'trash', cls: 'sm ico', title: 'Remove', on: () => { hist.splice(i, 1); dh(); } })))); dh();
    const hd = h('input', { type: 'date', 'aria-label': 'Date' }), hp = h('input', { type: 'number', placeholder: 'Points', 'aria-label': 'Points', style: 'width:100px' }), hn = h('input', { type: 'text', placeholder: 'Note (optional)', 'aria-label': 'Note' });
    const m = modal({ title: 'Edit Local Guide details', body: [h('p', { class: 'note', style: 'margin:0' }, 'Values you type are shown as "user-entered". The extension cannot read private account information, so enter only what you can see on your own profile.'),
      inp('level', 'Level (1–10)', 'number'), inp('points', 'Total points', 'number'), inp('badges', 'Badges (comma separated)'), field('Achievements / progress notes (one per line)', h('textarea', { oninput: e => { v.achievements = e.target.value; } }, v.achievements)),
      h('b', {}, 'Points history (user-entered)'), hb, h('div', { class: 'row' }, hd, hp, hn, btn('Add', { on: () => { if (!hd.value || hp.value === '') return; hist.push({ date: hd.value, points: +hp.value, note: hn.value.slice(0, 80) }); hist.sort((a, b) => a.date.localeCompare(b.date)); hd.value = hp.value = hn.value = ''; dh(); } }))],
      actions: [btn('Cancel', { on: () => m.close() }), btn('Save', { cls: 'pri', on: async () => {
        const n = x => x === '' || !Number.isFinite(+x) ? undefined : +x; const lv = n(v.level), pt = n(v.points);
        if (lv !== undefined && (lv < 1 || lv > 10)) return toast('Level must be between 1 and 10.', 'err'); if (pt !== undefined && pt < 0) return toast('Points cannot be negative.', 'err');
        await updateSettings({ guide: { ...g, level: lv, points: pt, badges: v.badges.split(',').map(s => s.trim()).filter(Boolean).slice(0, 30), achievements: v.achievements.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 50), pointsHistory: hist, userEntered: true } }); m.close(); toast('Saved'); redraw(); } })] });
  };
  const bar = (n, d) => h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': Math.min(100, Math.round(n / d * 100)), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `width:${Math.min(100, n / d * 100)}%` }));
  root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'row sp' }, h('div', {}, h('h1', {}, 'Local Guides Statistics'), h('p', { class: 'sub' }, 'Level, points and badges appear only when they were captured from your public contributions page or typed in by you. Nothing is guessed.')), btn('Edit details', { icon: 'edit', on: edit })),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Level & points'), have ? [h('div', { class: 'stats', style: 'margin-bottom:10px' }, h('div', { class: 'stat' }, h('b', {}, lvl != null ? 'Level ' + lvl : '—'), h('span', {}, 'Local Guide level')), h('div', { class: 'stat' }, h('b', {}, g.points != null ? g.points.toLocaleString() : '—'), h('span', {}, 'Total points'))),
        g.points != null && next ? [h('p', { class: 'small' }, `${(next[1] - g.points).toLocaleString()} points to Level ${next[0]}`), bar(g.points - (LEVELS[next[0] - 2][1]), next[1] - LEVELS[next[0] - 2][1]), h('p', { class: 'small' }, 'Level thresholds are as publicly documented by Google and may change.')] : null,
        h('p', { class: 'small' }, g.userEntered ? chip('User-entered', 'info') : null, g.capturedAt ? chip('Captured ' + fmtDate(new Date(g.capturedAt).toISOString()), 'ok') : null)] : emptyState({ title: 'Not available yet', text: 'Open your Google Maps contributions page and use the MapContrib Pro button there, or enter your level and points yourself.', action: btn('Enter manually', { cls: 'pri', on: edit }) })),
      h('div', { class: 'card' }, h('h2', {}, 'Badges & achievements'), (g.badges || []).length ? h('p', {}, g.badges.map(b => chip(b, 'ok'))) : h('p', { class: 'sub' }, 'No badges recorded.'), (g.achievements || []).length ? h('ul', { class: 'list' }, g.achievements.map(a => h('li', {}, a))) : null),
      h('div', { class: 'card' }, h('h2', {}, 'Contribution categories'), h('ul', { class: 'list' }, TYPES.map(t => h('li', {}, h('b', { style: 'width:130px' }, TYPE_PLURAL[t]), h('span', {}, c[t].toLocaleString()), g.reported && g.reported[t] != null ? h('span', { class: 'small', style: 'color:var(--muted)' }, `Google page showed ${g.reported[t].toLocaleString()}`) : null)))),
      h('div', { class: 'card' }, h('h2', {}, 'Personal milestones'), h('p', { class: 'small' }, 'Based on contributions stored in this extension.'), h('ul', { class: 'list' }, ms.map(m => h('li', {}, m.reached ? chip('Reached', 'ok') : chip('Locked'), h('b', {}, m.n.toLocaleString()), m.reached && m.date ? h('span', { class: 'small' }, fmtDate(m.date)) : null)))),
      h('div', { class: 'card' }, h('h2', {}, 'Points history'), (g.pointsHistory || []).length ? h('ul', { class: 'list' }, g.pointsHistory.map(x => h('li', {}, h('b', {}, x.date), x.points.toLocaleString() + ' pts', h('span', { class: 'small' }, x.note || '')))) : h('p', { class: 'sub' }, 'Google does not provide a points history this extension can read. You can record your own checkpoints with "Edit details".')))));
}
