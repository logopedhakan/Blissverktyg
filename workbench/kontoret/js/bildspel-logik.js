/* Kontoret — Bildspel's rules, without the page (2026-12-11), so node can test them.
   Needs js/kt.js.
   A show: { v: 1, format: '16:9' | '4:3', auto: 0 (seconds, 0 = by hand), read: false,
             slides: [{ text, img: 'data:image/…' | '', bg: '#RRGGBB', layout, size,
                       weight: 1–9 (how thick the letters are; 5 is the usual),
                       picSize: 10–90 (the picture's share of the slide, in %; left out = as much as the text leaves),
                       ink: '#RRGGBB' (the text colour; left out = black or white by itself, from the background) }] } */
'use strict';
const KtBild = (() => {
  // calm backgrounds, light and dark; the text colour follows by itself (inkFor)
  const COLORS = [
    { c: '#FFFFFF', sv: 'Vit', en: 'White' }, { c: '#FFF8E1', sv: 'Gräddvit', en: 'Cream' },
    { c: '#FFF59D', sv: 'Gul', en: 'Yellow' }, { c: '#E3F0FF', sv: 'Ljusblå', en: 'Light blue' },
    { c: '#E6F4EA', sv: 'Ljusgrön', en: 'Light green' }, { c: '#FCE4EC', sv: 'Rosa', en: 'Pink' },
    { c: '#EDE7F6', sv: 'Lila', en: 'Lilac' }, { c: '#ECEFF1', sv: 'Grå', en: 'Grey' },
    { c: '#12324F', sv: 'Mörkblå', en: 'Dark blue' }, { c: '#111111', sv: 'Svart', en: 'Black' },
  ];
  // text colours to choose; without a choice the text is black or white by itself (inkFor)
  const INKS = [
    { c: '#111111', sv: 'Svart', en: 'Black' }, { c: '#FFFFFF', sv: 'Vit', en: 'White' },
    { c: '#12324F', sv: 'Mörkblå', en: 'Dark blue' }, { c: '#1565C0', sv: 'Blå', en: 'Blue' },
    { c: '#C62828', sv: 'Röd', en: 'Red' }, { c: '#2E7D32', sv: 'Grön', en: 'Green' },
    { c: '#E65100', sv: 'Orange', en: 'Orange' }, { c: '#6A1B9A', sv: 'Lila', en: 'Purple' },
    { c: '#FFD600', sv: 'Gul', en: 'Yellow' }, { c: '#616161', sv: 'Grå', en: 'Grey' },
  ];
  const LAYOUTS = ['above', 'left', 'text', 'pic'];
  const SIZES = ['s', 'm', 'l', 'xl', 'xxl', 'xxxl'];
  const WEIGHTS = KT_WEIGHTS;                        // how thick the letters are, thin to thick (js/kt.js)
  const WEIGHT_STD = 5;
  const PIC_MIN = 10, PIC_MAX = 90;
  const cleanPic = (p) => (Number.isInteger(p) && p >= PIC_MIN && p <= PIC_MAX && p % 5 === 0 ? p : null);
  const cleanWeight = (w) => (Number.isInteger(w) && w >= 1 && w <= WEIGHTS.length ? w : WEIGHT_STD);
  const FORMATS = { '16:9': [16, 9], '4:3': [4, 3] };
  const HEX = /^#[0-9A-Fa-f]{6}$/;
  const IMG = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+=*$/;
  function newSlide(from) {
    const s = { text: '', img: '', bg: from ? from.bg : '#FFFFFF', layout: from ? from.layout : 'above', size: from ? from.size : 'm', weight: from ? cleanWeight(from.weight) : WEIGHT_STD };
    if (from && HEX.test(from.ink)) s.ink = from.ink;             // a new slide keeps the text colour too
    return s;
  }
  /** the text colour that reads best on a background: near black or white */
  function inkFor(bg) {
    const m = HEX.test(bg) ? bg : '#FFFFFF';
    const ch = [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    return L > 0.18 ? '#111111' : '#FFFFFF';
  }
  /** a slide's text colour: the chosen one, or the one that reads best on its background */
  const inkOf = (s) => (s && HEX.test(s.ink) ? s.ink : inkFor(s && s.bg));
  /* A show file can come from anyone: keep only what the app itself could have
     written. A picture must be a picture (data:image/… in base64), never a link. */
  function cleanShow(o) {
    const show = { v: 1, format: '16:9', auto: 0, read: false, slides: [] };
    if (!o || typeof o !== 'object') return null;
    if (o.format in FORMATS) show.format = o.format;
    if ([0, 5, 10, 20].includes(+o.auto)) show.auto = +o.auto;
    show.read = o.read === true;
    if (!Array.isArray(o.slides)) return null;
    for (const s of o.slides.slice(0, 300)) {
      if (!s || typeof s !== 'object') continue;
      const slide = {
        text: typeof s.text === 'string' ? s.text.slice(0, 2000) : '',
        img: typeof s.img === 'string' && s.img.length < 15e6 && IMG.test(s.img) ? s.img : '',
        bg: HEX.test(s.bg) ? s.bg.toUpperCase() : '#FFFFFF',
        layout: LAYOUTS.includes(s.layout) ? s.layout : 'above',
        size: SIZES.includes(s.size) ? s.size : 'm',
        weight: cleanWeight(s.weight),
      };
      if (cleanPic(s.picSize)) slide.picSize = cleanPic(s.picSize);
      if (HEX.test(s.ink)) slide.ink = s.ink.toUpperCase();
      show.slides.push(slide);
    }
    if (!show.slides.length) show.slides.push(newSlide());
    return show;
  }
  /** a text from Skriv as slides: every paragraph (an empty line between) a slide of its own */
  function slidesFromText(text, from) {
    return String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
      .map(p => Object.assign(newSlide(from), { text: p, layout: from && from.layout !== 'pic' ? from.layout : 'text' }));
  }
  /** what a slide says when it is read aloud */
  const spoken = (s) => String(s.text || '').replace(/\s+/g, ' ').trim();
  return { COLORS, INKS, LAYOUTS, SIZES, WEIGHTS, WEIGHT_STD, PIC_MIN, PIC_MAX, FORMATS, newSlide, inkFor, inkOf, cleanShow, slidesFromText, spoken };
})();
if (typeof module === 'object' && module.exports) module.exports = KtBild;
