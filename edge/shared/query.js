import { hasLocation } from './records.js';
const hay = r => (r.title + ' ' + r.text + ' ' + r.question + ' ' + r.address + ' ' + r.category + ' ' + (r.tags || []).join(' ') + ' ' + r.note + ' ' + r.folder).toLowerCase();
export function matches(r, f, c = {}) {
  if (f.types && f.types.length && !f.types.includes(r.type)) return false;
  if (f.q) { const h = hay(r); for (const t of f.q.toLowerCase().split(/\s+/).filter(Boolean)) if (!h.includes(t)) return false; }
  if (f.from && (!r.date || r.date < f.from)) return false;
  if (f.to && (!r.date || r.date > f.to + 'T23:59:59.999Z')) return false;
  if (f.ratingMin && !(r.rating >= +f.ratingMin)) return false;
  if (f.ratingMax && !(r.rating <= +f.ratingMax)) return false;
  if (f.rating && Math.round(r.rating || 0) !== +f.rating) return false;
  if (f.category && !r.category.toLowerCase().includes(f.category.toLowerCase())) return false;
  if (f.location && !(r.address + ' ' + r.title).toLowerCase().includes(f.location.toLowerCase())) return false;
  if (f.status && r.status !== f.status) return false;
  if (f.editKind && r.editKind !== f.editKind) return false;
  if (f.tag && !(r.tags || []).includes(f.tag)) return false;
  if (f.collection && !(r.collections || []).includes(f.collection)) return false;
  if (f.folder && r.folder !== f.folder) return false;
  if (f.fav && !r.fav) return false;
  if (f.bookmark && !r.bookmark) return false;
  if (f.revisit && !r.revisit) return false;
  if (f.hasNote && !r.note) return false;
  if (f.flag) {
    if (f.flag === 'notext' && !(r.type === 'review' && !r.text)) return false;
    if (f.flag === 'outdated') { const lim = Date.now() - (c.outdatedMonths || 24) * 2629800000; if (!(r.date && Date.parse(r.date) < lim)) return false; }
    if (f.flag === 'nolocation' && hasLocation(r)) return false;
    if (f.flag === 'duplicate' && !(c.dups && c.dups.has(r.id))) return false;
    if (f.flag === 'edited' && !(r.history && r.history.length)) return false;
    if (f.flag === 'undated' && r.date) return false;
  }
  return true;
}
export function sortRecords(list, sort, q) {
  const d = r => r.date || '';
  const s = {
    newest: (a, b) => d(b).localeCompare(d(a)), oldest: (a, b) => (d(a) || '9').localeCompare(d(b) || '9'),
    name: (a, b) => a.title.localeCompare(b.title), high: (a, b) => (b.rating || 0) - (a.rating || 0), low: (a, b) => (a.rating || 9) - (b.rating || 9)
  };
  if (sort === 'relevance' && q) {
    const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
    const score = r => toks.reduce((n, t) => n + (r.title.toLowerCase().includes(t) ? 3 : 0) + ((r.tags || []).join(' ').toLowerCase().includes(t) ? 2 : 0) + (r.text.toLowerCase().includes(t) ? 1 : 0), 0);
    return list.map(r => [score(r), r]).sort((a, b) => b[0] - a[0] || d(b[1]).localeCompare(d(a[1]))).map(x => x[1]);
  }
  return [...list].sort(s[sort] || s.newest);
}
