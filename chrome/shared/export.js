import { TYPES, TYPE_PLURAL } from './records.js';
export const COLUMNS = ['type', 'title', 'date', 'rating', 'text', 'question', 'address', 'category', 'placeUrl', 'mediaUrl', 'status', 'editKind', 'tags', 'note', 'fav', 'collections', 'folder', 'source', 'id'];
const cell = (r, k) => { const v = r[k]; if (k === 'tags' || k === 'collections') return (v || []).join('; '); if (k === 'fav') return v ? 'yes' : ''; return v == null ? '' : String(v); };
const csvEsc = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function rowsToCSV(header, rows, excel) {
  const body = [header, ...rows].map(r => r.map(csvEsc).join(',')).join('\r\n') + '\r\n';
  return excel ? '\uFEFF' + body : body;
}
export const toCSV = (records, { excel = false, columns = COLUMNS } = {}) => rowsToCSV(columns, records.map(r => columns.map(k => cell(r, k))), excel);
export const toJSON = records => JSON.stringify({ format: 'mapcontrib-pro-export', version: 1, exportedAt: new Date().toISOString(), count: records.length, records }, null, 2);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Generic printable report. sections: [{title, columns:[...], rows:[[...]]}]
export function buildReport({ title, subtitle = '', summary = [], sections = [] }) {
  const css = 'body{font:14px/1.5 system-ui,Segoe UI,sans-serif;color:#15231e;margin:32px;max-width:1100px}h1{font:600 26px Georgia,serif;margin:0 0 4px}h2{font:600 18px Georgia,serif;margin:28px 0 8px;border-bottom:2px solid #1b6fa8;padding-bottom:4px}.sub{color:#5c6b64;margin-bottom:16px}.sum{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0}.sum div{border:1px solid #d6dcd3;border-radius:8px;padding:8px 14px;min-width:110px}.sum b{display:block;font:600 22px Georgia,serif}table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border:1px solid #d6dcd3;padding:5px 8px;text-align:left;vertical-align:top}th{background:#eef1eb}tr{break-inside:avoid}.foot{margin-top:28px;color:#5c6b64;font-size:12px}@media print{body{margin:12mm}}';
  const sum = summary.length ? `<div class="sum">${summary.map(([k, v]) => `<div><b>${esc(v)}</b>${esc(k)}</div>`).join('')}</div>` : '';
  const secs = sections.map(s => `<h2>${esc(s.title)}</h2><table><thead><tr>${s.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${s.columns.length}">No records</td></tr>`}</tbody></table>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body><h1>${esc(title)}</h1><div class="sub">${esc(subtitle)} Generated ${esc(new Date().toLocaleString())}</div>${sum}${secs}<div class="foot">Created locally by MapContrib Pro. Contains metadata only; Google-hosted photos and videos are not included.</div></body></html>`;
}
export function recordsReport(records, title = 'Contributions report') {
  const sections = [];
  for (const t of TYPES) {
    const list = records.filter(r => r.type === t); if (!list.length) continue;
    sections.push({ title: `${TYPE_PLURAL[t]} (${list.length})`, columns: ['Business / title', 'Date', 'Rating', 'Text', 'Address', 'Status', 'Tags', 'Note'],
      rows: list.map(r => [r.title, r.date ? r.date.slice(0, 10) : '', r.rating ?? '', r.text || r.question, r.address, r.status === 'unknown' ? '' : r.status, (r.tags || []).join(', '), r.note]) });
  }
  return buildReport({ title, subtitle: `${records.length} records.`, summary: TYPES.map(t => [TYPE_PLURAL[t], records.filter(r => r.type === t).length]), sections });
}
export function stamp() { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
export function download(name, mime, data) {
  const u = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
export function printHTML(html) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  f.srcdoc = html; f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 60000); } };
  document.body.append(f);
}
