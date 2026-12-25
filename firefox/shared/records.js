import { getAll, putMany } from './db.js';
export const TYPES = ['review', 'photo', 'video', 'answer', 'place', 'edit'];
export const TYPE_LABEL = { review: 'Review', photo: 'Photo', video: 'Video', answer: 'Answer', place: 'Added place', edit: 'Place edit' };
export const TYPE_PLURAL = { review: 'Reviews', photo: 'Photos', video: 'Videos', answer: 'Answers', place: 'Places added', edit: 'Place edits' };
export const STATUSES = ['approved', 'pending', 'rejected', 'unknown'];
export const EDIT_KINDS = ['address', 'hours', 'contact', 'category', 'name', 'other', ''];

export function hash(str) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b + c, 0x85ebca6b) ^ (b >>> 13); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
const S = (v, max = 5000) => v == null ? '' : String(v).trim().slice(0, max);
const norm = v => S(v).toLowerCase().replace(/\s+/g, ' ');
const arr = (v, n = 100) => Array.isArray(v) ? [...new Set(v.map(x => S(x, 60)).filter(Boolean))].slice(0, n) : [];
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const rating = v => { const n = parseFloat(v); return n >= 1 && n <= 5 ? Math.round(n * 10) / 10 : null; };
export function safeUrl(v) { const s = S(v, 2000); return /^https?:\/\//i.test(s) ? s : ''; }
export function toISO(v) {
  if (v == null || v === '') return '';
  let d;
  if (typeof v === 'number') d = new Date(v > 1e12 ? v : v * 1000);
  else if (typeof v === 'object' && v.seconds) d = new Date(v.seconds * 1000);
  else { const t = String(v).trim(); d = /^\d{10,13}$/.test(t) ? new Date(+t > 1e12 ? +t : +t * 1000) : new Date(t); }
  return isNaN(d) ? '' : d.toISOString();
}
export const baseMedia = u => (u || '').replace(/=[whsk]\d[^/?#=]*$/, '');
export const isGoogleMedia = u => /^https:\/\/[a-z0-9-]+\.(googleusercontent|ggpht)\.com\//i.test(u || '');
export const originalUrl = u => isGoogleMedia(u) ? baseMedia(u) + '=s0' : u;

export function recordId(r) {
  let key;
  if (r.externalId) key = [r.type, r.externalId].join('|');
  else if (r.type === 'photo' || r.type === 'video') key = [r.type, baseMedia(r.mediaUrl) || (r.placeUrl + '|' + norm(r.title) + '|' + r.date.slice(0, 10))].join('|');
  else if (r.type === 'review') key = [r.type, r.placeUrl.split('?')[0], norm(r.title)].join('|');
  else key = [r.type, r.placeUrl.split('?')[0], norm(r.title), r.date.slice(0, 10), r.editKind, norm(r.question)].join('|');
  return 'r_' + hash(key);
}

export function normalizeRecord(r, source = 'manual') {
  if (!r || typeof r !== 'object' || !TYPES.includes(r.type)) return null;
  const type = r.type;
  const rec = {
    type, title: S(r.title, 300), placeUrl: safeUrl(r.placeUrl), address: S(r.address, 500), category: S(r.category, 120),
    date: toISO(r.date), dateApprox: !!r.dateApprox, rating: rating(r.rating), text: S(r.text, 20000), question: S(r.question, 1000),
    mediaUrl: safeUrl(r.mediaUrl), thumb: safeUrl(r.thumb), status: STATUSES.includes(r.status) ? r.status : 'unknown',
    editKind: EDIT_KINDS.includes(r.editKind) ? r.editKind : (type === 'edit' ? 'other' : ''),
    lat: num(r.lat), lng: num(r.lng), externalId: S(r.externalId, 200), source: S(r.source || source, 20) || source,
    tags: arr(r.tags), note: S(r.note, 5000), fav: !!r.fav, bookmark: !!r.bookmark, revisit: !!r.revisit,
    collections: arr(r.collections, 50), folder: S(r.folder, 100),
    history: Array.isArray(r.history) ? r.history.slice(-30).map(h => ({ at: +h.at || 0, text: S(h.text), rating: rating(h.rating), status: S(h.status, 20) })) : [],
    addedAt: +r.addedAt || Date.now(), updatedAt: +r.updatedAt || Date.now()
  };
  if (!rec.title && !rec.text && !rec.mediaUrl && !rec.placeUrl) return null;
  rec.id = typeof r.id === 'string' && /^r_[a-z0-9]+$/.test(r.id) ? r.id : recordId(rec);
  return rec;
}

const union = (a, b) => [...new Set([...(a || []), ...(b || [])])];
export function mergeRecord(old, inc) {
  const out = { ...old }; let changed = false;
  for (const k of ['title', 'placeUrl', 'address', 'category', 'status', 'editKind', 'mediaUrl', 'thumb', 'question', 'lat', 'lng']) {
    const v = inc[k];
    if (v !== undefined && v !== null && v !== '' && v !== 'unknown' && v !== old[k]) { out[k] = v; changed = true; }
  }
  if (inc.date && inc.date !== old.date && !(inc.dateApprox && old.date)) { out.date = inc.date; out.dateApprox = inc.dateApprox; changed = true; }
  const textDiff = inc.text && inc.text !== old.text, ratingDiff = inc.rating != null && inc.rating !== old.rating;
  const statusDiff = inc.status !== 'unknown' && inc.status !== old.status && old.status !== 'unknown';
  if (textDiff || ratingDiff || statusDiff) {
    out.history = [...(old.history || []), { at: Date.now(), text: old.text || '', rating: old.rating ?? null, status: old.status }].slice(-30);
    if (textDiff) out.text = inc.text;
    if (ratingDiff) out.rating = inc.rating;
    changed = true;
  }
  const tags = union(old.tags, inc.tags), cols = union(old.collections, inc.collections);
  if (tags.length !== (old.tags || []).length) { out.tags = tags; changed = true; }
  if (cols.length !== (old.collections || []).length) { out.collections = cols; changed = true; }
  if (!old.note && inc.note) { out.note = inc.note; changed = true; }
  for (const k of ['fav', 'bookmark', 'revisit']) if (!old[k] && inc[k]) { out[k] = true; changed = true; }
  if (!old.folder && inc.folder) { out.folder = inc.folder; changed = true; }
  if (changed) out.updatedAt = Date.now();
  return { rec: out, changed };
}

export async function upsertRecords(list, source) {
  const existing = new Map((await getAll('records')).map(r => [r.id, r]));
  const rep = { added: 0, updated: 0, unchanged: 0, invalid: 0, byType: {} };
  const out = [], seen = new Set();
  for (const raw of list || []) {
    const n = normalizeRecord(raw, source);
    if (!n) { rep.invalid++; continue; }
    if (seen.has(n.id)) { rep.unchanged++; continue; }
    seen.add(n.id);
    const old = existing.get(n.id);
    if (!old) { out.push(n); rep.added++; rep.byType[n.type] = (rep.byType[n.type] || 0) + 1; }
    else { const { rec, changed } = mergeRecord(old, n); if (changed) { out.push(rec); rep.updated++; } else rep.unchanged++; }
  }
  if (out.length) await putMany('records', out);
  return rep;
}

// Duplicate detection among locally stored records. Returns Map(id -> groupKey) for members of groups > 1.
export function findDuplicates(records) {
  const groups = new Map();
  const add = (k, id) => { if (k) (groups.get(k) || groups.set(k, []).get(k)).push(id); };
  for (const r of records) {
    if (r.type === 'photo' || r.type === 'video') {
      add(r.mediaUrl ? 'm|' + baseMedia(r.mediaUrl) : '', r.id);
      // same place + identical timestamp (with a real time of day) is very likely the same upload
      if (r.title && /T(?!00:00:00)\d\d:\d\d:\d\d/.test(r.date)) add('p|' + r.type + '|' + norm(r.title) + '|' + r.date, r.id);
    } else if (r.type === 'review' && r.text) add('r|' + norm(r.title) + '|' + hash(norm(r.text)), r.id);
    else if (r.type === 'answer' && r.text) add('a|' + norm(r.question) + '|' + hash(norm(r.text)), r.id);
    else if (r.title) add([r.type, norm(r.title), r.date.slice(0, 10), r.editKind].join('|'), r.id);
  }
  const out = new Map();
  for (const [k, ids] of groups) if (ids.length > 1) for (const id of ids) out.set(id, k);
  return out;
}

export function mapsLink(r) {
  if (r.placeUrl) return r.placeUrl;
  const base = 'https://www.google.com/maps/search/?api=1&query=';
  if (r.lat != null && r.lng != null) return base + r.lat + ',' + r.lng;
  const q = [r.title, r.address].filter(Boolean).join(' ');
  return q ? base + encodeURIComponent(q) : '';
}
export const hasLocation = r => !!(r.placeUrl || r.address || (r.lat != null && r.lng != null) || (r.type !== 'photo' && r.title));
