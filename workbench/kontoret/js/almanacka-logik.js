/* Kontoret — Almanacka's rules, without the page (2026-12-11), so node can test them:
   dates and weeks, times typed the way people write them, meeting links, the
   check of an opened file, and the calendar file (.ics).
   A booking: { id, date: '2026-12-11', time: '10:00', end: '11:00', text, pic, link }
   pic is one of the app's pictures, or an own picture's id ('o-…'). */
'use strict';
const KtAlm = (() => {
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoDay = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  /** the Monday of a day's week (local time) */
  function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  /** the ISO week number (weeks from Monday, week 1 holds the year's first Thursday) */
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }
  const DAY_SV = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];
  const DAY_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MON_SV = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
  const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* times typed the way people write them: 10 · 9.30 · 0930 · 10:30 · 10 30 → "10:30".
     '' when empty, null when it cannot be a time. */
  function parseHM(s) {
    s = String(s || '').trim();
    if (!s) return '';
    const m = s.match(/^(\d{1,2})(?:[:.,\s]+(\d{1,2}))?$/) || s.match(/^(\d{1,2})(\d{2})$/);
    if (!m) return null;
    const h = +m[1], mi = m[2] === undefined ? 0 : +m[2];
    const min = m[2] !== undefined && m[2].length === 1 ? mi * 10 : mi;   // "9.3" = half past nine
    if (h > 23 || min > 59) return null;
    return `${pad2(h)}:${pad2(min)}`;
  }
  /** an hour after a start, at most 23:59 */
  function hourAfter(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return h >= 23 ? '23:59' : `${pad2(h + 1)}:${pad2(m)}`;
  }
  const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

  /* only web links (and Teams' own msteams:), never javascript: or file:.
     '' when empty, null when it is not a web link. "meet.jit.si/x" gets https://. */
  function cleanLink(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s) && /^[\w-]+(\.[\w-]+)+(\/|$)/.test(s)) s = 'https://' + s;
    try { const u = new URL(s); return /^(https?:|msteams:)$/.test(u.protocol) ? u.href : null; } catch (_) { return null; }
  }
  /** which meeting service, by the link's host (not by a word anywhere in it) */
  function meetKind(link) {
    let u = null; try { u = new URL(link); } catch (_) { return ''; }
    if (u.protocol === 'msteams:' || /(^|\.)teams\.(microsoft|live)\.com$/i.test(u.hostname)) return 'Teams';
    if (/(^|\.)(jit\.si|8x8\.vc)$/i.test(u.hostname)) return 'Jitsi';
    return '';
  }
  /** a meeting is "soon" from 10 minutes before its start until its end (an hour when no end is set) */
  function meetSoon(b, now = new Date()) {
    if (!b.link || !b.time || b.date !== isoDay(now)) return false;
    const t = now.getHours() * 60 + now.getMinutes(), s = minutes(b.time);
    const e = b.end && minutes(b.end) > s ? minutes(b.end) : s + 60;
    return t >= s - 10 && t < e;
  }
  /** the time row: "10:00–11:00", a start alone, or the whole day */
  function timeText(b, sv = true) {
    if (!b.time) return sv ? 'Hela dagen' : 'All day';
    return b.end ? `${b.time}–${b.end}` : b.time;
  }
  /** what is read aloud for a booking: the time, then the words */
  function spokenOf(b, sv = true) {
    const t = !b.time ? '' : b.end ? (sv ? `klockan ${b.time} till ${b.end}` : `from ${b.time} to ${b.end}`) : (sv ? `klockan ${b.time}` : `at ${b.time}`);
    return [t, String(b.text || '').replace(/\s+/g, ' ').trim()].filter(Boolean).join(', ');
  }
  /** the day and its bookings, read aloud */
  function daySpoken(d, list, sv = true) {
    const i = (d.getDay() + 6) % 7;
    const head = `${(sv ? DAY_SV : DAY_EN)[i]} ${d.getDate()} ${(sv ? MON_SV : MON_EN)[d.getMonth()]}`;
    return list.length ? head + '. ' + list.map(b => spokenOf(b, sv)).join('. ') : head + '. ' + (sv ? 'Inget bokat.' : 'Nothing booked.');
  }
  const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99');

  /* An almanac file can come from anyone. Keep only bookings the app itself could
     have written: a real date, times as hh:mm, a known picture, text as text, and a
     meeting link that passes the same check as one typed in. */
  function cleanBookings(list, pictoIds = []) {
    const out = [];
    if (!Array.isArray(list)) return out;
    const hhmm = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : '';
    for (const b of list) {
      if (!b || typeof b !== 'object' || typeof b.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) continue;
      const time = hhmm(b.time);
      const end = time ? hhmm(b.end) : '';
      out.push({
        id: String(b.id ?? '').replace(/[^\w-]/g, '').slice(0, 40) || Math.random().toString(36).slice(2, 10),
        date: b.date, time, end: end && end > time ? end : '',
        text: typeof b.text === 'string' ? b.text.slice(0, 500) : '',
        pic: typeof b.pic === 'string' && pictoIds.includes(b.pic) ? b.pic : '',
        link: cleanLink(b.link) || '',
      });
    }
    return out;
  }
  /* ---- own pictures: { id: 'o-…', name, img: 'data:image/…;base64,…' } ----
     A picture must be a picture (data:image/… in base64), never a link, and small:
     the app makes them at most 256 px, so a bigger one is not one it wrote. */
  const OWN_IMG = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+=*$/;
  const OWN_MAX = 60, OWN_BYTES = 400000;
  const isOwn = (id) => typeof id === 'string' && /^o-[a-z0-9]{1,24}$/.test(id);
  function cleanOwn(list) {
    const out = [], seen = new Set();
    if (!Array.isArray(list)) return out;
    for (const o of list) {
      if (out.length >= OWN_MAX) break;
      if (!o || typeof o !== 'object' || !isOwn(o.id) || seen.has(o.id)) continue;
      if (typeof o.img !== 'string' || o.img.length > OWN_BYTES || !OWN_IMG.test(o.img)) continue;
      seen.add(o.id);
      out.push({ id: o.id, name: typeof o.name === 'string' ? o.name.replace(/\s+/g, ' ').trim().slice(0, 60) : '', img: o.img });
    }
    return out;
  }
  /** a picture's name from its file: "tandläkare.jpg" → "tandläkare"; a camera's own names give '' */
  function nameOfFile(fileName) {
    const n = String(fileName || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!n || /^(img|dsc|dscn|pxl|photo|image|bild|screenshot|skärmavbild|whatsapp image)\b/i.test(n) || !/\p{L}{2}/u.test(n) || /\d{5,}/.test(n)) return '';
    return n;
  }
  /** the almanac as a file: the bookings, and the own pictures they use */
  function fileOf(bookings, own) {
    const used = new Set(bookings.map(b => b.pic));
    return { kontoret: 'almanacka', v: 1, bookings, own: own.filter(o => used.has(o.id)) };
  }
  /** an opened file: its own pictures join the ones there are (a new id if it is taken by another picture) */
  function mergeOwn(have, incoming, bookings) {
    const own = have.slice(), ids = new Set(have.map(o => o.id));
    const rename = {};
    for (const o of incoming) {
      const same = have.find(h => h.img === o.img);
      if (same) { rename[o.id] = same.id; continue; }
      let id = o.id;
      while (ids.has(id)) id = 'o-' + Math.random().toString(36).slice(2, 10);
      ids.add(id); rename[o.id] = id;
      if (own.length < OWN_MAX) own.push({ ...o, id });
    }
    return { own, bookings: bookings.map(b => isOwn(b.pic) ? { ...b, pic: rename[b.pic] || b.pic } : b) };
  }

  /* ---- the day view and the time picker ---- */

  /* the weekday colours many Swedish schools and homes use, Monday first:
     green, blue, white, brown, yellow, pink, red. ink is the text colour on it. */
  const DAY_COLORS = [
    { bg: '#2E7D3E', ink: '#FFFFFF', sv: 'grön', en: 'green' },
    { bg: '#2563B8', ink: '#FFFFFF', sv: 'blå', en: 'blue' },
    { bg: '#FFFFFF', ink: '#1B1B1D', sv: 'vit', en: 'white' },
    { bg: '#7A4E26', ink: '#FFFFFF', sv: 'brun', en: 'brown' },
    { bg: '#F4CE1F', ink: '#1B1B1D', sv: 'gul', en: 'yellow' },
    { bg: '#F29BC2', ink: '#1B1B1D', sv: 'rosa', en: 'pink' },
    { bg: '#C62E26', ink: '#FFFFFF', sv: 'röd', en: 'red' },
  ];
  /** 0 = Monday … 6 = Sunday */
  const dayIndex = (d) => (d.getDay() + 6) % 7;
  /** minutes since midnight → "hh:mm", kept within the day (00:00 … 23:59) */
  const hmOf = (n) => { n = Math.max(0, Math.min(1439, Math.round(n))); return `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`; };
  const addMin = (hhmm, n) => hmOf(minutes(hhmm) + n);
  /* one press on the picker's arrows: an hour, or to the next quarter
     (10:10 → 10:15 → 10:30 → 10:45 → 11:00). Up is always later and down always
     earlier; past midnight it goes round the clock. */
  function stepHM(hhmm, part, dir) {
    const t = minutes(hhmm);
    const n = part === 'h' ? t + (dir > 0 ? 60 : -60)
      : dir > 0 ? Math.floor(t / 15) * 15 + 15 : Math.ceil(t / 15) * 15 - 15;
    const w = ((n % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(w / 60))}:${pad2(w % 60)}`;
  }
  /** how long, in words: "45 minuter", "1 timme", "1 timme och 30 minuter" */
  function durationText(min, sv = true) {
    if (!(min > 0)) return '';
    const h = Math.floor(min / 60), m = min % 60;
    const hs = h ? (sv ? `${h} ${h === 1 ? 'timme' : 'timmar'}` : `${h} ${h === 1 ? 'hour' : 'hours'}`) : '';
    const ms = m ? (sv ? `${m} minuter` : `${m} minutes`) : '';
    return [hs, ms].filter(Boolean).join(sv ? ' och ' : ' and ');
  }
  /* where a booking stands now: past · now · soon (within the hour) · later · allday.
     A booking without an end counts as going on for its first half hour. */
  function statusOf(b, now = new Date()) {
    const today = isoDay(now);
    if (b.date < today) return 'past';
    if (b.date > today) return 'later';
    if (!b.time) return 'allday';
    const t = now.getHours() * 60 + now.getMinutes(), s = minutes(b.time);
    const e = b.end && minutes(b.end) > s ? minutes(b.end) : s + 30;
    if (t >= e) return 'past';
    if (t >= s) return 'now';
    return s - t <= 60 ? 'soon' : 'later';
  }
  /** "idag", "imorgon" or "igår" for a day near today, else '' */
  function relDay(d, now = new Date(), sv = true) {
    const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()), b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const n = Math.round((a - b) / 86400000);
    return n === 0 ? (sv ? 'idag' : 'today') : n === 1 ? (sv ? 'imorgon' : 'tomorrow') : n === -1 ? (sv ? 'igår' : 'yesterday') : '';
  }
  /** the booking dialog's own sentence: when it starts, when it ends and how long it takes */
  function whenText(time, end, sv = true) {
    if (!time) return sv ? 'Hela dagen. Ingen tid.' : 'All day. No time.';
    if (!end || minutes(end) <= minutes(time)) return sv ? `Börjar klockan ${time}.` : `Starts at ${time}.`;
    const d = durationText(minutes(end) - minutes(time), sv);
    return sv ? `Börjar klockan ${time} och slutar klockan ${end}. Det tar ${d}.` : `Starts at ${time} and ends at ${end}. It takes ${d}.`;
  }
  /* a new booking's start: today the next half hour (10:12 → 10:30), another day 10:00 */
  function suggestStart(date, now = new Date()) {
    if (date !== isoDay(now)) return '10:00';
    const t = now.getHours() * 60 + now.getMinutes();
    const n = Math.ceil((t + 1) / 30) * 30;
    return n > 22 * 60 ? '10:00' : hmOf(n);
  }

  /* the calendar file: every booking as an event, for Outlook, Google and phones */
  function toICS(bookings, stamp = new Date()) {
    const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const st = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kontoret//Almanacka//SV', 'CALSCALE:GREGORIAN'];
    for (const b of bookings) {
      const d = b.date.replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:${b.id}@kontoret`, `DTSTAMP:${st}`);
      if (b.time) {
        const en = b.end || hourAfter(b.time);
        lines.push(`DTSTART:${d}T${b.time.replace(':', '')}00`, `DTEND:${d}T${en.replace(':', '')}00`);
      } else {
        const nx = fromIso(b.date); nx.setDate(nx.getDate() + 1);
        lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${isoDay(nx).replace(/-/g, '')}`);
      }
      lines.push(`SUMMARY:${esc(b.text || '')}`);
      if (b.link) lines.push(`LOCATION:${esc(b.link)}`, `URL:${b.link}`);
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }
  return { pad2, isoDay, fromIso, mondayOf, isoWeek, DAY_SV, DAY_EN, MON_SV, MON_EN, parseHM, hourAfter, minutes,
    cleanLink, meetKind, meetSoon, timeText, spokenOf, daySpoken, byTime, cleanBookings, toICS,
    isOwn, cleanOwn, nameOfFile, fileOf, mergeOwn,
    DAY_COLORS, dayIndex, hmOf, addMin, stepHM, durationText, statusOf, relDay, whenText, suggestStart };
})();
if (typeof module === 'object' && module.exports) module.exports = KtAlm;
