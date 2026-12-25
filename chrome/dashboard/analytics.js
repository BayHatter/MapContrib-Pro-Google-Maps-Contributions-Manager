import { h, btn, field, select, chip, tabs, emptyState, toast } from './ui.js';
import { state } from './state.js';
import { TYPES, TYPE_PLURAL } from '../shared/records.js';
import { series, counts, streaks, milestones, groupCount, ratingDist, dayKey, keyFor, startOfDay, endOfDay } from '../shared/stats.js';
import { barChart, lineChart, donutChart, hbarChart } from './charts.js';
import { buildReport, rowsToCSV, download, printHTML, stamp } from '../shared/export.js';
import { fmtDate } from './ui.js';

const RANGES = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['all', 'All time'], ['custom', 'Custom range']];
export function renderAnalytics(root) {
  const recs = state.records.filter(r => r.date);
  const st = { range: '365', gran: 'monthly', from: '', to: '' };
  const out = h('div', {});
  const bounds = () => {
    const to = st.range === 'custom' && st.to ? new Date(st.to + 'T12:00:00') : new Date();
    let from;
    if (st.range === 'all') from = recs.length ? new Date(recs.map(r => r.date).sort()[0]) : new Date();
    else if (st.range === 'custom') from = st.from ? new Date(st.from + 'T12:00:00') : new Date(to.getTime() - 365 * 864e5);
    else from = new Date(to.getTime() - (+st.range) * 864e5);
    return [from, to];
  };
  function draw() {
    if (!recs.length) return out.replaceChildren(emptyState({ title: 'No dated contributions to analyze', text: 'Analytics use contribution dates. Import your Google Takeout data or capture items from your contributions page first.', action: h('a', { class: 'btn pri', href: '#/sources' }, 'Add data') }));
    const [from, to] = bounds(); let gran = st.gran;
    const span = (to - from) / 864e5; if (gran === 'daily' && span > 400) gran = 'weekly';
    const inRange = recs.filter(r => { const t = new Date(r.date); return t >= startOfDay(from) && t <= endOfDay(to); });
    const s = series(recs, from, to, gran), c = counts(inRange), box = () => h('div', { class: 'chart' });
    const b1 = box(), b2 = box(), b3 = box(), b4 = box(), b5 = box(), b6 = box(), b7 = box(), b8 = box();
    const rd = ratingDist(inRange), cats = groupCount(inRange, r => r.category).slice(0, 10);
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(() => 0), mo = new Array(12).fill(0);
    inRange.forEach(r => { const d = new Date(r.date); wd[(d.getDay() + 6) % 7]++; mo[d.getMonth()]++; });
    const topPeriods = s.labels.map((l, i) => [l, s.total[i]]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const sk = streaks(recs), ms = milestones(state.records);
    const years = [...new Set(recs.map(r => new Date(r.date).getFullYear()))].sort();
    const now = new Date(), tm = keyFor(now, 'monthly'), pm = keyFor(new Date(now.getFullYear(), now.getMonth() - 1, 1), 'monthly');
    const mcount = (k, t) => recs.filter(r => r.type === t && keyFor(r.date, 'monthly') === k).length;
    let acc = 0;
    const act = TYPES.filter(t => s.by[t].some(Boolean));
    out.replaceChildren(
      h('div', { class: 'stats', style: 'margin-bottom:16px' }, h('div', { class: 'stat' }, h('b', {}, c.total), h('span', {}, 'Contributions in range')), ...TYPES.filter(t => c[t]).map((t, i) => h('div', { class: 'stat', style: `border-left-color:var(--c${i % 6 + 1})` }, h('b', {}, c[t]), h('span', {}, TYPE_PLURAL[t]))), h('div', { class: 'stat' }, h('b', {}, sk.current + ' / ' + sk.longest), h('span', {}, 'Streak now / longest (days)'))),
      h('div', { class: 'grid g2' },
        h('div', { class: 'card' }, h('h2', {}, `Contributions per ${gran.replace('ly', '').replace('dai', 'day').replace('week', 'week')}`), gran !== st.gran ? h('p', { class: 'small' }, 'Range is long, so weekly buckets are shown.') : null, b1),
        h('div', { class: 'card' }, h('h2', {}, 'Growth over time'), b2),
        h('div', { class: 'card' }, h('h2', {}, 'Review rating distribution'), rd.some(Boolean) ? b3 : h('p', { class: 'sub' }, 'No rated reviews in this range.')),
        h('div', { class: 'card' }, h('h2', {}, 'Photos contributed over time'), s.by.photo.some(Boolean) ? b4 : h('p', { class: 'sub' }, 'No dated photos in this range.')),
        h('div', { class: 'card' }, h('h2', {}, 'Contributions by type'), b5),
        h('div', { class: 'card' }, h('h2', {}, 'Contributions by place category'), cats.length ? b6 : h('p', { class: 'sub' }, 'Category data is not available for these records.')),
        h('div', { class: 'card' }, h('h2', {}, 'Most active periods'), h('p', { class: 'small' }, 'By weekday'), b7, h('p', { class: 'small' }, 'By month of year'), b8, h('ul', { class: 'list' }, topPeriods.map(([l, n]) => h('li', {}, h('b', {}, l), n + ' contributions')))),
        h('div', { class: 'card' }, h('h2', {}, 'Streaks & milestones'), h('p', {}, `Longest streak: `, h('b', {}, sk.longest + ' days'), ` · Current: `, h('b', {}, sk.current + ' days'), ` · Active days: `, h('b', {}, sk.activeDays)), h('p', { class: 'small' }, 'Streaks use the day of each contribution date that exists in your records.'),
          h('ul', { class: 'list' }, ms.map(m => h('li', {}, m.reached ? chip('Reached', 'ok') : chip('Not yet'), h('b', {}, m.n + ' contributions'), h('span', { class: 'small' }, m.date ? fmtDate(m.date) : ''))))),
        h('div', { class: 'card' }, h('h2', {}, 'Monthly performance comparison'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Type', 'Previous month', 'This month', 'Change'].map(x => h('th', {}, x)))), h('tbody', {}, TYPES.map(t => { const a = mcount(pm, t), b = mcount(tm, t); return h('tr', {}, h('td', {}, TYPE_PLURAL[t]), h('td', {}, a), h('td', {}, b), h('td', {}, (b - a > 0 ? '+' : '') + (b - a))); }))))),
        h('div', { class: 'card' }, h('h2', {}, 'Year-over-year comparison'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Type'), years.map(y => h('th', {}, y)))), h('tbody', {}, TYPES.map(t => h('tr', {}, h('td', {}, TYPE_PLURAL[t]), years.map(y => h('td', {}, recs.filter(r => r.type === t && new Date(r.date).getFullYear() === y).length)))), h('tr', {}, h('td', {}, h('b', {}, 'Total')), years.map(y => h('td', {}, h('b', {}, recs.filter(r => new Date(r.date).getFullYear() === y).length))))))))
      ));
    setTimeout(() => {
      barChart(b1, { labels: s.labels, stacked: true, series: act.map(t => ({ name: TYPE_PLURAL[t], values: s.by[t] })), label: 'Contributions per period' });
      lineChart(b2, { labels: s.labels, area: true, series: [{ name: 'Cumulative', values: s.total.map(n => (acc += n)) }], label: 'Cumulative contributions' });
      if (rd.some(Boolean)) barChart(b3, { labels: ['1★', '2★', '3★', '4★', '5★'], series: [{ name: 'Reviews', values: rd, color: 'var(--c4)' }], label: 'Rating distribution' });
      if (s.by.photo.some(Boolean)) barChart(b4, { labels: s.labels, series: [{ name: 'Photos', values: s.by.photo }], label: 'Photos over time' });
      const ty = TYPES.filter(t => c[t]); donutChart(b5, { labels: ty.map(t => TYPE_PLURAL[t]), values: ty.map(t => c[t]), label: 'Contributions by type' });
      if (cats.length) hbarChart(b6, { labels: cats.map(x => x[0]), values: cats.map(x => x[1]), label: 'Contributions by category' });
      barChart(b7, { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], series: [{ name: 'x', values: wd }], height: 170, label: 'Contributions by weekday' });
      barChart(b8, { labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], series: [{ name: 'x', values: mo }], height: 170, label: 'Contributions by month' });
    });
    st.cur = { from, to, gran, s, c };
  }
  const refresh = () => { draw(); custom.style.display = st.range === 'custom' ? 'flex' : 'none'; };
  const custom = h('div', { class: 'row', style: 'display:none' }, field('From', h('input', { type: 'date', onchange: e => { st.from = e.target.value; refresh(); } })), field('To', h('input', { type: 'date', onchange: e => { st.to = e.target.value; refresh(); } })));
  const report = fmt => {
    const cur = st.cur; if (!cur) return;
    const rows = cur.s.labels.map((l, i) => [l, ...TYPES.map(t => cur.s.by[t][i]), cur.s.total[i]]), head = ['Period', ...TYPES.map(t => TYPE_PLURAL[t]), 'Total'];
    const n = `mapcontrib-analytics-${stamp()}`;
    if (fmt === 'csv') download(n + '.csv', 'text/csv;charset=utf-8', rowsToCSV(head, rows, true));
    else { const html = buildReport({ title: 'Contribution analytics report', subtitle: `${dayKey(cur.from)} to ${dayKey(cur.to)} (${cur.gran}).`, summary: [['Contributions', cur.c.total], ...TYPES.filter(t => cur.c[t]).map(t => [TYPE_PLURAL[t], cur.c[t]])], sections: [{ title: 'Contributions per period', columns: head, rows }] }); if (fmt === 'html') download(n + '.html', 'text/html;charset=utf-8', html); else { printHTML(html); toast('In the print dialog, choose "Save as PDF".'); } }
  };
  root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'row sp' }, h('div', {}, h('h1', {}, 'Contribution Analytics'), h('p', { class: 'sub' }, 'Charts and statistics from the dated records stored on this computer.')),
    h('div', { class: 'row' }, btn('Report CSV', { icon: 'download', on: () => report('csv') }), btn('Report HTML', { icon: 'download', on: () => report('html') }), btn('Report PDF', { icon: 'download', on: () => report('pdf') }))),
    h('div', { class: 'filters' }, field('Date range', select(RANGES, st.range, v => { st.range = v; refresh(); })), field('Group by', select([['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Annual']], st.gran, v => { st.gran = v; refresh(); })), custom), out));
  draw();
}
