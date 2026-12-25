#!/usr/bin/env node
/* Kontoret — tests without a browser and without dependencies:
     node tests/kontoret.js
   Loads Kontoret's own scripts (workbench/kontoret/js) the way node loads a
   module and checks the rules: Almanacka's dates, times, links and files;
   Gravyr's card; Bildspel's file check; Skriv's Word file; reading word by
   word; the pictures; and that the app is whole (every file the pages use is
   kept offline, no Bliss anywhere). Not published (only workbench/ is). */
'use strict';
const fs = require('fs');
const path = require('path');

const KT = path.join(__dirname, '..', 'workbench', 'kontoret');
const read = (f) => fs.readFileSync(path.join(KT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++;
  else { fail++; console.log(`✗ ${name}\n    want ${JSON.stringify(want)}\n    got  ${JSON.stringify(got)}`); }
}

const { KT_ICON, KT_PICTOS, ktIcon, ktIconBody } = require(path.join(KT, 'js/ikoner.js'));
const { ktZip, ktCrc32 } = require(path.join(KT, 'js/zip.js'));
global.ktZip = ktZip;                                   // skriv-logik.js uses it as the page does
const KtSkriv = require(path.join(KT, 'js/skriv-logik.js'));
const KtAlm = require(path.join(KT, 'js/almanacka-logik.js'));
const KtGravyr = require(path.join(KT, 'js/gravyr-logik.js'));
global.KT_WEIGHTS = require(path.join(KT, 'js/kt.js')).KT_WEIGHTS;      // bildspel-logik.js uses it as the page does
const KtBild = require(path.join(KT, 'js/bildspel-logik.js'));
const KtKalk = require(path.join(KT, 'js/kalkylator-logik.js'));
const { ktDiktText } = require(path.join(KT, 'js/diktering.js'));
const { ktWords, ktWordAt, ktSpeakable } = require(path.join(KT, 'js/tal.js'));
const { ktFileName, KT_DEFAULTS, ktSettings } = require(path.join(KT, 'js/kt.js'));
const { ktKeyName } = require(path.join(KT, 'js/styrning.js'));

/* ---- 1. Almanacka: times typed the way people write them ---- */
{
  const P = KtAlm.parseHM;
  check('time: 10', P('10'), '10:00');
  check('time: 9.30', P('9.30'), '09:30');
  check('time: 9.3 is half past nine', P('9.3'), '09:30');
  check('time: 0930', P('0930'), '09:30');
  check('time: 10 30', P('10 30'), '10:30');
  check('time: empty', P('  '), '');
  check('time: 25 is no time', P('25'), null);
  check('time: 10:75 is no time', P('10:75'), null);
  check('time: words are no time', P('tio'), null);
  check('an hour after', [KtAlm.hourAfter('10:15'), KtAlm.hourAfter('23:30')], ['11:15', '23:59']);
}
/* ---- 2. Almanacka: weeks and days ---- */
{
  const d = (s) => KtAlm.fromIso(s);
  check('week 50 of 2026', KtAlm.isoWeek(d('2026-12-11')), 50);
  check('1 January 2027 is in week 53 of 2026', KtAlm.isoWeek(d('2027-01-01')), 53);
  check('29 December 2025 is week 1', KtAlm.isoWeek(d('2025-12-29')), 1);
  check('the Monday of a Sunday', KtAlm.isoDay(KtAlm.mondayOf(d('2026-12-13'))), '2026-12-07');
  check('the Monday of a Monday', KtAlm.isoDay(KtAlm.mondayOf(d('2026-12-07'))), '2026-12-07');
  check('time row', [KtAlm.timeText({ time: '10:00', end: '11:00' }), KtAlm.timeText({ time: '' }), KtAlm.timeText({ time: '' }, false)],
    ['10:00–11:00', 'Hela dagen', 'All day']);
  check('read aloud: a booking', KtAlm.spokenOf({ time: '10:00', end: '11:00', text: 'Till  tandläkaren' }), 'klockan 10:00 till 11:00, Till tandläkaren');
  check('read aloud: a day', KtAlm.daySpoken(d('2026-12-11'), []), 'fredag 11 december. Inget bokat.');
}
/* ---- 3. Almanacka: meeting links ---- */
{
  const L = KtAlm.cleanLink;
  check('link: Jitsi without https', L('meet.jit.si/Rum'), 'https://meet.jit.si/Rum');
  check('link: javascript: is refused', L('javascript:alert(1)'), null);
  check('link: file: is refused', L('file:///C:/x'), null);
  check('link: empty', L(''), '');
  check('link: Teams', KtAlm.meetKind('https://teams.microsoft.com/l/meetup-join/x'), 'Teams');
  check('link: "jitsi" in the path of another site is not Jitsi', KtAlm.meetKind('https://example.com/jitsi'), '');
  const now = new Date(2026, 11, 11, 9, 52);
  check('meeting soon: 8 minutes before', KtAlm.meetSoon({ link: 'https://meet.jit.si/x', date: '2026-12-11', time: '10:00', end: '11:00' }, now), true);
  check('meeting soon: not 15 minutes before', KtAlm.meetSoon({ link: 'https://meet.jit.si/x', date: '2026-12-11', time: '10:07', end: '11:00' }, now), false);
}
/* ---- 3b. Almanacka: the day view and the time picker ---- */
{
  const S = KtAlm.stepHM, d = (s) => KtAlm.fromIso(s);
  check('picker: hour up and round the clock', [S('10:15', 'h', 1), S('23:00', 'h', 1), S('00:30', 'h', -1)], ['11:15', '00:00', '23:30']);
  check('picker: minutes go by quarters', [S('10:00', 'm', 1), S('10:10', 'm', 1), S('10:10', 'm', -1), S('10:00', 'm', -1)], ['10:15', '10:15', '10:00', '09:45']);
  check('picker: up is always later, into the next hour', [S('10:45', 'm', 1), S('23:45', 'm', 1)], ['11:00', '00:00']);
  check('add minutes, kept in the day', [KtAlm.addMin('10:00', 90), KtAlm.addMin('23:30', 60), KtAlm.addMin('00:10', -30)], ['11:30', '23:59', '00:00']);
  check('how long, in words', [KtAlm.durationText(45), KtAlm.durationText(60), KtAlm.durationText(150), KtAlm.durationText(120, false), KtAlm.durationText(0)],
    ['45 minuter', '1 timme', '2 timmar och 30 minuter', '2 hours', '']);
  check('the dialog sentence', KtAlm.whenText('10:00', '11:30'), 'Börjar klockan 10:00 och slutar klockan 11:30. Det tar 1 timme och 30 minuter.');
  check('the dialog sentence: all day', KtAlm.whenText('', ''), 'Hela dagen. Ingen tid.');
  const now = new Date(2026, 11, 11, 10, 15);
  const st = (date, time, end) => KtAlm.statusOf({ date, time, end }, now);
  check('status: going on', st('2026-12-11', '10:00', '11:00'), 'now');
  check('status: done', st('2026-12-11', '08:00', '09:00'), 'past');
  check('status: soon', st('2026-12-11', '11:00', '12:00'), 'soon');
  check('status: later today', st('2026-12-11', '14:00', '15:00'), 'later');
  check('status: yesterday and tomorrow', [st('2026-12-10', '14:00', ''), st('2026-12-12', '08:00', '')], ['past', 'later']);
  check('status: all day', st('2026-12-11', '', ''), 'allday');
  check('status: no end counts half an hour', [st('2026-12-11', '10:00', ''), st('2026-12-11', '09:30', '')], ['now', 'past']);
  check('near days', [KtAlm.relDay(d('2026-12-11'), now), KtAlm.relDay(d('2026-12-12'), now), KtAlm.relDay(d('2026-12-10'), now), KtAlm.relDay(d('2026-12-14'), now)],
    ['idag', 'imorgon', 'igår', '']);
  check('weekday colours: seven, Monday green, Sunday red', [KtAlm.DAY_COLORS.length, KtAlm.DAY_COLORS[0].sv, KtAlm.DAY_COLORS[6].sv], [7, 'grön', 'röd']);
  check('weekday of 11 December 2026 is Friday', KtAlm.dayIndex(d('2026-12-11')), 4);
  check('a new booking today starts at the next half hour', [KtAlm.suggestStart('2026-12-11', now), KtAlm.suggestStart('2026-12-12', now)], ['10:30', '10:00']);
}
/* ---- 4. Almanacka: an opened file is checked ---- */
{
  const ids = KT_PICTOS.map(p => p.id);
  const out = KtAlm.cleanBookings([
    { id: 'a<b>', date: '2026-12-11', time: '10:00', end: '09:00', text: 'Möte', pic: 'meeting', link: 'javascript:alert(1)' },
    { date: 'igår', text: 'no date' },
    { id: 'c', date: '2026-12-12', time: 'tio', text: 42, pic: 'evil"><svg', link: 'https://meet.jit.si/x' },
    null,
  ], ids);
  check('file: two bookings kept', out.length, 2);
  check('file: the id cleaned, an end before the start dropped, a bad link dropped', [out[0].id, out[0].end, out[0].link, out[0].pic], ['ab', '', '', 'meeting']);
  check('file: a bad time, text and picture dropped', [out[1].time, out[1].text, out[1].pic, out[1].link], ['', '', '', 'https://meet.jit.si/x']);
  check('file: not a list', KtAlm.cleanBookings('x', ids), []);
}
/* ---- 5. Almanacka: the calendar file ---- */
{
  const ics = KtAlm.toICS([
    { id: 'a', date: '2026-12-11', time: '10:00', end: '', text: 'Fika, med Lisa; kl 10', link: '' },
    { id: 'b', date: '2026-12-31', time: '', end: '', text: 'Nyårsafton', link: 'https://meet.jit.si/x' },
  ], new Date(Date.UTC(2026, 11, 1)));
  const lines = ics.split('\r\n');
  check('ics: begins and ends', [lines[0], lines[lines.length - 2]], ['BEGIN:VCALENDAR', 'END:VCALENDAR']);
  check('ics: an hour when no end', lines.includes('DTEND:20261211T110000'), true);
  check('ics: commas and semicolons escaped', lines.includes('SUMMARY:Fika\\, med Lisa\\; kl 10'), true);
  check('ics: a whole day ends the next day, across the year', lines.includes('DTEND;VALUE=DATE:20270101'), true);
  check('ics: the meeting link', lines.includes('URL:https://meet.jit.si/x'), true);
}

/* ---- 6. Gravyr: the card ---- */
{
  const measure = (t, h) => t.length * h * 0.5;           // a stand-in: every letter half as wide as high
  const card = KtGravyr.clean({ text: 'Lisa\nRum 12', pic: 'home', W: 85, H: 55, txtH: 8, picH: 20, holes: ['left', 'left', 'nowhere'] });
  check('card: holes cleaned', card.holes, ['left']);
  const out = KtGravyr.svg(card, measure, ktIconBody);
  check('card: in millimetres', /width="85mm" height="55mm" viewBox="0 0 85 55"/.test(out.svg), true);
  check('card: two rows of text', (out.svg.match(/<text /g) || []).length, 2);
  check('card: the picture is engraved', /<g id="bild" transform="translate\(/.test(out.svg), true);
  check('card: the frame and the hole are cut in red', [/<g id="skar" fill="none" stroke="#FF0000"/.test(out.svg), (out.svg.match(/<circle cx="5" cy="27.5" r="2"/g) || []).length], [true, 1]);
  check('card: it fits', out.fits, true);
  check('card: text is escaped', /&lt;b&gt;/.test(KtGravyr.svg(KtGravyr.clean({ text: '<b>' }), measure, ktIconBody).svg), true);
  const big = KtGravyr.clean({ text: 'En mycket lång text på en rad', txtH: 20 });
  check('card: a long text does not fit', KtGravyr.svg(big, measure, ktIconBody).fits, false);
  const h = KtGravyr.fitText(big, measure, false);
  check('card: made to fit (as from Skriv)', [h < 20, KtGravyr.layout(Object.assign({}, big, { txtH: h }), measure, false).fits,
    KtGravyr.layout(Object.assign({}, big, { txtH: h + 0.5 }), measure, false).fits], [true, true, false]);
  check('card: the room inside holes and margin', KtGravyr.room(KtGravyr.clean({ W: 85, H: 55, holes: ['top'], holeD: 4 })), [2, 8.5, 83, 53]);
  { const L = KtGravyr.layout(card, measure, true);
    check('card: where the text starts (the field on the card lies there)', [KtGravyr.textAt(card, L).anchor, KtGravyr.textAt(Object.assign({}, card, { place: 'left' }), KtGravyr.layout(Object.assign({}, card, { place: 'left' }), measure, true)).anchor,
      Math.round(KtGravyr.textAt(card, L).y * 10) / 10 === Math.round((L.top + 20 + 3) * 10) / 10], ['middle', 'start', true]); }
  { const img = 'data:image/jpeg;base64,AAAA';
    const o = KtGravyr.clean({ pic: 'own', img, text: 'Lisa' });
    const s = KtGravyr.svg(o, measure, ktIconBody).svg;
    check('card: an own picture (a photo) goes into the file', [o.pic, /<image [^>]*href="data:image\/jpeg;base64,AAAA"/.test(s), /xmlns:xlink=/.test(s),
      KtGravyr.clean({ pic: 'own', img: 'javascript:x' }).pic, KtGravyr.hasPic(KtGravyr.clean({ pic: 'own' }), ktIconBody)], ['own', true, true, '', false]); }
  { const base = KtGravyr.clean({ text: 'Lisa', pic: 'home', W: 85, H: 55, txtH: 8, picH: 20 });
    const x0 = +KtGravyr.svg(base, measure, ktIconBody).svg.match(/<text x="([\d.]+)"/)[1];
    const moved = KtGravyr.clean(Object.assign({}, base, { txtX: 10, txtY: 15 }));
    const sv = KtGravyr.svg(moved, measure, ktIconBody);
    const L0 = KtGravyr.layout(base, measure, true), L1 = KtGravyr.layout(moved, measure, true);
    check('card: the text moved on its own, over the picture', [+sv.svg.match(/<text x="([\d.]+)"/)[1] - x0, Math.round((KtGravyr.textAt(base, L0).y - KtGravyr.textAt(moved, L1).y) * 10) / 10, sv.fits, L1.top === L0.top,
      (() => { const far = KtGravyr.clean(Object.assign({}, base, { txtX: 60 })), Lf = KtGravyr.layout(far, measure, true), t = KtGravyr.textAt(far, Lf); return t.x + Lf.textW / 2 <= Lf.x1 + 0.01; })()], [10, 15, true, true, true]);
    // a picture over the whole card: the text stays on the card, in front, with a white edge
    const huge = KtGravyr.clean(Object.assign({}, base, { picH: 80 })), Lh = KtGravyr.layout(huge, measure, true), th = KtGravyr.textAt(huge, Lh), svh = KtGravyr.svg(huge, measure, ktIconBody).svg;
    // the text moves from the top edge to the bottom edge, wherever the picture is
    const ends = (o) => { const L = KtGravyr.layout(o, measure, true), r = KtGravyr.textReach(o, L), at = (y) => KtGravyr.textAt(Object.assign({}, o, { txtY: y }), L).y;
      return [Math.abs(at(r.y[1]) - L.y0) < 0.6, Math.abs(at(r.y[0]) + L.textH - L.y1) < 0.6, at(r.y[0] + 0.5) < at(r.y[0])]; };
    check('card: the text moves up and down over the whole card, wherever the picture is', [huge, base, KtGravyr.clean(Object.assign({}, base, { picY: 20 })), KtGravyr.clean(Object.assign({}, base, { place: 'left' }))].map(ends),
      [[true, true, true], [true, true, true], [true, true, true], [true, true, true]]);
    { const long = KtGravyr.clean(Object.assign({}, base, { text: 'Lisa Andersson bor i rum tolv på andra våningen\nRum 12' })), Ll = KtGravyr.layout(long, measure, true);
      check('card: a row too wide for the card breaks between words, a new row stays a new row', [Ll.rows.length > 2, Ll.rows[Ll.rows.length - 1], Ll.rows.every(r => measure(r, long.txtH, KtGravyr.FONTS[long.font]) <= Ll.maxW + 0.01), Ll.rows.join(' ').replace(' Rum 12', ''), KtGravyr.layout(base, measure, true).rows],
        [true, 'Rum 12', true, 'Lisa Andersson bor i rum tolv på andra våningen', ['Lisa']]); }
    { const th0 = KtGravyr.svg(base, measure, ktIconBody).svg, th1 = KtGravyr.svg(KtGravyr.clean(Object.assign({}, base, { txtW: 0.6 })), measure, ktIconBody).svg;
      const th2 = KtGravyr.svg(KtGravyr.clean(Object.assign({}, huge, { txtW: 0.6 })), measure, ktIconBody).svg;
      check('card: the letters\' line thickness, under Texthöjd', [KtGravyr.DEFAULT.txtW, [0.6, 3, -1, 'x'].map(v => KtGravyr.clean({ txtW: v }).txtW), /<text [^>]*stroke="none"/.test(th0),
        /<text [^>]*fill="#000" stroke="#000" stroke-width="0.6"/.test(th1), (th2.match(/<text /g) || []).length, th2.indexOf('fill="#FFF"') < th2.indexOf('fill="#000" stroke="#000"'),
        /data-id="txtH"[^>]*><\/div>\s*<div class="sl" data-id="txtW"/.test(read('gravyr.html'))],
        [0, [0.6, 2, 0, 0], true, true, 2, true, true]); }
    check('card: a picture over the whole card, the text stays on it, in front', [th.y >= Lh.y0 - 0.01 && th.y + Lh.textH <= Lh.y1 + 0.01, svh.indexOf('<text') > svh.indexOf('id="bild"'), /<text [^>]*stroke="#FFF"[^>]*paint-order="stroke"/.test(svh), /<text [^>]*stroke="#FFF"/.test(KtGravyr.svg(base, measure, ktIconBody).svg)], [true, true, true, false]); }
  { const base = KtGravyr.clean({ text: 'Lisa', pic: 'home', W: 85, H: 55, txtH: 8, picH: 20 });
    const L0 = KtGravyr.layout(base, measure, true);
    const moved = KtGravyr.clean(Object.assign({}, base, { picX: -20, picY: 5 }));
    const L1 = KtGravyr.layout(moved, measure, true);
    const p0 = KtGravyr.picAt(base, L0), p1 = KtGravyr.picAt(moved, L1);
    check('card: the picture moved on its own', [p1.x - p0.x, p0.y - p1.y, L1.fits, KtGravyr.textAt(moved, L1).x === KtGravyr.textAt(base, L0).x,
      KtGravyr.svg(moved, measure, ktIconBody).svg.includes(`translate(${Math.round(p1.x * 100) / 100} `),KtGravyr.layout(KtGravyr.clean(Object.assign({}, base, { picY: 40 })), measure, true).fits], [-20, 5, true, true, true, false]); }
  { const c = KtGravyr.clean({ text: 'Lisa', pic: 'home', picT: 40 });
    check('card: the picture can be see-through', [/<g id="bild"[^>]* opacity="0\.6"/.test(KtGravyr.svg(c, measure, ktIconBody).svg), /opacity=/.test(KtGravyr.svg(KtGravyr.clean({ pic: 'home' }), measure, ktIconBody).svg), KtGravyr.clean({ picT: 500 }).picT], [true, false, 90]); }
  check('card: values kept within limits', [KtGravyr.clean({ W: 9999 }).W, KtGravyr.clean({ txtH: -5 }).txtH, KtGravyr.clean({ font: 'Comic' }).font], [600, 2, 'atkinson']);
}

/* ---- 7. Bildspel: a show file is checked ---- */
{
  const ok = 'data:image/png;base64,iVBORw0KGgo=';
  const show = KtBild.cleanShow({ format: '4:3', auto: 7, slides: [
    { text: 'Hej', img: ok, bg: '#12324f', layout: 'left', size: 'xl', weight: 8 },
    { text: 5, img: 'https://example.com/x.png', bg: 'red', layout: 'sideways', size: 'huge', weight: 99 },
    { img: 'data:image/svg+xml;base64,PHN2Zz4=' },
  ] });
  check('show: format kept, a bad auto time dropped', [show.format, show.auto], ['4:3', 0]);
  check('show: six text sizes, the two biggest kept', [KtBild.SIZES, KtBild.cleanShow({ v: 1, slides: [{ text: 'A', size: 'xxxl' }] }).slides[0].size], [['s', 'm', 'l', 'xl', 'xxl', 'xxxl'], 'xxxl']);
  check('show: the picture size kept when it is 10–90 in steps of 5, else left out', [60, 61, 95, 'x'].map(p => KtBild.cleanShow({ v: 1, slides: [{ text: 'A', picSize: p }] }).slides[0].picSize), [60, undefined, undefined, undefined]);
  check('slideshow: Bildens storlek, − and +, and back to by itself', [/data-id="picR"/, /id="btnPicAuto"/, /\.slide\.psz \.im\{position:absolute/].map(r => r.test(read('bildspel.html'))), [true, true, true]);
  check('slideshow: a big picture keeps its size, the text lies in front of it', [/\.slide\.psz \.tx\.up\{/, /pic -= 5/, /\.tx\.over|--sbg/].map(r => r.test(read('bildspel.html'))), [true, false, false]);
  check('show: a chosen text colour kept, else black or white by itself', [['#c62828', 'red', undefined].map(c => KtBild.cleanShow({ v: 1, slides: [{ text: 'A', ink: c }] }).slides[0].ink),
    KtBild.inkOf({ bg: '#FFFFFF', ink: '#1565C0' }), KtBild.inkOf({ bg: '#111111' }), KtBild.newSlide({ bg: '#FFFFFF', ink: '#2E7D32' }).ink, 'ink' in KtBild.newSlide(), KtBild.INKS.length],
    [['#C62828', undefined, undefined], '#1565C0', '#FFFFFF', '#2E7D32', false, 10]);
  check('slideshow: Textfärg on the Text tab, and back to by itself', [/id="inks"/, /id="btnInkAuto"/, /B\.inkOf\(s\)/].map(r => r.test(read('bildspel.html'))), [true, true, true]);
  { const KtPptx = require(path.join(KT, 'js/pptx.js'));
    const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const z = Buffer.from(KtPptx.build({ format: '4:3', auto: 5, title: 'Hej & då', slides: [
      { bg: '#12324f', img: { bytes: png, ext: 'png', x: 0.1, y: 0.1, w: 0.5, h: 0.4 }, text: { lines: ['A < B', '', 'Rad 3'], x: 0.03, y: 0.6, w: 0.94, h: 0.3, pt: 40, color: '#C62828', bold: true, align: 'ctr' } },
      { bg: '#FFFFFF', img: { bytes: png, ext: 'webp', x: 0, y: 0, w: 1, h: 1 }, text: null }] })).toString('latin1');
    check('PowerPoint: the parts of a .pptx, the slides, the picture, the text and the size', [
      ['[Content_Types].xml', 'ppt/presentation.xml', 'ppt/slides/slide1.xml', 'ppt/slides/slide2.xml', 'ppt/media/image1.png', 'ppt/theme/theme1.xml', 'ppt/slideMasters/slideMaster1.xml'].every(n => z.includes(n)),
      z.includes('ppt/media/image2'), z.includes('<a:t>A &lt; B</a:t>'), (z.match(/<a:t>/g) || []).length, z.includes('<p:sldSz cx="9144000" cy="6858000"/>'),
      z.includes('<a:srgbClr val="12324F"/>'), z.includes('sz="4000" b="1"'), z.includes('advTm="5000"'), z.includes('<dc:title>Hej &amp; då</dc:title>'.replace('å', '\u00c3\u00a5'))],
      [true, false, true, 2, true, true, true, true, true]); }
  for (const [f, gone] of [['bildspel.html', '#left,#side,#pos'], ['gravyr.html', '#side,#fit']]) {
    const s = read(f);
    check('Helskärm in ' + f + ': just before Läs vid muspekare, the panels gone while it is on', [/id="btnFull"[^\n]*Helskärm<\/span><\/button>\s*<button id="ktHoverBtn"/.test(s), s.includes('body.full :is(' + gone + '){display:none'), /<script src="js\/helskarm\.js">/.test(s), /ktFull\(\{ redraw/.test(s)], [true, true, true, true]);
  }
  check('Helskärm: only its button is left at the top, Esc goes back, and it is there without a network', [read('css/kt.css').includes('.ktEnd > :not(#btnFull)'), /e\.key === 'Escape' && on\(\)/.test(read('js/helskarm.js')), read('sw.js').includes("'js/helskarm.js'")], [true, true, true]);
  check('slideshow: Visa Bildspel last on the Visning tab, not in the bar', [/id="btnPlayHere"[^\n]*\n\s*<button id="btnPlay"[^\n]*Visa Bildspel<\/span><\/button>\s*<\/div>/, /<header>[\s\S]*id="btnPlay"[\s\S]*<\/header>/].map(r => r.test(read('bildspel.html'))), [true, false]);
  check('slideshow: Spara som and PowerPoint in the bar, the PowerPoint file made in this browser', [/id="btnSaveAs"/, /id="btnPptx"/, /<script src="js\/pptx\.js"><\/script>/, /'btnSaveAs' : 'btnSave'/, /\.slide \.tx\{[^}]*max-width:100%/].map(r => r.test(read('bildspel.html'))).concat(read('sw.js').includes("'js/pptx.js'")), [true, true, true, true, true, true]);
  check('show: a good slide kept', show.slides[0], { text: 'Hej', img: ok, bg: '#12324F', layout: 'left', size: 'xl', weight: 8 });
  check('show: a web link is not a picture, bad values get defaults', show.slides[1], { text: '', img: '', bg: '#FFFFFF', layout: 'above', size: 'm', weight: 5 });
  check('show: an older file gets the usual thickness, a new slide the one before it', [show.slides[2].weight, KtBild.newSlide(show.slides[0]).weight, KtBild.newSlide().weight], [5, 8, 5]);
  check('show: the usual thickness looks as before, and every step is thicker', [KtBild.WEIGHTS[4], KtBild.WEIGHTS.every((w, i, a) => !i || w.weight > a[i - 1].weight || w.line > a[i - 1].line)], [{ weight: 600, line: 0 }, true]);
  check('show: an SVG picture is refused (it can carry script)', show.slides[2].img, '');
  check('show: not a show', [KtBild.cleanShow(null), KtBild.cleanShow({ slides: 'x' })], [null, null]);
  check('show: an empty show gets one slide', KtBild.cleanShow({ slides: [] }).slides.length, 1);
  check('show: text from Skriv, a slide per paragraph', KtBild.slidesFromText('Ett\n\nTvå\nrader\n\n\n').map(s => [s.text, s.layout]), [['Ett', 'text'], ['Två\nrader', 'text']]);
  check('show: the text colour reads on the background', [KtBild.inkFor('#FFFFFF'), KtBild.inkFor('#111111'), KtBild.inkFor('#12324F'), KtBild.inkFor('#FFF59D')],
    ['#111111', '#FFFFFF', '#FFFFFF', '#111111']);
}

/* ---- 8. Skriv: the Word file and the paragraphs ---- */
{
  check('paragraphs', KtSkriv.paragraphs('Ett\r\nstycke\n\n\nTvå\n'), ['Ett\nstycke', 'Två']);
  const xml = KtSkriv.documentXML('Hej <du> & jag\nny rad\n\nStycke två', { sizePx: 24, lineHeight: 1.5 });
  check('word: escaped, a line break, two paragraphs, 18 pt', [/Hej &lt;du&gt; &amp; jag/.test(xml), /<w:br\/>/.test(xml), (xml.match(/<w:p>/g) || []).length, /<w:sz w:val="36"\/>/.test(xml)],
    [true, true, 2, true]);
  check('word: thick letters are bold', [KtSkriv.documentXML('Hej', { bold: true }), KtSkriv.documentXML('Hej')].map(x => x.includes('<w:b/>')), [true, false]);
  const z = KtSkriv.docx('Hej');
  const u32 = (o) => z[o] | (z[o + 1] << 8) | (z[o + 2] << 16) | (z[o + 3] << 24) >>> 0;
  check('docx: a zip file (PK..)', [z[0], z[1], z[2], z[3]], [0x50, 0x4b, 0x03, 0x04]);
  const end = z.length - 22;
  check('docx: its directory lists three files', [u32(end) >>> 0, z[end + 10] | (z[end + 11] << 8)], [0x06054b50, 3]);
  const s = new TextDecoder().decode(z);
  check('docx: the parts Word needs', ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'].every(n => s.includes(n)), true);
  check('crc32 of "123456789"', ktCrc32(new TextEncoder().encode('123456789')).toString(16), 'cbf43926');
  const D = (...b) => KtSkriv.decode(new Uint8Array(b).buffer);
  check('opened file: UTF-8 with and without its mark, UTF-16, older Windows', [D(0xEF, 0xBB, 0xBF, 0xC3, 0xA5), D(0xC3, 0xA5), D(0xFF, 0xFE, 0xE5, 0), D(0xE5, 0xE4, 0xF6)], ['å', 'å', 'å', 'åäö']);
  check('file name from the first line', [ktFileName('  Brev till: Lisa?\nmer', 'x'), ktFileName('   ', 'text')], ['Brev till Lisa', 'text']);
}

/* ---- 9. Reading aloud: the words and where they are ---- */
{
  const w = ktWords('Hej! Det  här\när bra.');
  check('words', w.map(x => x.text), ['Hej!', 'Det', 'här', 'är', 'bra.']);
  check('word places', [w[1].start, w[1].end, w[3].start], [5, 8, 14]);
  check('the word at a place (a voice tells where it is)', [ktWordAt(w, 6).text, ktWordAt(w, 8).text, ktWordAt(w, 99)], ['Det', 'här', null]);
  check('what is said: no pictures or arrows', ktSpeakable('🔊 Läs  upp ▶'), 'Läs upp');
  check('switch keys by name', [ktKeyName({ key: ' ' }), ktKeyName({ key: 'F7' }), ktKeyName({ key: 'A' })], ['Space', 'F7', 'a']);
  check('settings cleaned', ktSettings.clean({ theme: 'pink', rate: 9, mode: 'oga', dwellMs: 50, hover: 'yes' }),
    Object.assign({}, KT_DEFAULTS, { rate: 1.6, mode: 'oga', dwellMs: 400 }));
}

/* ---- 9b. Kalkylator: working out, the keypad, reading aloud ---- */
{
  const E = (x) => KtKalk.format(KtKalk.evaluate(x));
  check('calc: the usual order', [E('2+3×4'), E('(2+3)×4'), E('10-2-3'), E('2^3^2'), E('-2^2'), E('2^-1'), E('3×-2')], ['14', '20', '5', '512', '-4', '0.5', '-6']);
  check('calc: roots, powers and a number before a bracket', [E('√9+1'), E('2√9'), E('2(3+1)'), E('1.5×2')], ['4', '6', '8', '3']);
  check('calc: no floating noise', [E('0.1+0.2'), E('1÷3')], ['0.3', '0.333333333333']);
  const bad = (x) => { try { KtKalk.evaluate(x); return false; } catch (_) { return true; } };
  check('calc: what cannot be worked out', [bad('5÷0'), bad('√-4'), bad('2+'), bad('(2'), bad('1.2.3'), bad('alert(1)')], [true, true, true, true, true, true]);
  const run = (keys, on) => keys.reduce((s, k) => KtKalk.press(s, k, on), KtKalk.EMPTY);
  const r = run(['1', '2', '+', '3', '=']);
  check('keypad: 12+3 = 15, kept in the history once', [r.expr, r.prev, r.done, r.hist], ['15', '12+3', true, { expr: '12+3', result: '15' }]);
  check('keypad: after "=" a sign goes on from the answer, a digit starts anew', [KtKalk.press(r, '×').expr, KtKalk.press(r, '7').expr], ['15×', '7']);
  check('keypad: a new sign replaces the last one, but minus can follow', [run(['5', '+', '×']).expr, run(['5', '×', '-']).expr, run(['5', '×', '-', '+']).expr], ['5×', '5×-', '5×-']);
  check('keypad: one comma per number, and 0, before it', [run(['.', '5']).expr, run(['1', '.', '2', '.']).expr, run(['1', '+', '.']).expr], ['0.5', '1.2', '1+0.']);
  check('keypad: a bracket closes only when one is open', [run([')']).expr, run(['(', '2', ')', ')']).expr], ['', '(2)']);
  check('keypad: a lone leading zero is replaced', run(['0', '7']).expr, '7');
  check('keypad: "=" on a lone number does nothing', run(['4', '2', '=']).done, false);
  const err = run(['5', '÷', '0', '=']);
  check('keypad: division by zero is an error, and a digit starts anew', [err.error, KtKalk.press(err, '3').expr, KtKalk.press(err, '3').error], [true, '3', false]);
  check('keypad: rub out and clear', [run(['1', '2', 'del']).expr, run(['1', '+', '2', 'clear']).expr], ['1', '']);
  const noMul = (f) => f !== 'mul';
  check('keypad: a hidden sign cannot be typed', run(['2', '×', '3'], noMul).expr, '23');
  check('shown with a decimal comma and a real minus', [KtKalk.show('-1.5+2'), KtKalk.show('-1.5+2', false), KtKalk.show('')], ['−1,5+2', '−1.5+2', '0']);
  check('read aloud', [KtKalk.spokenAnswer('12+3×4', '24'), KtKalk.spoken('√9÷1.5'), KtKalk.spoken('2-1', false)],
    ['12 plus 3 gånger 4 är lika med 24', 'roten ur 9 delat med 1 komma 5', '2 minus 1']);
  check('paste: Swedish comma, * and /, nothing else', [KtKalk.cleanPaste('1 234,5 * 2'), KtKalk.cleanPaste('1,234.5', false), KtKalk.cleanPaste('7 / 2 kr')], ['1234.5×2', '1234.5', '7÷2']);
  check('paste: hidden signs are left out', KtKalk.cleanPaste('2*3+1', true, noMul), '23+1');
  check('paste after an answer starts anew', KtKalk.insert(r, '9').expr, '9');
}
/* ---- 9c. Dictation: what the heard words become ---- */
{
  const D = ktDiktText;
  check('dictation: a capital first, spoken signs', D('', 'hej jag heter lisa punkt hur mår du frågetecken'), 'Hej jag heter lisa. Hur mår du?');
  check('dictation: a space after the text before it', D('Hej', 'kom hit'), ' kom hit');
  check('dictation: a new line, and a capital after it', D('Bra. ', 'tack ny rad vi ses'), 'Tack\nVi ses');
  check('dictation: "komma" is a word, "kommatecken" a comma', D('', 'vi ska komma hem kommatecken sen äter vi'), 'Vi ska komma hem, sen äter vi');
  check('dictation: a sign word inside another word stays', D('Det är ', 'utgångspunkt'), 'utgångspunkt');
  check('dictation: English', D('', 'hello there full stop new paragraph bye', false), 'Hello there.\n\nBye');
  check('dictation: no full stop or comma unless you say it', [D('', 'Hej jag heter Lisa.'), D('', 'hej, hur mår du? Vi ses i morgon.'), D('', 'det kostar 3,5 kronor.'), D('', 'hej punkt')], ['Hej jag heter Lisa', 'Hej hur mår du vi ses i morgon', 'Det kostar 3,5 kronor', 'Hej.']);
  check('dictation: nothing heard is nothing', D('x', '   '), '');
  // every part where you write has a Diktera button
  const parts = ['skriv.html', 'bildspel.html', 'almanacka.html', 'gravyr.html'];
  check('dictation: in every part where you write', parts.filter(p => !/id="btnDict"/.test(read(p)) || !/src="js\/diktering\.js"/.test(read(p)) || !/ktDikt\.button\(/.test(read(p))), []);
  const bild = read('bildspel.html');
  { const g = read('gravyr.html');
    check('engraving: width and height are written in mm; no above/left or space', [/data-num data-id="W"/.test(g), /data-num data-id="H"/.test(g), /data-place=/.test(g), /data-id="gap"/.test(g), /data-id="picX"/.test(g)], [true, true, false, false, true]); }
  { const s = read('bildspel.html');
    check('slideshow: Bilder, Egen bild and Ta foto, as in Gravyr', [/id="btnPics"[\s\S]*?id="btnImg"[^>]*data-ic="folder"[\s\S]*?id="btnPhoto"/.test(s), /<dialog id="picDlg"/.test(s), /<dialog id="camDlg"/.test(s), /KT_PICTOS/.test(s)], [true, true, true, true]); }
  check('slideshow: read, dictate, paste and undo under the slide', [/<div id="stage">[\s\S]*?<div id="slideBar"[\s\S]*?id="btnSpeak"[\s\S]*?id="btnDict"[\s\S]*?id="btnPaste"[\s\S]*?id="btnUndo"[\s\S]*?<\/div>\s*<div id="pos"/.test(read('bildspel.html')), /btnWords/.test(read('bildspel.html'))], [true, false]);
  check('engraving: Spara som SVG and Spara som PNG, in the picture folder', [/<div id="saveBar">\s*<button id="btnSvg"[\s\S]*?Spara som SVG[\s\S]*?id="btnPng"[\s\S]*?Spara som PNG/.test(read('gravyr.html')), /ktSaveImage\(/.test(read('gravyr.html')), /startIn/.test(read('js/kt.js'))], [true, true, true]);
  { const s = read('bildspel.html');
    check('slideshow: tabs as in Gravyr (Text, Bild, Sida, Visning), every setting kept; Visning as before', ['tabText', 'tabPic', 'tabPage', 'tabShow', 'sizeR', 'weightR', 'layoutSel', 'swatches', 'formatSel', 'autos', 'optRead', 'btnPlayHere', 'picNow', 'btnImgOff', 'btnPics', 'btnImg', 'btnPhoto'].filter(id => !s.includes(`id="${id}"`)).concat(/data-all="text"/.test(s) && /data-all="page"/.test(s) ? [] : ['allBtn']), []); }
  check('read on mouse-over: at the top, in the middle, twice as wide as high', /#ktHoverBtn\{position:absolute;top:10px;left:50%;transform:translateX\(-50%\);width:calc\(var\(--target\) \* 2\);height:var\(--target\)/.test(read('css/kt.css')), true);
  check('calculator: read on mouse-over just left of Mindre', [/id="ktHoverBtn"[^\n]*<\/button>\s*<div class="sizeBtns"[^\n]*\s*<button id="btnSmaller"/, /#ktHoverBtn\{position:relative;top:0;left:0;transform:none/].map(r => r.test(read('kalkylator.html'))), [true, true]);
  check('write: to the start and to the end of the text, beside read on mouse-over', /id="btnToStart"[^>]*aria-label="Gå till början av texten"[\s\S]*?id="ktHoverBtn"[\s\S]*?id="btnToEnd"[^>]*aria-label="Gå till slutet av texten"/.test(read('skriv.html')) && /\$\('btnToEnd'\)\.onclick/.test(read('skriv.html')), true);
  check('write: Sudda allt (trash can and its word) right of Gå till slutet, and Ångra brings the text back', /id="btnToEnd"[\s\S]*?id="btnClearAll"[^>]*data-ic="delete"[^>]*><span class="w">Sudda allt<\/span>/.test(read('skriv.html')) && /\$\('btnClearAll'\)\.onclick = \(\) => \{[\s\S]*?setText\(''\)/.test(read('skriv.html')), true);
  { const s = read('bildspel.html');
    check('slideshow: the text always shows (no cut-off, made smaller to fit, on the stage, in the show and in print)', [/max-height:45%/.test(s), /var\(--fit,1\)/.test(s), /function fitText\(/.test(s), /fitText\(box\.firstElementChild\)/.test(s), /fittedAt\(slideEl\(/.test(s)], [false, true, true, true, true]); }
  check('phone upright: the picture goes over its word in the bars under the text', /@media \(max-width:600px\)\{\s*:is\(#readBtns,#cardBar,#slideBar\) \.kr\{flex-direction:column/.test(read('css/kt.css')), true);
  check('engraving: undo under the tag',/id="btnPaste"[\s\S]*?<button id="btnUndo"[^>]*data-ic="undo"[\s\S]*?<\/div>\s*<div id="fit"/.test(read('gravyr.html')), true);
  { const s = read('skriv.html'), menu = s.slice(s.indexOf('<div id="menu"'), s.indexOf('<div id="page">'));
    check('write: the file and look buttons under Meny', ['btnNew', 'btnOpen', 'btnSave', 'btnSaveAs', 'btnPdf', 'btnWord', 'btnCopy', 'btnSmaller', 'btnBigger', 'btnLines', 'btnThinner', 'btnThicker'].filter(id => !menu.includes(`id="${id}"`)), []);
    check('write: read, words, dictate and undo under the text', /<div id="page">[\s\S]*?<\/div>\s*<div id="readBar"[\s\S]*?id="btnRead" class="kr"[\s\S]*?id="btnWords" class="kr"[\s\S]*?id="btnDict" class="kr"[\s\S]*?id="btnPaste" class="kr"[\s\S]*?id="btnUndo" class="kr"/.test(s) && /id="btnMenu"[^>]*aria-controls="menu"/.test(s), true); }
  check('engraving: read aloud, dictate and paste under the tag', /<div id="cardBar">\s*<button id="btnSpeak"[\s\S]*?id="btnDict"[\s\S]*?id="btnPaste"[\s\S]*?<\/div>\s*<div id="fit"/.test(read('gravyr.html')), true);
  check('engraving: pictures under a button, own pictures and a photo', ['btnPics', 'btnOwnPic', 'btnPhoto', 'picDlg', 'camDlg'].map(id => read('gravyr.html').includes(`id="${id}"`)), [true, true, true, true, true]);
  check('engraving: the text is written on the card, not in a box at the side', [/<textarea id="txt"[^>]*wrap="off"/.test(read('gravyr.html')), /id="pText"[\s\S]*?<textarea/.test(read('gravyr.html'))], [true, false]);
  check('slideshow: the text is written on the slide, not in a box at the side', [/<textarea/.test(bild), /createElement\('textarea'\)/.test(bild), /\{ edit: !reading \}/.test(bild)], [false, true, true]);
  check('pictures: one folder for every part, chosen in Inställningar', [/id="btnDir"/.test(read('installningar.html')), /ktPickImages\(/.test(read('bildspel.html')), /ktPickImages\(/.test(read('almanacka.html'))], [true, true, true]);
  check('slideshow: the page buttons under the list, and kept when closed', [/<div id="left">\s*<nav id="list"[\s\S]*?id="pageBar"[\s\S]*?<\/div>\s*<\/div>\s*<section id="mid"/.test(read('bildspel.html')), /pagehide/.test(read('bildspel.html'))], [true, true]);
  check('close buttons: settings, and the booking and file dialogs', [/id="btnClose"/.test(read('installningar.html')), /id="btnBookX"/.test(read('almanacka.html')), /id="btnFileX"/.test(read('almanacka.html'))], [true, true, true]);
}
/* ---- 9d. The almanac on mouse-over: the times say the times, the name says the name ---- */
{
  const alm = read('almanacka.html');
  check('hover: the booking button says only its name', /what\.dataset\.speak = b\.text;/.test(alm) && /main\.dataset\.speak = b\.text;/.test(alm), true);
  check('hover: start, length and end each say themselves', ['tRow start', 'tLen', 'tRow end'].every(c => new RegExp(`class="${c}" \\$\\{spk\\(`).test(alm)), true);
  check('hover: the time line is read though hidden from screen readers', /id="ovPanel"[^>]*aria-hidden="true"[^>]*data-hover-read/.test(alm) && /data-hover-read/.test(read('js/tal.js')), true);
  check('booking: the summary sits by the buttons, the time kind by "När?"', /<p id="bSummary" class="grow"/.test(alm) && /class="secHead">\s*<h3 id="whenHead"/.test(alm), true);
}
/* ---- 9e. Own pictures on bookings, and the calculator's digit size ---- */
{
  const A = require(path.join(KT, 'js/almanacka-logik.js'));
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const own = A.cleanOwn([{ id: 'o-abc', name: ' Min  hund ', img: png }, { id: 'o-abc', img: png }, { id: 'x1', img: png },
    { id: 'o-d', img: 'https://example.com/a.png' }, { id: 'o-e', img: 'data:image/svg+xml;base64,AAAA' }, { id: 'o-f', img: 'data:image/png;base64,' + 'A'.repeat(400001) }]);
  check('own pictures: only real, small pictures with an own id', own, [{ id: 'o-abc', name: 'Min hund', img: png }]);
  check('own pictures: a booking keeps an own picture that exists', A.cleanBookings([{ date: '2026-12-11', pic: 'o-abc' }, { date: '2026-12-11', pic: 'o-zzz' }], ['clock', 'o-abc']).map(b => b.pic), ['o-abc', '']);
  check('own pictures: a name from the file, not from a camera', ['tandläkare.jpg', 'IMG_1234.JPG', 'Skärmavbild 2026-12-11.png', 'min_hund.png', '20261211_101010.jpg'].map(A.nameOfFile), ['tandläkare', '', '', 'min hund', '']);
  check('own pictures: the file takes only the pictures in use', A.fileOf([{ pic: 'o-a' }], [{ id: 'o-a' }, { id: 'o-b' }]).own, [{ id: 'o-a' }]);
  const m = A.mergeOwn([{ id: 'o-a', name: '', img: png }], [{ id: 'o-a', name: '', img: 'data:image/png;base64,QUJD' }, { id: 'o-b', name: '', img: png }], [{ pic: 'o-a' }, { pic: 'o-b' }, { pic: 'clock' }]);
  check('own pictures: an opened file joins, the same picture once, a taken id renamed',
    [m.own.length, m.bookings[0].pic !== 'o-a' && m.own.some(o => o.id === m.bookings[0].pic), m.bookings[1].pic, m.bookings[2].pic], [2, true, 'o-a', 'clock']);
  const alm = read('almanacka.html');
  check('own pictures: add, drop, paste and remove in the booking', [/className = 'addOwn'/, /'drop'/, /'paste'/, /id="btnOwnDel"/].map(r => r.test(alm)), [true, true, true, true]);
  const kal = read('kalkylator.html');
  check('calculator: smaller and bigger digits, kept', [/id="btnSmaller"/, /id="btnBigger"/, /var\(--ks,1\)/, /store\.size/].map(r => r.test(kal)), [true, true, true, true]);
}
/* ---- 10. The pictures ---- */
{
  check('every content picture has Swedish and English words and a drawing', KT_PICTOS.filter(p => !p.sv || !p.en || !p.body).map(p => p.id), []);
  check('content pictures have unique names', new Set(KT_PICTOS.map(p => p.id)).size, KT_PICTOS.length);
  check('a picture is an svg in the text colour, hidden from screen readers', /^<svg viewBox="0 0 24 24"[^>]*aria-hidden="true"[^>]*stroke="currentColor"/.test(ktIcon('speak')), true);
  check('an unknown picture is nothing', ktIcon('nothing-here'), '');
  // every data-ic and data-icon a page uses exists
  const pages = fs.readdirSync(KT).filter(f => f.endsWith('.html'));
  const missing = [];
  for (const p of pages) for (const m of read(p).matchAll(/data-ic(?:on)?="([\w-]+)"/g)) if (!ktIconBody(m[1])) missing.push(`${p}: ${m[1]}`);
  for (const p of pages) for (const m of read(p).matchAll(/ktIcon\('([\w-]+)'/g)) if (!ktIconBody(m[1])) missing.push(`${p}: ${m[1]}`);
  check('every picture the pages use exists', missing, []);
}

/* ---- 11. The app is whole: offline, installable, no Bliss ---- */
{
  const sw = read('sw.js');
  const core = JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  check('sw: every file in CORE exists', core.filter(f => f !== './' && !fs.existsSync(path.join(KT, f))), []);
  const pages = fs.readdirSync(KT).filter(f => f.endsWith('.html'));
  check('sw: every page is kept offline', pages.filter(p => !core.includes(p)), []);
  // every local file a page or the stylesheet loads is kept offline
  const used = new Set();
  for (const p of pages) for (const m of read(p).matchAll(/(?:src|href)="([^"#?:$]+)"/g)) used.add(m[1]);
  for (const m of read('css/kt.css').matchAll(/url\(\.\.\/([^)]+)\)/g)) used.add(m[1]);
  for (const m of read('manifest.webmanifest').matchAll(/"src": "([^"]+)"/g)) used.add(m[1]);
  check('sw: every file the pages use is in CORE', [...used].filter(f => !core.includes(f)).sort(), []);
  // a new file in js/ or css/ must be in CORE too
  const own = ['js', 'css', 'icons'].flatMap(d => fs.readdirSync(path.join(KT, d)).map(f => `${d}/${f}`));
  check('sw: every script, style and icon is in CORE', own.filter(f => !core.includes(f)), []);
  check('sw: the version is set and the cache is Kontoret\'s own', [/const VERSION = '\d{4}-\d{2}-\d{2}\.\d+';/.test(sw), /k\.startsWith\('kontoret-'\)/.test(sw)], [true, true]);
  const man = JSON.parse(read('manifest.webmanifest'));
  check('manifest: installable', [man.name, man.display, man.start_url, ['192x192', '512x512'].every(s => man.icons.some(i => i.sizes === s && fs.existsSync(path.join(KT, i.src))))],
    ['Kontoret', 'standalone', './', true]);
  check('manifest: a maskable icon', man.icons.some(i => i.purpose === 'maskable'), true);
  // Bliss is gone: no symbols, word lists, engine, form families or BCI data
  const all = [...pages, 'sw.js', 'manifest.webmanifest', 'css/kt.css', ...fs.readdirSync(path.join(KT, 'js')).map(f => 'js/' + f)];
  check('no Bliss anywhere', all.filter(f => /bliss|BCI\b|blisstext|formfamilj|glos/i.test(read(f))), []);
  check('nothing from Blissverktyget is loaded (../)', pages.filter(p => /(src|href)="\.\.\//.test(read(p))), []);
  // every page: Swedish, a viewport, the manifest, the shared style, the top bar's buttons, the service worker
  const need = [/<html lang="sv">/, /name="viewport"/, /rel="manifest"/, /href="css\/kt\.css"/, /id="ktHoverBtn"/, /src="js\/pwa\.js"/, /src="js\/tal\.js"/, /src="js\/styrning\.js"/];
  check('every page has what every page needs', pages.flatMap(p => need.filter(r => !r.test(read(p))).map(r => `${p}: ${r}`)), []);
  check('every part has the way home', pages.filter(p => p !== 'index.html' && !/class="homeLink" href="index\.html"/.test(read(p))), []);
  // buttons at least 44 px, a focus ring, and quiet motion
  const css = read('css/kt.css');
  check('css: 44 px targets, focus ring, reduced motion', [/--target:44px/.test(css), /:focus-visible\{outline:3px/.test(css), /prefers-reduced-motion: reduce/.test(css)], [true, true, true]);
  // the Swedish words have English beside them
  const untranslated = [];
  for (const p of pages) for (const m of read(p).matchAll(/<(button|a|h1|h2|p|span|label)\b([^>]*)>\s*<span class="w">([^<]+)<\/span>/g)) if (!/data-en=/.test(m[2])) untranslated.push(`${p}: ${m[3]}`);
  check('buttons with words have English words too', untranslated, []);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
