import { h, icon, btn, modal, chip, fmtDate, emptyState, toast } from './ui.js';
import { state, updateSettings } from './state.js';
import { TYPES, TYPE_LABEL, TYPE_PLURAL } from '../shared/records.js';
import { counts, series, groupCount, monthKey } from '../shared/stats.js';
import { barChart, lineChart, donutChart } from './charts.js';
import { openDetail } from './detail.js';

const WIDGET_NAMES = { stats: 'Key numbers', timeline: 'Activity timeline', recent: 'Recent contributions', summaries: 'Monthly & yearly summaries', growth: 'Growth chart', breakdown: 'Category breakdown', coverage: 'Data coverage' };
const SRC = { import: 'Imported', backup: 'Imported', page: 'Captured', manual: 'Manual' };

export function renderOverview(root) {
  const recs = state.records, c = counts(recs), g = state.settings.guide || {};
  const redraw = () => renderOverview(root);
  const customize = () => {
    let w = state.settings.widgets.map(x => ({ ...x }));
    const list = h('div', {}); const draw = () => list.replaceChildren(...w.map((x, i) => h('div', { class: 'row', style: 'padding:4px 0' },
      h('label', { style: 'display:flex;gap:8px;align-items:center;flex:1' }, h('input', { type: 'checkbox', checked: x.on, onchange: e => { x.on = e.target.checked; } }), WIDGET_NAMES[x.id]),
      btn('', { icon: 'up', title: 'Move up', cls: 'sm ico', disabled: i === 0, on: () => { [w[i - 1], w[i]] = [w[i], w[i - 1]]; draw(); } }), btn('', { icon: 'down', title: 'Move down', cls: 'sm ico', disabled: i === w.length - 1, on: () => { [w[i + 1], w[i]] = [w[i], w[i + 1]]; draw(); } }))));
    draw();
    const m = modal({ title: 'Customize dashboard', body: [h('p', { style: 'margin:0' }, 'Show, hide and reorder widgets.'), list], actions: [btn('Cancel', { on: () => m.close() }), btn('Save layout', { cls: 'pri', on: async () => { await updateSettings({ widgets: w }); m.close(); redraw(); } })] });
  };
  const W = {};
  const stat = (label, val, i) => h('div', { class: 'stat', style: `border-left-color:var(--c${(i % 6) + 1})` }, h('b', {}, val), h('span', {}, label));
  W.stats = () => h('div', { class: 'stats' }, [['Total contributions', c.total], ['Total reviews', c.review], ['Total photos', c.photo], ['Total videos', c.video], ['Total answers', c.answer], ['Questions answered', c.questions], ['Total edits', c.edit], ['Places added', c.place],
    ['Points earned', g.points != null ? g.points.toLocaleString() : 'Not available'], ['Local Guide level', g.level != null ? 'Level ' + g.level : 'Not available']].map(([l, v], i) => stat(l, typeof v === 'number' ? v.toLocaleString() : v, i)));
  const dated = recs.filter(r => r.date);
  const rangeFrom = () => { const d = new Date(); d.setMonth(d.getMonth() - 11, 1); return d; };
  W.timeline = () => {
    const box = h('div', { class: 'chart' }), s = series(recs, rangeFrom(), new Date(), 'monthly');
    const el = h('div', { class: 'card' }, h('h2', {}, 'Activity timeline – last 12 months'), box);
    setTimeout(() => barChart(box, { labels: s.labels.map(l => l.slice(2)), stacked: true, series: TYPES.filter(t => s.by[t].some(Boolean)).map(t => ({ name: TYPE_PLURAL[t], values: s.by[t] })), label: 'Contributions per month, last 12 months' }));
    return dated.length ? el : h('div', { class: 'card' }, h('h2', {}, 'Activity timeline'), emptyState({ title: 'No dated contributions yet', text: 'The timeline appears once records with dates are added.' }));
  };
  W.recent = () => h('div', { class: 'card' }, h('h2', {}, 'Recent contributions'), recs.length ? h('ul', { class: 'list' }, [...recs].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 8).map(r => h('li', {}, chip(TYPE_LABEL[r.type]), h('a', { href: '#', onclick: e => { e.preventDefault(); openDetail(r, { onChange: redraw }); }, style: 'flex:1' }, r.title || r.text.slice(0, 50) || '(untitled)'), h('span', { class: 'small', style: 'color:var(--muted)' }, fmtDate(r.date, r.dateApprox))))) : emptyState({ title: 'No contributions yet', text: 'Add data from the Import & Capture page.', action: h('a', { class: 'btn pri', href: '#/sources' }, 'Add data') }));
  W.summaries = () => {
    const by = (keyFn) => { const m = new Map(); dated.forEach(r => { const k = keyFn(r.date); m.set(k, (m.get(k) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])); };
    const t = (rows, head) => h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, head), h('th', {}, 'Contributions'))), h('tbody', {}, rows.map(([k, n]) => h('tr', {}, h('td', {}, k), h('td', {}, n)))));
    return h('div', { class: 'card' }, h('h2', {}, 'Monthly & yearly summaries'), dated.length ? h('div', { class: 'grid g2' }, t(by(monthKey).slice(0, 6), 'Month'), t(by(d => String(new Date(d).getFullYear())).slice(0, 6), 'Year')) : h('p', { class: 'sub' }, 'No dated records yet.'));
  };
  W.growth = () => {
    const box = h('div', { class: 'chart' }), ds = [...dated].sort((a, b) => a.date.localeCompare(b.date));
    if (!ds.length) return h('div', { class: 'card' }, h('h2', {}, 'Contribution growth'), h('p', { class: 'sub' }, 'No dated records yet.'));
    const s = series(recs, new Date(ds[0].date), new Date(), ds.length && (Date.now() - Date.parse(ds[0].date)) > 3 * 365 * 864e5 ? 'yearly' : 'monthly'); let acc = 0;
    setTimeout(() => lineChart(box, { labels: s.labels, area: true, series: [{ name: 'Cumulative', values: s.total.map(n => (acc += n)) }], label: 'Cumulative contributions over time' }));
    return h('div', { class: 'card' }, h('h2', {}, 'Contribution growth'), box);
  };
  W.breakdown = () => {
    const box = h('div', { class: 'chart' }), cats = groupCount(recs, r => r.category).slice(0, 5);
    const types = TYPES.filter(t => c[t]);
    setTimeout(() => donutChart(box, { labels: types.map(t => TYPE_PLURAL[t]), values: types.map(t => c[t]), label: 'Contributions by type' }));
    return h('div', { class: 'card' }, h('h2', {}, 'Category breakdown'), types.length ? [box, cats.length ? h('p', { class: 'small' }, 'Top place categories: ', cats.map(([k, n]) => chip(`${k} (${n})`))) : null] : h('p', { class: 'sub' }, 'Nothing to chart yet.'));
  };
  W.coverage = () => h('div', { class: 'card' }, h('h2', {}, 'Data coverage'), h('p', { class: 'sub' }, 'Where each kind of record came from. "Not available" means no records exist locally – this extension never invents data.'),
    h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Type', 'Imported', 'Captured', 'Manual', 'Google reports', 'Status'].map(x => h('th', {}, x)))), h('tbody', {}, TYPES.map(t => {
      const l = recs.filter(r => r.type === t), n = k => l.filter(r => SRC[r.source] === k).length, rep = g.reported && g.reported[t];
      return h('tr', {}, h('td', {}, TYPE_PLURAL[t]), h('td', {}, n('Imported')), h('td', {}, n('Captured')), h('td', {}, n('Manual')), h('td', {}, rep != null ? rep.toLocaleString() : '—'),
        h('td', {}, !l.length ? chip('Not available', 'warn') : rep != null && rep > l.length ? chip(`${rep - l.length} not yet saved`, 'info') : chip('Accessible', 'ok')));
    })))));
  root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'row sp' }, h('div', {}, h('h1', {}, 'Dashboard'), h('p', { class: 'sub' }, 'Everything below is calculated on this computer from the contribution records you have imported or captured.')),
    btn('Customize', { icon: 'gear', on: customize })), h('div', { class: 'grid', style: 'gap:16px' }, state.settings.widgets.filter(x => x.on).map(x => {
      const el = W[x.id](); return ['stats'].includes(x.id) ? el : el;
    }))));
  // pair up chart widgets in two columns on wide screens
  const page = root.firstChild.lastChild; page.style.gridTemplateColumns = 'repeat(auto-fit,minmax(min(100%,520px),1fr))';
  [...page.children].forEach((el, i) => { const id = state.settings.widgets.filter(x => x.on)[i].id; if (['stats', 'coverage', 'summaries'].includes(id)) el.style.gridColumn = '1/-1'; });
}
