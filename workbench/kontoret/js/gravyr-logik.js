/* Kontoret — Gravyr's card, without the page (2026-12-11), so node can test it.
   The card is an SVG in millimetres (1 unit = 1 mm) for a laser: black is
   engraved, a red hairline is cut (LightBurn and others sort by colour).
   What is on the card: a picture (one of KT_PICTOS, or an own picture: pic "own"
   with img a data URL, engraved as a grey picture) and one or more rows of
   text, centred in the room the ring holes leave free.
   measure(text, heightMM, font) → the text's width in mm (the page measures
   with a canvas; a test may give its own). */
'use strict';
const KtGravyr = (() => {
  const FONTS = {
    atkinson: 'Atkinson Hyperlegible Next, Atkinson Hyperlegible, Arial, sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
  };
  const FORMATS = { '85x55': [85, 55], '100x50': [100, 50], '60x40': [60, 40], '148x105': [148, 105], '210x148': [210, 148] };
  const DEFAULT = {
    text: '', pic: '', img: '', place: 'above',            // the picture above the text, or to its left
    W: 85, H: 55, cutFrame: true, cornerR: 4,
    holes: [], holeD: 4,
    txtH: 8, picH: 22, gap: 3, penW: 0.4, posY: 0, font: 'atkinson',
    txtX: 0, txtY: 0,                            // the text alone moved: right and up (mm); it may lie over the picture
    picX: 0, picY: 0,                            // the picture alone moved: right and up (mm)
    picT: 0,                                     // the picture's transparency (%): 0 solid … 90 almost gone
    txtW: 0,                                     // the letters' line made thicker (mm): 0 as the typeface draws them
  };
  const OWN_IMG = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
  const LINE = 1.25;                             // a text row is 1.25 × its height
  const HOLE_IN = 5;                             // a hole's centre from its edge (mm)
  const MARGIN = 2;                              // nothing is engraved closer to an edge (mm)
  const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== '' && v !== null ? Math.min(hi, Math.max(lo, +v)) : d);
  /** a card's settings from anywhere (a file, the browser's store), within sane limits */
  function clean(o) {
    const s = Object.assign({}, DEFAULT);
    if (!o || typeof o !== 'object') return s;
    if (typeof o.text === 'string') s.text = o.text.slice(0, 400);
    if (typeof o.pic === 'string') s.pic = o.pic.slice(0, 30);
    if (typeof o.img === 'string' && OWN_IMG.test(o.img) && o.img.length <= 600000) s.img = o.img;
    if (s.pic === 'own' && !s.img) s.pic = '';
    if (o.place === 'left' || o.place === 'above') s.place = o.place;
    s.W = num(o.W, 20, 600, s.W); s.H = num(o.H, 15, 600, s.H);
    s.cutFrame = o.cutFrame !== false;
    s.cornerR = num(o.cornerR, 0, 30, s.cornerR);
    s.holes = Array.isArray(o.holes) ? [...new Set(o.holes.filter(h => ['top', 'right', 'bottom', 'left'].includes(h)))] : [];
    s.holeD = num(o.holeD, 1, 20, s.holeD);
    s.txtH = num(o.txtH, 2, 60, s.txtH); s.picH = num(o.picH, 5, 300, s.picH);
    s.gap = num(o.gap, 0, 40, s.gap); s.penW = num(o.penW, 0.1, 3, s.penW);
    s.txtW = Math.round(num(o.txtW, 0, 2, 0) * 10) / 10;
    s.posY = num(o.posY, -300, 300, s.posY);
    s.txtX = num(o.txtX, -300, 300, 0); s.txtY = num(o.txtY, -300, 300, 0);
    s.picX = num(o.picX, -300, 300, 0); s.picY = num(o.picY, -300, 300, 0);
    s.picT = Math.round(num(o.picT, 0, 90, 0));
    if (FONTS[o.font]) s.font = o.font;
    return s;
  }
  const rows = (s) => String(s.text || '').split(/\r?\n/).map(r => r.replace(/\s+/g, ' ').trim()).filter(Boolean);
  /** the free room inside the holes: [x0, y0, x1, y1] */
  function room(s) {
    // a margin of MARGIN from every edge; a side with a hole keeps the hole's room too
    const keep = HOLE_IN + s.holeD / 2 + 1.5;
    return [s.holes.includes('left') ? keep : MARGIN, s.holes.includes('top') ? keep : MARGIN,
      s.W - (s.holes.includes('right') ? keep : MARGIN), s.H - (s.holes.includes('bottom') ? keep : MARGIN)];
  }
  /** one row broken into rows no wider than maxW (mm), between words; a single word wider stays whole */
  function wrapRow(row, maxW, width) {
    const out = [];
    let cur = '';
    for (const word of String(row).replace(/\s+/g, ' ').trim().split(' ')) {
      if (!word) continue;
      const next = cur ? cur + ' ' + word : word;
      if (!cur || width(next) <= maxW + 0.01) cur = next; else { out.push(cur); cur = word; }
    }
    if (cur) out.push(cur);
    return out;
  }
  /** how wide a row of text may be: the room, less the picture beside it */
  function textRoom(s, pic) {
    const [x0, , x1] = room(s);
    return Math.max(s.txtH * 2, x1 - x0 - (pic && s.place === 'left' ? s.picH + s.gap : 0));
  }
  /** where everything goes, and whether it fits */
  function layout(s, measure, hasPic) {
    const pic = !!(s.pic && hasPic);
    // a row too wide for the card is broken into more rows
    const maxW = textRoom(s, pic), width = (r) => measure(r, s.txtH, FONTS[s.font]);
    const rs = rows(s).flatMap(r => wrapRow(r, maxW, width));
    const textW = rs.length ? Math.max(...rs.map(r => measure(r, s.txtH, FONTS[s.font]))) : 0;
    const textH = rs.length ? s.txtH + (rs.length - 1) * s.txtH * LINE : 0;
    const both = pic && rs.length;
    let w, h;
    if (s.place === 'left') { w = (pic ? s.picH : 0) + (both ? s.gap : 0) + textW; h = Math.max(pic ? s.picH : 0, textH); }
    else { w = Math.max(pic ? s.picH : 0, textW); h = (pic ? s.picH : 0) + (both ? s.gap : 0) + textH; }
    const [x0, y0, x1, y1] = room(s);
    const top = y0 + (y1 - y0 - h) / 2 - s.posY;
    const L = { rows: rs, maxW, pic, textW, textH, w, h, x0, y0, x1, y1, top, overCard: w > s.W + 0.01 || h > s.H + 0.01 };
    const inRoom = (x, y, ww, hh) => x >= x0 - 0.01 && x + ww <= x1 + 0.01 && y >= y0 - 0.01 && y + hh <= y1 + 0.01;
    L.fits = w <= x1 - x0 + 0.01 && top >= y0 - 0.01 && top + h <= y1 + 0.01;
    if (s.txtX || s.txtY || s.picX || s.picY) {
      // the text or the picture was moved on its own: each must be inside the room
      const p = picAt(s, L);
      const pf = !pic || inRoom(p.x, p.y, s.picH, s.picH);
      const t = textAt(s, L);
      L.fits = pf && (!rs.length || inRoom(t.anchor === 'middle' ? t.x - textW / 2 : t.x, t.y, textW, textH));
    }
    return L;
  }
  /** the biggest text height (at most `max`, in half millimetres) that fits the card */
  function fitText(s, measure, hasPic, max = 30) {
    const t = Object.assign({}, s, { posY: 0, txtX: 0, txtY: 0, picX: 0, picY: 0 });
    for (let h = max; h >= 2; h -= 0.5) { t.txtH = h; if (layout(t, measure, hasPic).fits) return h; }
    return 2;
  }
  /** where the text block starts: x (its middle, or its left edge beside a picture), y its top */
  /* where the text is before it is moved: its own place by the picture, kept on the card */
  function textHome(s, L) {
    const cx = (L.x0 + L.x1) / 2;
    let at;
    if (!L.pic) at = { x: cx, y: L.top, anchor: 'middle' };
    else if (s.place === 'left') at = { x: cx - L.w / 2 + s.picH + (L.rows.length ? s.gap : 0), y: L.top + (L.h - L.textH) / 2, anchor: 'start' };
    else at = { x: cx, y: L.top + s.picH + (L.rows.length ? s.gap : 0), anchor: 'middle' };
    return keepOn(at, L);
  }
  /* the text moved from there (txtX right, txtY up), still on the card */
  function textAt(s, L) {
    const h = textHome(s, L);
    return keepOn({ x: h.x + (s.txtX || 0), y: h.y - (s.txtY || 0), anchor: h.anchor }, L);
  }
  /* how far the text can be moved and stay on the card, wherever the picture is: [min, max] for txtX and txtY (mm) */
  function textReach(s, L) {
    const h = textHome(s, L), left = h.anchor === 'middle' ? h.x - L.textW / 2 : h.x;
    const pos = (n) => Math.max(0, Math.floor(n * 2 + 1e-6) / 2);
    return { x: [-pos(left - L.x0), pos(L.x1 - L.textW - left)], y: [-pos(L.y1 - L.textH - h.y), pos(h.y - L.y0)] };
  }
  /* the text always stays on the card: pushed back inside the free room (a big picture,
     or a text moved too far, never takes it away); over the picture it lies in front */
  function keepOn(at, L) {
    const w = L.textW, h = L.textH;
    const left = at.anchor === 'middle' ? at.x - w / 2 : at.x;
    const inX = w >= L.x1 - L.x0 ? (L.x0 + L.x1 - w) / 2 : Math.min(Math.max(left, L.x0), L.x1 - w);
    const y = h >= L.y1 - L.y0 ? (L.y0 + L.y1 - h) / 2 : Math.min(Math.max(at.y, L.y0), L.y1 - h);
    return { x: at.anchor === 'middle' ? inX + w / 2 : inX, y, anchor: at.anchor };
  }
  /** where the picture's top left corner is */
  function picAt(s, L) {
    const cx = (L.x0 + L.x1) / 2, dx = s.picX || 0, dy = -(s.picY || 0);
    if (s.place === 'left') return { x: cx - L.w / 2 + dx, y: L.top + (L.h - s.picH) / 2 + dy };
    return { x: cx - s.picH / 2 + dx, y: L.top + dy };
  }
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const f2 = (n) => (Math.round(n * 100) / 100).toString();
  /** the picture's drawing on a 24-unit grid: an own picture, or iconBody(id) for one of the app's */
  function picBody(s, iconBody) {
    if (s.pic === 'own') return s.img ? `<image x="0" y="0" width="24" height="24" preserveAspectRatio="xMidYMid meet" href="${s.img}" xlink:href="${s.img}"/>` : '';
    return s.pic && iconBody ? iconBody(s.pic) : '';
  }
  const hasPic = (s, iconBody) => !!picBody(s, iconBody);
  /** the card as an SVG; iconBody(id) → the picture's drawing on a 24-unit grid */
  function svg(s, measure, iconBody) {
    const body = picBody(s, iconBody);
    const L = layout(s, measure, !!body);
    let engrave = '';
    const { x: tx, y: ty, anchor } = textAt(s, L);
    if (L.pic) {
      const k = s.picH / 24;
      const { x: px, y: py } = picAt(s, L);
      const op = s.picT ? ` opacity="${f2(1 - s.picT / 100)}"` : '';
      engrave += `<g id="bild" transform="translate(${f2(px)} ${f2(py)}) scale(${(Math.round(k * 1e5) / 1e5)})" stroke-width="${f2(s.penW / k)}"${op}>${body}</g>`;
    }
    // the text is drawn after the picture, so it lies in front of it; where it lies over
    // the picture, a white edge round the letters keeps them clear (white is not engraved)
    let over = false;
    if (L.pic && L.rows.length) {
      const p = picAt(s, L), left = anchor === 'middle' ? tx - L.textW / 2 : tx;
      over = left < p.x + s.picH && left + L.textW > p.x && ty < p.y + s.picH && ty + L.textH > p.y;
    }
    // thicker letters: a black line of txtW round every letter (half of it outside)
    const thick = s.txtW ? ` stroke="#000" stroke-width="${f2(s.txtW)}" stroke-linejoin="round"` : '';
    const edgeW = f2(s.txtH * 0.18 + s.txtW);
    const edge = over && !thick ? ` stroke="#FFF" stroke-width="${edgeW}" stroke-linejoin="round" paint-order="stroke"` : thick || ' stroke="none"';
    L.rows.forEach((r, i) => {
      // the baseline: the first row's letters stand on its height, the next rows follow
      const y = ty + s.txtH * 0.8 + i * s.txtH * LINE;
      const at = `x="${f2(tx)}" y="${f2(y)}" text-anchor="${anchor}" font-family="${FONTS[s.font]}" font-size="${f2(s.txtH)}"`;
      // thick letters over the picture: the white edge is a row of its own behind them
      if (over && thick) engrave += `<text ${at} fill="#FFF" stroke="#FFF" stroke-width="${edgeW}" stroke-linejoin="round">${esc(r)}</text>`;
      engrave += `<text ${at} fill="#000"${edge}>${esc(r)}</text>`;
    });
    let cut = '';
    if (s.cutFrame) cut += `<rect x="0.05" y="0.05" width="${f2(s.W - 0.1)}" height="${f2(s.H - 0.1)}" rx="${f2(s.cornerR)}" fill="none"/>`;
    const at = { top: [s.W / 2, HOLE_IN], right: [s.W - HOLE_IN, s.H / 2], bottom: [s.W / 2, s.H - HOLE_IN], left: [HOLE_IN, s.H / 2] };
    for (const side of s.holes) cut += `<circle cx="${f2(at[side][0])}" cy="${f2(at[side][1])}" r="${f2(s.holeD / 2)}" fill="none"/>`;
    return {
      fits: L.fits, overCard: L.overCard,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f2(s.W)}mm" height="${f2(s.H)}mm" viewBox="0 0 ${f2(s.W)} ${f2(s.H)}">` +
        `<g id="gravyr" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round" style="color:#000">${engrave}</g>` +
        `<g id="skar" fill="none" stroke="#FF0000" stroke-width="0.1">${cut}</g></svg>`,
    };
  }
  return { FONTS, FORMATS, DEFAULT, LINE, clean, rows, wrapRow, room, layout, textAt, textReach, picAt, fitText, hasPic, svg };
})();
if (typeof module === 'object' && module.exports) module.exports = KtGravyr;
