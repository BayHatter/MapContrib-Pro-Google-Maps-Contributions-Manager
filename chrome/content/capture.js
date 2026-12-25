// MapContrib Pro – optional capture helper for YOUR OWN Google Maps contributions page.
// Reads only what is already visible on the page, only when you press the button. No hidden APIs, no auto-scrolling,
// no changes to Google Maps data. Everything is sent to the extension's local storage only.
(() => {
  if (window.__mapcontribLoaded) return; window.__mapcontribLoaded = true;
  const onContrib = () => /\/contrib\//.test(location.pathname);
  const REL = /(\d+|an?)\s+(day|week|month|year)s?\s+ago/i;
  const ABS = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2},?\s+\d{4}\b/i;
  const NOISE = /^(like|share|more|helpful|edit|delete|photos?|see (more|original)|translate|\d+ (likes?|photos?)|·|new|local guide)$/i;
  const MEDIA = /googleusercontent\.com|ggpht\.com/;

  function dateFrom(t) {
    const a = t.match(ABS); if (a) { const d = new Date(a[0].replace('.', '')); if (!isNaN(d)) return { date: d.toISOString(), approx: false }; }
    const m = t.match(REL); if (!m) return { date: '', approx: false };
    const n = /^an?$/i.test(m[1]) ? 1 : +m[1], d = new Date(), u = m[2].toLowerCase();
    if (u === 'day') d.setDate(d.getDate() - n); else if (u === 'week') d.setDate(d.getDate() - 7 * n); else if (u === 'month') d.setMonth(d.getMonth() - n); else d.setFullYear(d.getFullYear() - n);
    return { date: d.toISOString(), approx: true };
  }
  function pageKind() {
    const p = location.pathname;
    if (/\/photos/.test(p)) return 'photo'; if (/\/videos/.test(p)) return 'video'; if (/\/(answers|questions)/.test(p)) return 'answer';
    if (/\/edits/.test(p)) return 'edit'; if (/\/(places|added)/.test(p)) return 'place'; return 'review';
  }
  const lines = el => (el.innerText || '').split('\n').map(x => x.trim()).filter(Boolean);

  function fromCards(kind) {
    const out = [];
    document.querySelectorAll('[data-review-id]').forEach(card => {
      if (card.parentElement && card.parentElement.closest('[data-review-id]')) return;
      const ls = lines(card), a = card.querySelector('a[href*="/maps/place/"]');
      const title = ((a && (a.getAttribute('aria-label') || a.textContent)) || ls[0] || '').trim();
      const star = card.querySelector('[aria-label*="star" i],[aria-label*="out of 5" i]'), rm = star && (star.getAttribute('aria-label') || '').match(/(\d(?:\.\d)?)/);
      const dl = ls.find(l => ABS.test(l) || REL.test(l)) || '', d = dateFrom(dl);
      const text = ls.filter(l => l !== title && l !== dl && !NOISE.test(l) && !ABS.test(l) && !REL.test(l) && !/ · /.test(l) && l.length > 2).sort((x, y) => y.length - x.length)[0] || '';
      out.push({ type: kind === 'photo' || kind === 'video' ? 'review' : kind, title, placeUrl: a ? a.href : '', rating: rm ? +rm[1] : null, text, date: d.date, dateApprox: d.approx, externalId: card.getAttribute('data-review-id') });
    });
    return out;
  }
  function fromLinks(kind) {
    const out = [], seen = new Set();
    document.querySelectorAll('a[href*="/maps/place/"]').forEach(a => {
      if (seen.has(a.href)) return; seen.add(a.href);
      let c = a; for (let i = 0; i < 5 && c.parentElement; i++) { c = c.parentElement; if ((c.innerText || '').length > 40) break; }
      const ls = lines(c), title = (a.getAttribute('aria-label') || a.textContent || ls[0] || '').trim(), dl = ls.find(l => ABS.test(l) || REL.test(l)) || '', d = dateFrom(dl);
      const text = ls.filter(l => l !== title && l !== dl && !NOISE.test(l) && l.length > 2).sort((x, y) => y.length - x.length)[0] || '';
      out.push({ type: kind, title, placeUrl: a.href, text: kind === 'place' || kind === 'edit' ? '' : text, date: d.date, dateApprox: d.approx });
    });
    return out;
  }
  function fromMedia(kind) {
    const out = [], seen = new Set();
    const add = (src, el) => {
      if (!MEDIA.test(src) || seen.has(src)) return; seen.add(src);
      const a = el.closest('a'), lab = el.closest('[aria-label]');
      out.push({ type: kind, mediaUrl: src, thumb: src, title: (el.getAttribute('alt') || (lab && lab.getAttribute('aria-label')) || '').trim(), placeUrl: a && /\/maps\/place\//.test(a.href) ? a.href : '' });
    };
    document.querySelectorAll('img').forEach(img => { const w = img.naturalWidth || img.width; if (w && w < 80) return; add(img.currentSrc || img.src || '', img); });
    document.querySelectorAll('[style*="background-image"]').forEach(el => { const m = (el.getAttribute('style') || '').match(/url\(["']?([^"')]+)/); if (m) add(m[1], el); });
    return out;
  }
  function stats() {
    const t = (document.body.innerText || '').slice(0, 4000), s = {}, lv = t.match(/Level\s+(\d{1,2})/i), pt = t.match(/([\d,]{1,9})\s+points/i);
    if (lv) s.level = +lv[1]; if (pt) s.points = +pt[1].replace(/,/g, '');
    const map = { review: /([\d,]+)\s+(?:reviews?|ratings?)/i, photo: /([\d,]+)\s+photos?/i, video: /([\d,]+)\s+videos?/i, answer: /([\d,]+)\s+answers?/i, edit: /([\d,]+)\s+edits?/i };
    s.reported = {}; for (const [k, re] of Object.entries(map)) { const m = t.match(re); if (m) s.reported[k] = +m[1].replace(/,/g, ''); }
    return s;
  }
  function capture() {
    const kind = pageKind(); let recs = [];
    if (kind === 'photo' || kind === 'video') recs = fromMedia(kind);
    else { recs = fromCards(kind); if (!recs.length) recs = fromLinks(kind); }
    return { recs, kind };
  }

  // ---- floating panel (shadow DOM keeps Google's CSS out) ----
  let host = null, status = null;
  function build() {
    host = document.createElement('div'); host.id = 'mapcontrib-pro-host'; host.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483000';
    const sh = host.attachShadow({ mode: 'open' });
    const st = document.createElement('style');
    st.textContent = '.b{font:600 13px system-ui,sans-serif;background:#1b6fa8;color:#fff;border:0;border-radius:22px;padding:9px 14px;cursor:pointer;box-shadow:0 2px 8px #0004}.b:focus-visible{outline:3px solid #f4b63b}.p{display:none;width:270px;margin-bottom:8px;background:#fff;color:#15231e;border-radius:12px;padding:12px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 4px 18px #0004}.p.o{display:block}.p button{margin:6px 6px 0 0;font:600 12px system-ui;border:1px solid #1b6fa8;background:#1b6fa8;color:#fff;border-radius:6px;padding:6px 10px;cursor:pointer}.p button.s{background:#fff;color:#1b6fa8}.m{margin-top:8px;color:#5c6b64}';
    const panel = document.createElement('div'); panel.className = 'p';
    const h = document.createElement('b'); h.textContent = 'MapContrib Pro';
    const p1 = document.createElement('div'); p1.textContent = 'Scroll this list so the items you want are loaded, then capture what is visible. Stored only on this computer.';
    const go = document.createElement('button'); go.textContent = 'Capture visible items';
    const dash = document.createElement('button'); dash.className = 's'; dash.textContent = 'Open dashboard';
    status = document.createElement('div'); status.className = 'm'; status.setAttribute('role', 'status');
    panel.append(h, p1, go, dash, status);
    const tog = document.createElement('button'); tog.className = 'b'; tog.textContent = 'MapContrib Pro';
    tog.addEventListener('click', () => panel.classList.toggle('o'));
    go.addEventListener('click', run); dash.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'mcp-open', hash: '' }));
    sh.append(st, panel, tog); document.documentElement.append(host); host.__panel = panel;
  }
  function say(t) { if (!host) build(); host.__panel.classList.add('o'); status.textContent = t; }
  async function run() {
    const { recs, kind } = capture();
    say('Reading the page…');
    if (!recs.length) { say('Nothing readable was found on this page. Google may have changed its layout – use the Google Takeout import in the dashboard instead.'); return; }
    try {
      const rep = await chrome.runtime.sendMessage({ type: 'mcp-save', records: recs, stats: stats(), url: location.pathname });
      if (!rep || rep.error) throw new Error(rep && rep.error || 'No response');
      say(`Found ${recs.length} ${kind} item(s): ${rep.added} new, ${rep.updated} updated, ${rep.unchanged} already saved.` + (recs.some(r => r.dateApprox) ? ' Dates shown as "x months ago" are approximate.' : ''));
    } catch (e) { say('Could not save: ' + e.message + '. Reload this page and try again.'); }
  }
  chrome.runtime.onMessage.addListener(m => { if (m && m.type === 'mcp-capture') { if (!onContrib()) { say('Open your contributions page (Google Maps → your profile → Contributions) first.'); return; } run(); } });
  setInterval(() => { if (onContrib()) { if (!host) build(); } else if (host) { host.remove(); host = null; } }, 1500);
  if (onContrib()) build();
})();
