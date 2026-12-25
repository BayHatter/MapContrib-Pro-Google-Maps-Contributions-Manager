import { TYPES, toISO } from './records.js';

export function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false; t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else f += c;
  }
  row.push(f); if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
}
function csvObjects(text) {
  const rows = parseCSV(text); if (rows.length < 2) return [];
  const head = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').replace(/^'(?=[=+\-@\t\r])/, '')])));
}
// Flatten nested objects into a case-insensitive map keyed by leaf name (first wins) and dotted path.
function flatten(o, out = {}, path = '') {
  for (const [k, v] of Object.entries(o || {})) {
    const lk = k.toLowerCase(), p = path ? path + '.' + lk : lk;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, out, p);
    else { if (!(p in out)) out[p] = v; if (!(lk in out)) out[lk] = v; }
  }
  return out;
}
const pick = (f, names) => { for (const n of names) { const v = f[n]; if (v !== undefined && v !== null && v !== '') return v; } return undefined; };

const HINTS = [[/review|rating/i, 'review'], [/photo|image/i, 'photo'], [/video/i, 'video'], [/answer|question|q&a|qa/i, 'answer'], [/edit|suggest/i, 'edit'], [/place|added|contribution/i, 'place']];
const hintFromName = n => { for (const [re, t] of HINTS) if (re.test(n)) return t; return null; };

export function mapObject(o, hint) {
  const f = flatten(o);
  let type = pick(f, ['type']); type = TYPES.includes(String(type).toLowerCase()) ? String(type).toLowerCase() : null;
  const rating = pick(f, ['five_star_rating_published', 'star_rating', 'rating', 'stars', 'five_star_rating']);
  const text = pick(f, ['review_text_published', 'review_text', 'text', 'comment', 'answer', 'content', 'description']);
  const question = pick(f, ['question', 'question_text']);
  const mediaUrl = pick(f, ['mediaurl', 'media_url', 'photo_url', 'image_url', 'video_url', 'imageurl', 'src']);
  if (!type) type = hint || (question ? 'answer' : rating != null ? 'review' : mediaUrl ? 'photo' : 'place');
  const coords = f['geometry.coordinates'] || (o.__geo && o.__geo.coordinates);
  const lat = pick(f, ['latitude', 'lat', 'geo_coordinates.latitude']) ?? (Array.isArray(coords) ? coords[1] : undefined);
  const lng = pick(f, ['longitude', 'lng', 'lon', 'geo_coordinates.longitude']) ?? (Array.isArray(coords) ? coords[0] : undefined);
  const tags = pick(f, ['tags']);
  return {
    type, title: pick(f, ['location.name', 'name', 'title', 'business', 'business_name', 'place', 'place_name']) || '',
    address: pick(f, ['location.address', 'address']) || '', category: pick(f, ['category', 'categories', 'primary_category']) || '',
    placeUrl: pick(f, ['google_maps_url', 'placeurl', 'place_url', 'maps_url', 'map_url', 'url', 'link']) || '',
    date: toISO(pick(f, ['date', 'timestamp', 'created', 'created_at', 'time', 'published', 'publishedat', 'review_date', 'upload_date'])),
    rating, text: text || '', question: question || '', mediaUrl: mediaUrl || '', thumb: pick(f, ['thumb', 'thumbnail']) || '',
    status: String(pick(f, ['status']) || '').toLowerCase(), editKind: String(pick(f, ['editkind', 'edit_kind', 'edit_type']) || '').toLowerCase(),
    lat, lng, externalId: pick(f, ['externalid', 'review_id', 'id_external']) || '',
    tags: typeof tags === 'string' ? tags.split(/[;,]/).map(s => s.trim()).filter(Boolean) : (Array.isArray(tags) ? tags : []),
    note: pick(f, ['note', 'private_note']) || '', fav: /^(true|yes|1)$/i.test(String(pick(f, ['fav', 'favorite']) || '')),
    collections: typeof f.collections === 'string' ? f.collections.split(/;/).map(s => s.trim()).filter(Boolean) : [], folder: pick(f, ['folder']) || ''
  };
}
function* walk(j) {
  if (Array.isArray(j)) { for (const x of j) if (x && typeof x === 'object') yield x; return; }
  if (!j || typeof j !== 'object') return;
  if (Array.isArray(j.features)) { for (const ft of j.features) yield { ...(ft.properties || {}), __geo: ft.geometry }; return; }
  for (const k of Object.keys(j)) if (Array.isArray(j[k])) for (const x of j[k]) if (x && typeof x === 'object') yield x;
}
const SKIP = /saved|starred|labeled|commute|timeline|location.?history|settings|archive_browser|manifest/i;

// Returns {records, files:[{name,count,skipped}], backup?:object, errors:[]}
export function parseFiles(files) {
  const res = { records: [], files: [], errors: [] };
  for (const { name, text } of files) {
    const base = name.split('/').pop();
    if (SKIP.test(name)) { res.files.push({ name, count: 0, skipped: 'Not a contribution file' }); continue; }
    try {
      let items;
      if (/\.csv$/i.test(base)) items = csvObjects(text);
      else {
        const j = JSON.parse(text);
        if (j && j.format === 'mapcontrib-pro-backup') { res.backup = j; res.files.push({ name, count: 0, skipped: 'Full backup – use Restore in Backup & Export' }); continue; }
        items = [...walk(j)];
      }
      const hint = hintFromName(name);
      const recs = items.map(o => mapObject(o, hint));
      res.records.push(...recs); res.files.push({ name, count: recs.length });
    } catch (e) { res.errors.push(`${base}: ${e.message}`); res.files.push({ name, count: 0, skipped: 'Could not be read' }); }
  }
  return res;
}

export async function readZip(buf) {
  const u = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder();
  let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a valid ZIP file');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name.endsWith('/') || !/\.(json|csv)$/i.test(name)) continue;
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u.subarray(start, start + csize);
    let bytes;
    if (method === 0) bytes = data;
    else if (method === 8) bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else continue;
    out.push({ name, text: dec.decode(bytes) });
  }
  return out;
}
