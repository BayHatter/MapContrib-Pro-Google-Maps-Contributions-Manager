const live = [];
export const clearCharts = () => { live.length = 0; };
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => live.forEach(f => f()), 150); });
const css = n => (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim() || '#888';
function mk(box, height, label, draw) {
  const c = document.createElement('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); box.replaceChildren(c);
  const run = () => {
    const w = Math.max(260, box.clientWidth || 600), dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = height * dpr; c.style.width = w + 'px'; c.style.height = height + 'px';
    const g = c.getContext && c.getContext('2d'); if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, height); g.font = '12px system-ui,sans-serif';
    draw(g, w, height, { ink: css('--muted'), line: css('--line'), fg: css('--ink'), pal: [1, 2, 3, 4, 5, 6].map(i => css('--c' + i)) });
  };
  live.push(run); run();
}
const nice = v => { if (v <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
function axes(g, w, hgt, t, labels, max, L = 40, B = 24) {
  const top = 10, ph = hgt - top - B, pw = w - L - 10; g.strokeStyle = t.line; g.fillStyle = t.ink; g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) { const y = top + ph - ph * i / 4; g.beginPath(); g.moveTo(L, y); g.lineTo(w - 10, y); g.stroke(); g.fillText(String(Math.round(max * i / 4 * 10) / 10), L - 6, y); }
  g.textAlign = 'center'; g.textBaseline = 'top'; const step = Math.max(1, Math.ceil(labels.length / Math.max(1, Math.floor(pw / 56))));
  labels.forEach((l, i) => { if (i % step === 0) g.fillText(String(l), L + pw * (i + .5) / labels.length, hgt - B + 6); });
  return { L, top, ph, pw };
}
export function barChart(box, { labels, series, stacked = false, height = 240, label = 'Bar chart' }) {
  mk(box, height, label, (g, w, hh, t) => {
    const n = labels.length; if (!n) return;
    const totals = labels.map((_, i) => stacked ? series.reduce((s, x) => s + x.values[i], 0) : Math.max(...series.map(x => x.values[i])));
    const max = nice(Math.max(1, ...totals)), a = axes(g, w, hh, t, labels, max), slot = a.pw / n, gap = Math.min(6, slot * .2);
    labels.forEach((_, i) => {
      let y0 = a.top + a.ph; const bw = stacked ? slot - gap : (slot - gap) / series.length;
      series.forEach((s, si) => {
        const v = s.values[i]; if (!v) return; const bh = a.ph * v / max; g.fillStyle = s.color || t.pal[si % 6];
        if (stacked) { g.fillRect(a.L + slot * i + gap / 2, y0 - bh, bw, bh); y0 -= bh; } else g.fillRect(a.L + slot * i + gap / 2 + bw * si, a.top + a.ph - bh, bw, bh);
      });
    });
    legend(g, series, t, w);
  });
}
function legend(g, series, t, w) {
  if (series.length < 2) return; let x = 50; g.textAlign = 'left'; g.textBaseline = 'middle';
  series.forEach((s, i) => { g.fillStyle = s.color || t.pal[i % 6]; g.fillRect(x, 4, 10, 10); g.fillStyle = t.fg; g.fillText(s.name, x + 14, 9); x += g.measureText(s.name).width + 34; });
}
export function lineChart(box, { labels, series, area = false, height = 240, label = 'Line chart' }) {
  mk(box, height, label, (g, w, hh, t) => {
    const n = labels.length; if (!n) return; const max = nice(Math.max(1, ...series.flatMap(s => s.values))), a = axes(g, w, hh, t, labels, max);
    series.forEach((s, si) => {
      const col = s.color || t.pal[si % 6], X = i => a.L + a.pw * (n === 1 ? .5 : i / (n - 1) * (1 - 1 / n) + .5 / n), Y = v => a.top + a.ph - a.ph * v / max;
      g.beginPath(); s.values.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.strokeStyle = col; g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke();
      if (area) { g.lineTo(X(n - 1), a.top + a.ph); g.lineTo(X(0), a.top + a.ph); g.closePath(); g.globalAlpha = .15; g.fillStyle = col; g.fill(); g.globalAlpha = 1; }
      if (n <= 40) { g.fillStyle = col; s.values.forEach((v, i) => { g.beginPath(); g.arc(X(i), Y(v), 3, 0, 7); g.fill(); }); }
    });
    legend(g, series, t, w);
  });
}
export function donutChart(box, { labels, values, height = 220, label = 'Donut chart' }) {
  mk(box, height, label, (g, w, hh, t) => {
    const total = values.reduce((a, b) => a + b, 0); if (!total) return;
    const r = Math.min(hh / 2 - 8, w / 3), cx = r + 12, cy = hh / 2; let ang = -Math.PI / 2;
    values.forEach((v, i) => { const da = v / total * Math.PI * 2; g.beginPath(); g.arc(cx, cy, r, ang, ang + da); g.arc(cx, cy, r * .58, ang + da, ang, true); g.closePath(); g.fillStyle = t.pal[i % 6]; g.fill(); ang += da; });
    g.textAlign = 'left'; g.textBaseline = 'middle'; labels.slice(0, 8).forEach((l, i) => { const y = 20 + i * 22, x = cx + r + 24; g.fillStyle = t.pal[i % 6]; g.fillRect(x, y - 5, 10, 10); g.fillStyle = t.fg; g.fillText(`${l} – ${values[i]} (${Math.round(values[i] / total * 100)}%)`, x + 16, y); });
  });
}
export function hbarChart(box, { labels, values, color, label = 'Bar chart' }) {
  const rows = labels.length, height = Math.max(120, rows * 26 + 12);
  mk(box, height, label, (g, w, hh, t) => {
    const max = Math.max(1, ...values), L = Math.min(190, w * .4);
    labels.forEach((l, i) => { const y = 6 + i * 26; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = t.fg; let s = String(l); while (g.measureText(s).width > L - 8 && s.length > 3) s = s.slice(0, -2); g.fillText(s === String(l) ? s : s + '…', L - 6, y + 10);
      g.fillStyle = color || t.pal[0]; const bw = (w - L - 50) * values[i] / max; g.fillRect(L, y + 2, Math.max(2, bw), 16); g.textAlign = 'left'; g.fillStyle = t.ink; g.fillText(String(values[i]), L + Math.max(2, bw) + 6, y + 10); });
  });
}
