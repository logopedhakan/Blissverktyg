#!/usr/bin/env node
/* Blissverktyget — tests for writing text as Bliss, and for opening shared files safely. No dependencies:
     node tests/run.js
   Loads the real page scripts (data, sv-morph.js, blisstext.js and Skriv's
   lookup from app.js) into a sandbox, the way the pages load them, and checks
   the results against a hand-written key. Not published (only workbench/ is). */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WB = path.join(__dirname, '..', 'workbench');
const read = (f) => fs.readFileSync(path.join(WB, f), 'utf8');
// top-level const/let in a classic script is not a property of the sandbox: make the globals the tests need visible
const globalize = (src, names) => src.replace(new RegExp(`^(const|let) (${names.join('|')})\\b`, 'gm'), 'var $2');

let pass = 0, fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++;
  else { fail++; console.log(`✗ ${name}\n    want ${JSON.stringify(want)}\n    got  ${JSON.stringify(got)}`); }
}

function sandbox(lang) {
  const store = {};
  const ctx = vm.createContext({
    console, window: {},
    wbLang: () => lang,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  });
  vm.runInContext(globalize(read('js/data/bliss-data.js'), ['BLISS_DATA']), ctx, { filename: 'bliss-data.js' });
  vm.runInContext(globalize(read('js/data/glosses.js'), ['BLISS_GLOSSES', 'GLOSS_LANGS']), ctx, { filename: 'glosses.js' });
  vm.runInContext(globalize(read('js/shared/sv-morph.js'), ['SvMorph']), ctx, { filename: 'sv-morph.js' });
  // Bliss-glosor's writing rules (2026-11-19), loaded the way the pages load them
  for (const f of ['js/shared/bliss-grammar.js', 'js/data/bliss-skriv-data.js', 'js/data/bliss-synonymer.js',
    'js/data/bliss-harledda.js', 'js/shared/bliss-skriv.js', 'js/shared/skriv-glosor.js'])
    vm.runInContext(globalize(read(f), ['SkrivGlosor']), ctx, { filename: f });
  return ctx;
}

/* ---------- 1. morphology: inflected Swedish word -> BCI-AV base form + form ----------
   Key written from Swedish grammar (not derived from the rules), ported from
   the Bliss-glosor trainer's tests.html. null = not in BCI-AV: stays text. */
{
  const ctx = sandbox('sv');
  const M = ctx.SvMorph;
  const D = 'definite_form', P = 'plural', PR = 'present_action', PA = 'past_action';
  // exact gloss first (as the pages do), else the best analysis in context
  const resolveWord = (tok, prev) => {
    if (M.senses(tok).length) return [tok, []];
    let an = M.analyze(tok, M.senses);
    const want = an.length > 1 ? M.contextPrefers(prev) : null;
    if (want) an = [...an.filter(a => a.pos === want), ...an.filter(a => a.pos !== want)];
    return an.length ? [an[0].lemma, an[0].keys] : [null, []];
  };
  const CASES = [
    ['barnen', 'barn', [P, D]], ['sjunger', 'sjunga', [PR]], ['glatt', 'glad', []], ['sällan', null, []],
    // nouns
    ['barnet', 'barn', [D]], ['bilen', 'bil', [D]], ['bilarna', 'bil', [P, D]], ['bilar', 'bil', [P]],
    ['flickorna', 'flicka', [P, D]], ['flickan', 'flicka', [D]], ['flickor', 'flicka', [P]],
    ['hundarna', 'hund', [P, D]], ['hundar', 'hund', [P]], ['huset', 'hus', [D]], ['husen', 'hus', [P, D]],
    ['böckerna', 'bok', [P, D]], ['mamman', 'mamma', [D]], ['tjejerna', 'tjej', [P, D]],
    ['händerna', 'hand', [P, D]], ['fötter', 'fot', [P]], ['ögonen', 'öga', [P, D]],
    ['katterna', 'katt', [P, D]], ['parken', 'park', [D]], ['äpplen', 'äpple', [P]],
    // verbs: present / past / irregular
    ['äter', 'äta', [PR]], ['åt', 'äta', [PA]], ['är', 'vara', [PR]], ['var', 'var', []],
    ['sprang', 'springa', [PA]], ['springer', 'springa', [PR]], ['sjöng', 'sjunga', [PA]],
    ['gick', 'gå', [PA]], ['går', 'gå', [PR]], ['vill', 'vilja', [PR]], ['ville', 'vilja', [PA]],
    ['kan', 'kunna', [PR]], ['sover', 'sova', [PR]], ['sov', 'sova', [PA]], ['leker', 'leka', [PR]], ['bor', 'bo', [PR]],
    ['trodde', 'tro', [PA]], ['läste', 'läsa', [PA]], ['köpte', 'köpa', [PA]], ['läser', 'läsa', [PR]],
    ['arbetar', 'arbeta', [PR]], ['arbetade', 'arbeta', [PA]], ['hoppade', 'hoppa', [PA]], ['tittar', 'titta', [PR]],
    ['står', 'stå', [PR]], ['har', 'ha', [PR]],
    // adjectives / adverbs
    ['stora', 'stor', []], ['stort', 'stor', []], ['större', 'stor', []], ['störst', 'stor', []],
    ['snabbt', 'snabb', []], ['högt', 'hög', []], ['gladare', 'glad', []],
    ['små', 'liten', []], ['gamla', 'gammal', []], ['gröna', 'grön', []],
    // found in running text
    ['läraren', 'lärare', [D]], ['fåglarna', 'fågel', [P, D]], ['fönstret', 'fönster', [D]],
    ['cykeln', 'cykel', [D]], ['cyklar', 'cykla', [PR]],            // no context: the verb (the noun stays an option)
    ['cyklar', 'cykel', [P], 'två'], ['cyklar', 'cykla', [PR], 'han'], ['hela', 'hel', []], ['alla', 'alla', []],
    ['mannen', 'man', [D]],
    // exact words stay exact (no analysis)
    ['mat', 'mat', []], ['hus', 'hus', []], ['sol', 'sol', []], ['barn', 'barn', []], ['ofta', 'ofta', []],
  ];
  for (const [tok, lemma, keys, prev] of CASES)
    check(`morphology: ${prev ? prev + ' ' : ''}${tok}`, resolveWord(tok, prev), [lemma, lemma === null ? [] : keys]);
}

/* ---------- 2. Bildspel/Gravyrkort: the shared word machine (blisstext.js) ---------- */
function bt(lang) {
  const ctx = sandbox(lang);
  vm.runInContext(globalize(read('js/shared/blisstext.js'), ['BT']), ctx, { filename: 'blisstext.js' });
  return ctx;
}
// Bildspel (2026-12-10): a word clicked in the Bliss text can be taken out of the text
{
  const ctx = bt('sv');
  const rm = (text, tok) => {
    const s = { text, words: [] }; ctx.BT.parse(s);
    const i = s.words.findIndex(w => w.token === tok);
    return ctx.BT.removeWord(s, i) ? [s.text, s.words.filter(w => !w.br).map(w => w.token).join('|')] : null;
  };
  check('blisstext: removeWord takes the word and one space out, punctuation stays',
    [rm('Jag vill gå till parken.', 'parken'), rm('Jag vill gå till parken.', 'Jag'), rm('hej Lisa\nkom hit', 'kom'), rm('mamma och pappa', 'pappa'), rm('Lisa?', '?')],
    [['Jag vill gå till.', 'Jag|vill|gå|till|.'], ['vill gå till parken.', 'vill|gå|till|parken|.'], ['hej Lisa\nhit', 'hej|Lisa|hit'], ['mamma och', 'mamma|och'], ['Lisa', 'Lisa']]);
}
// one word per entry: [token, symbol id or 'TEXT', indicator]
const words = (W) => W.filter(w => !w.br && !w.punct).map(w => [w.token, w.asText ? 'TEXT' : w.ids[w.pick], w.ind || '']);
{
  const ctx = bt('sv');
  const parse = (text) => { const s = { text, words: [] }; ctx.BT.parse(s); return words(s.words); };
  check('blisstext: inflected nouns and verbs', parse('barnen leker i parken och katterna sov'), [
    ['barnen', 13166, 'plural'], ['leker', 16200, ''], ['i', 14932, ''], ['parken', 15969, ''],
    ['och', 12374, ''], ['katterna', 12383, 'plural'], ['sov', 17009, 'past_action'],
  ]);
  check('blisstext: irregular verbs', parse('jag åt och gick hem'), [
    // gå = 18031 (walk): Bliss-glosor names 12343 "gå framåt" (advance), so plain "gå" is the walking one
    ['jag', 14916, ''], ['åt', 13906, 'past_action'], ['och', 12374, ''], ['gick', 18031, 'past_action'], ['hem', 14885, ''],
  ]);
  check('blisstext: the word before decides', parse('han cyklar men två cyklar står där'), [
    ['han', 14687, ''], ['cyklar', 21832, ''], ['men', 13094, ''], ['två', 8498, ''], ['cyklar', 12834, 'plural'],
    ['står', 17249, ''], ['där', 17707, ''],
  ]);
  check('blisstext: an inflected noun is not the pronoun', parse('mannen')[0][1] !== 14688, true);
  check('blisstext: no analysis stays text', parse('sällan')[0][1], 'TEXT');
  // the word under the symbol follows the base form when the form is changed
  const s = { text: 'gick', words: [] }; ctx.BT.parse(s);
  const w = s.words[0];
  w.ind = 'present_action'; ctx.BT.autoLabel(w);
  check('blisstext: label follows the base form', w.label, 'går');
}

/* ---------- 3. Skriv (js/editor/app.js): the lookup ranks the writing language first (#1) ---------- */
{
  const app = read('js/editor/app.js');
  const grab = (start, end) => {
    const i = app.indexOf(start);
    if (i < 0) throw new Error('app.js: not found: ' + start);
    return app.slice(i, app.indexOf(end, i));
  };
  const src = [grab('function wWriteLang()', 'function translatedGloss'), grab('let W_INDEX = null', '// Last pick per written word')].join('\n');
  for (const [lang, gloss, want] of [
    ['sv', '', { barn: 13166, gift: 16215, i: 14932 }],     // #1: Swedish interface, list showing the BCI names
    ['sv', 'sv', { barn: 13166, gift: 16215, i: 14932 }],
    ['en', '', { barn: 25658, gift: 14437, i: 14916 }],     // English stays English
  ]) {
    const ctx = sandbox(lang);
    ctx.lists = { A: { syms: [] } };
    vm.runInContext(`var lang = ${JSON.stringify(lang)}, glossLang = ${JSON.stringify(gloss)};\n` +
      globalize(src, ['W_INDEX', 'W_INDEX_LANG', 'W_LIST_REV', 'wListChanged']), ctx, { filename: 'app.js (Skriv lookup)' });
    ctx.wBuildIndex();
    const got = {};
    for (const k of Object.keys(want)) got[k] = ctx.W_INDEX.get(k)[0];
    check(`Skriv lookup, interface ${lang}, list gloss '${gloss}'`, got, want);
  }
}

/* ---------- 4. files from elsewhere: nothing in them may become markup or a script link ----------
   Shows, symbol lists, settings and almanacs are shared by mail and USB sticks.
   The checks run on the real functions, cut out of the pages. */
{
  const cut = (file, start, end) => {
    const t = read(file), i = t.indexOf(start);
    if (i < 0) throw new Error(`${file}: not found: ${start}`);
    const j = t.indexOf(end, i);
    if (j < 0) throw new Error(`${file}: not found: ${end}`);
    return t.slice(i, j);
  };
  const run = (src, file, names) => {
    const ctx = vm.createContext({ console, URL });
    vm.runInContext(globalize(src, names), ctx, { filename: file });
    return ctx;
  };
  const X = '"/><img src=x onerror=alert(1)>';

  // Bildspel: colours, numbers and pictures in an opened show
  const bs = run(cut('bildspel.html', 'const HEX_COLOR', 'function load('), 'bildspel.html (cleanShow)', ['HEX_COLOR', 'IMG_DATA', 'clampNum']);
  const PNG = 'data:image/png;base64,iVBORw0KGgo=';
  const bad = bs.cleanShow({ bg: '#fff' + X, textBg: X, pen: '35' + X, gap: 'x', imgPct: 999, title: {}, slides: [{ img: 'x" onload="alert(1)', text: 5, words: 'x' }] });
  check('Bildspel: bad values fall back', [bad.bg, bad.textBg, bad.pen, bad.gap, bad.imgPct, bad.title, bad.slides[0].img, bad.slides[0].text, bad.slides[0].words],
    ['#ffffff', null, 35, 8, 85, '', null, '', []]);
  const good = bs.cleanShow({ bg: '#12233d', textBg: '#fff6c2', pen: 50, gap: 12, imgPct: 40, title: 'Glass', slides: [{ img: PNG, text: 'hej', words: [] }] });
  check('Bildspel: good values stay', [good.bg, good.textBg, good.pen, good.gap, good.imgPct, good.title, good.slides[0].img],
    ['#12233d', '#fff6c2', 50, 12, 40, 'Glass', PNG]);

  // Bildspel: each slide has its own look (2026-11-19); a slide from an older file takes the show's
  const own = bs.cleanShow({ bg: '#112233', textBg: '#fff6c2', imgPct: 50, slides: [
    { bg: '#ffeecc', textBg: null, imgPct: 40 },            // its own look, no tile
    { bg: 'red' + X, textBg: X, imgPct: 999 },              // bad values: the show's look
  ] });
  check('Bildspel: a slide keeps its own look', [own.slides[0].bg, own.slides[0].textBg, own.slides[0].imgPct], ['#ffeecc', null, 40]);
  check('Bildspel: bad values on a slide fall back to the show', [own.slides[1].bg, own.slides[1].textBg, own.slides[1].imgPct], ['#112233', '#fff6c2', 85]);
  const look = run(cut('bildspel.html', 'const LOOK_DEFAULT', 'let show ='), 'bildspel.html (newSlide)', ['LOOK_DEFAULT', 'lookOf', 'newSlide']);
  const next = look.newSlide({ text: 'x', bg: '#000000', textBg: '#ffffff', imgPct: 70, img: 'data:' });
  check('Bildspel: a new slide starts with the look of the one before, nothing else', [next.bg, next.textBg, next.imgPct, next.text, next.img],
    ['#000000', '#ffffff', 70, '', null]);
  // the space between the symbols is the slide's own too (2026-11-19)
  const gaps = bs.cleanShow({ gap: 10, slides: [{ gap: 3 }, { gap: 'x' + X }, {}] });
  check('Bildspel: each slide has its own spacing, a bad or missing one is the show\'s', gaps.slides.map(x => x.gap), [3, 10, 10]);
  check('Bildspel: a new slide starts with the spacing of the one before', look.newSlide({ gap: 4 }).gap, 4);
  // the Bliss text under the picture or on it (2026-11-26): each slide's own, a bad or missing one is the show's
  const pos = bs.cleanShow({ textPos: 'bottom', slides: [{ textPos: 'top' }, { textPos: 'side' + X }, {}] });
  check('Bildspel: each slide keeps where its text goes', [pos.textPos, ...pos.slides.map(x => x.textPos), bs.cleanShow({ slides: [] }).textPos],
    ['bottom', 'top', 'bottom', 'bottom', 'under']);
  check('Bildspel: a new slide takes where the text went on the one before', [look.newSlide({ textPos: 'top' }).textPos, look.newSlide().textPos], ['top', 'under']);
  // the text's size is each slide's own: the show's symbol size, or as big as fits (2026-12-09)
  const tf = bs.cleanShow({ textFit: 'fill', slides: [{ textFit: 'show' }, { textFit: 'huge' + X }, {}] });
  check('Bildspel: each slide keeps its text size; a bad or missing one is the show\'s', [tf.textFit, ...tf.slides.map(x => x.textFit), bs.cleanShow({ slides: [] }).textFit],
    ['fill', 'show', 'fill', 'fill', 'show']);
  check('Bildspel: a new slide takes the text size of the one before', [look.newSlide({ textFit: 'fill' }).textFit, look.newSlide().textFit], ['fill', 'show']);
  check('Bildspel: Textens storlek replaced Textens bredd', [/id="optTextW"/.test(read('bildspel.html')), /<div id="fitBtns" class="choices" role="group" aria-labelledby="fitHead">/.test(read('bildspel.html'))], [false, true]);
  // the slides' format: one for the whole show, a portrait one included (2026-11-26)
  check('Bildspel: the format is kept, a bad or missing one is 16:9',
    [bs.cleanShow({ format: '9:16', slides: [] }).format, bs.cleanShow({ format: '3:4', slides: [] }).format,
     bs.cleanShow({ format: '2:1' + X, slides: [] }).format, bs.cleanShow({ slides: [] }).format], ['9:16', '3:4', '16:9', '16:9']);
  {
    const page = read('bildspel.html');
    const fm = run(cut('bildspel.html', 'const FORMATS', '// gap: the slide') + "\nvar show = { format: '9:16' };", 'bildspel.html (FORMATS)', ['FORMATS', 'slideSize']);
    check('Bildspel: a portrait show has tall slides, and PowerPoint gets the same size',
      [fm.slideSize(), Object.keys(fm.FORMATS).every(k => new RegExp(k.replace(':', '\\:')).test('16:9 4:3 1:1 3:4 9:16')),
       /<p:sldSz cx="\$\{slideSize\(\)\[0\] \* EMU\}" cy="\$\{slideSize\(\)\[1\] \* EMU\}"/.test(page)],
      [[900, 1600], true, true]);
  }
  // the tile behind the Bliss text is as wide as the text, not the whole bottom (2026-11-26)
  const tb = run('const slideSize = () => [1600, 900];\n' + cut('bildspel.html', 'function textBand', '/* the slide\'s ink'), 'bildspel.html (textBand)', []);
  const txt = { x: 40, y: 560, w: 1520, h: 310 };
  const short = tb.textBand({ txt, vb: { x: -2000, y: -500, w: 7600, h: 1550 }, blk: { W: 3600, H: 550 } });   // k = 0.2
  const wide = tb.textBand({ txt, vb: { x: 0, y: -100, w: 7600, h: 1550 }, blk: { W: 7600, H: 1350 } });
  check('Bildspel: the text tile fits the text, inside the slide', [short.x, short.w, short.y, short.h, wide.x, wide.w, wide.y + wide.h <= 900 - 6],
    [412, 776, 642, 146, 30, 1540, true]);

  // Editera: ink and background from a settings file (.wbx) or the saved settings
  const ed = run(cut('js/editor/app.js', 'const HEX_COLOR', 'function resolvedBg'), 'app.js (okInk, okBg)', ['HEX_COLOR', 'okInk', 'okBg']);
  check('Editera: settings colours', [ed.okInk('#aa0000'), ed.okInk('#000' + X), ed.okBg('class'), ed.okBg('#ffeecc'), ed.okBg('red' + X)],
    ['#aa0000', null, 'class', '#ffeecc', 'transparent']);
  const app = read('js/editor/app.js');
  check('Editera: list rows escape the symbol name', /<span class="g">\$\{escXml\(displayGloss\(s\)\)\}/.test(app), true);

  // Almanacka: bookings in an opened almanac, and what a link counts as
  const al = run(cut('almanacka.html', 'function cleanLink', 'const MEET_SYM') + cut('almanacka.html', 'function cleanBookings', "$('btnOpenFile')"),
    'almanacka.html (cleanLink, meetKind, cleanBookings)', []);
  const list = al.cleanBookings([
    { id: 'a', date: '2026-11-09', time: '10:00', end: '11:00', link: 'javascript:alert(1)' },
    { id: 'b', date: '2026-11-09', time: '12:00' + X, link: 'https://meet.jit.si/Bliss-abc' },
    { id: 'c"><img', date: '2026-11-09', link: 'msteams:/l/meetup-join/x' },
    { id: 'd', date: 'not a date' },
    null,
  ]);
  check('Almanacka: opened bookings', list.map(b => [b.id, b.time, b.end, b.link]),
    [['a', '10:00', '11:00', ''], ['b', '', '', 'https://meet.jit.si/Bliss-abc'], ['cimg', '', '', 'msteams:/l/meetup-join/x']]);
  check('Almanacka: meeting kind by host', ['https://meet.jit.si/x', 'https://8x8.vc/a/b', 'https://teams.microsoft.com/l/x', 'msteams:/l/x',
    'https://evil.example/jitsi', 'https://jit.si.evil.example/x', 'not a link'].map(al.meetKind),
    ['Jitsi', 'Jitsi', 'Teams', 'Teams', '', '', '']);

  // the editor's escXml goes into attributes (aria-label) too: quotes must not end the attribute
  const esc = run(cut('js/editor/app.js', 'const escXml', '/* Composite the caption'), 'app.js (escXml)', ['escXml']);
  check('Editera: escXml escapes quotes', esc.escXml('x" onfocus="alert(1)'), 'x&quot; onfocus=&quot;alert(1)');
}

// 5. Accessibility (2026-11-12)
{
  const win = read('js/shared/window.js');
  const ty = vm.createContext({});
  vm.runInContext(win.slice(win.indexOf('const typing'), win.indexOf('  document.addEventListener', win.indexOf('const typing'))).replace(/^\s*const typing/, 'var typing'), ty);
  const el = (tagName, type, isContentEditable = false) => ({ tagName, type, isContentEditable });
  check('Fönster: Alt keys leave text fields alone (⌥2 = @ on a Swedish Mac)',
    [el('TEXTAREA'), el('INPUT', 'text'), el('INPUT', 'search'), el('INPUT', 'url'), el('DIV', '', true), el('SELECT'),
     el('INPUT', 'checkbox'), el('BUTTON', 'button'), el('BODY'), null].map(ty.typing),
    [true, true, true, true, true, true, false, false, false, false]);
  check('Fönster: the key handler asks typing() first', /if \(typing\(e\.target\)\) return;/.test(win), true);

  // contrast of the shared palette (WCAG 2.2 AA: 4.5:1 for text)
  const css = read('css/wb-base.css');
  const block = (re) => css.match(re)[1];
  const v = (b, n) => b.match(new RegExp('--' + n + ':(#[0-9A-Fa-f]{6})'))[1];
  const lum = (h) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const light = block(/:root\{([^}]*)\}/), dark = block(/:root\[data-theme="dark"\]\{([^}]*)\}/);
  check('Palett: grey text on the background, light and dark (≥ 4.5)',
    [ratio(v(light, 'dim'), v(light, 'bg')) >= 4.5, ratio(v(light, 'dim'), v(light, 'panel-2')) >= 4.5, ratio(v(dark, 'dim'), v(dark, 'bg')) >= 4.5], [true, true, true]);
  check('Palett: text on an accent button, light and dark (≥ 4.5)',
    [ratio(v(light, 'on-accent'), v(light, 'accent')) >= 4.5, ratio(v(dark, 'on-accent'), v(dark, 'accent')) >= 4.5], [true, true]);
  const whiteOnAccent = ['start.html', 'bildspel.html', 'almanacka.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'css/wb-blisstext.css', 'js/shared/window.js']
    .filter(f => /var\(--accent\)[^}]*?color:#fff/i.test(read(f)));
  check('Palett: no white text on the accent colour', whiteOnAccent, []);
  check('Palett: a visible focus ring for every part', /:focus-visible\{outline:3px solid var\(--accent\)/.test(css), true);
  // the shared look (2026-11-26): control edges at 3:1 on every background, light and dark
  check('Palett: the edge of a button or field shows (≥ 3 on panel, panel-2 and bg, light and dark)',
    ['panel', 'panel-2', 'bg'].every(b => ratio(v(light, 'line'), v(light, b)) >= 3 && ratio(v(dark, 'line'), v(dark, b)) >= 3), true);
  const pages = ['start.html', 'index.html', 'bildspel.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'almanacka.html', 'installningar.html'];
  check('Formspråk: every part uses the shared look', pages.filter(f => !read(f).includes('<link rel="stylesheet" href="css/wb-base.css">')), []);
  check('Formspråk: no part keeps its own copy of the base button rule', pages.filter(f => /^button\{font:inherit/m.test(read(f))), []);
  check('Formspråk: a part\'s name and what it is for sit together in the top bar',
    ['index.html', 'memory.html', 'svara.html', 'gissa.html', 'former.html', 'gravyr.html', 'installningar.html'].filter(f => !/<div class="wbTitle"><h1/.test(read(f))), []);
  check('Formspråk: the window buttons come after the name, Läs vid muspekare before ⚙ and Help',
    [/\(title\.closest\('\.wbTitle'\) \|\| title\)\.after\(bar\)/.test(read('js/shared/window.js')),
     /\/\^\(btnSettings\|btnHelp\|btnKeys\)\$\/\.test\(el\.id\)/.test(read('js/shared/hovertal.js'))], [true, true]);

  // Skriv: what a screen reader says for a word chip
  const app = read('js/editor/app.js');
  const chip = vm.createContext({});
  vm.runInContext(`var tr = (en, sv) => sv; var wIndKeys = (ind) => (ind || '').split('+').filter(Boolean);
    var W_IND_CHOICES = [['', () => 'ingen'], ['past_action', () => 'dåtid'], ['plural', () => 'plural']];
    var lang = 'sv', BLISS_GLOSSES = { sv: { 1: 'vilja,önska' } };
    var wSymById = (id) => ({ 1: { n: 'want,wish' }, 2: { n: 'ice_cream' } })[id];` +
    app.slice(app.indexOf('function wChipName'), app.indexOf("$('wChooser').addEventListener")), chip);
  check('Skriv: chip names say the symbol and the form', [
    chip.wChipName({ token: 'ville', ids: [1], pick: 0, ind: 'past_action' }),
    chip.wChipName({ token: 'glassar', label: 'glass', ids: [2], pick: 0, ind: 'plural' }),
    chip.wChipName({ token: 'Lisa', ids: [], pick: 0 }),
    chip.wChipName({ token: 'vill', ids: [1], pick: 0, asText: true }),
  ], ['ville – vilja, dåtid', 'glass – ice cream, plural', 'Lisa – som text', 'vill – som text']);
  check('Skriv: focus is put back after a redraw', /const spot = wFocusSpot\(\);[\s\S]*?wFocusBack\(spot\);/.test(app), true);
  check('Skriv: preview lines are images with the sentence as text', /role="img" aria-label="\$\{said\(x\.l\)\}"/.test(app), true);

  // Formfamiljer: a form is named by its key and count, and says whether it is chosen
  const fm = read('former.html');
  check('Formfamiljer: forms have a name and a pressed state',
    [/chip\.setAttribute\('aria-label', key \+/.test(fm), /chip\.setAttribute\('aria-pressed', String\(on\)\)/.test(fm)], [true, true]);
}

/* ---------- 5b. The new design, step 2c: Hänga gubbe and Formfamiljer (2026-11-26) ---------- */
{
  const gi = read('gissa.html'), fm = read('former.html');
  const markup = (h) => h.slice(h.indexOf('<body>'), h.indexOf('<script'));
  const ids = (h) => [...markup(h).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const order = (h, list) => { const m = ids(h); return list.map(id => m.indexOf(id)); };
  const rising = (a) => a.every((x, i) => x >= 0 && (i === 0 || x > a[i - 1]));
  // every element the scripts, shortcuts and symbols use is still there
  const giKeep = ['nWon', 'nStreak', 'picker', 'pickSearch', 'pickRows', 'pickCount', 'left', 'word', 'btnHide', 'msg', 'wrongRow', 'wrongList',
    'mid', 'board', 'tray', 'palette', 'famRow', 'varRow', 'right', 'quip', 'gallows', 'controls', 'theme', 'diff', 'famModeRow', 'famMode',
    'btnHint', 'btnList', 'btnPick', 'btnSound', 'btnNext', 'btnReveal'];
  const fmKeep = ['palTools', 'btnClear', 'palette', 'mid', 'statsRow', 'stats', 'speakAll', 'words', 'side', 'detail', 'dSym', 'dName', 'dSpeak',
    'dEn', 'dForms', 'copyText', 'dCopy', 'dCopyTxt', 'dCopyMsg', 'dSkriv', 'dSkrivMsg', 'dGravyr', 'famMode', 'speakPickRow', 'speakPick',
    'speakHoverRow', 'speakHover'];
  check('Design 2c: every id is kept', [giKeep.filter(id => !ids(gi).includes(id)), fmKeep.filter(id => !ids(fm).includes(id))], [[], []]);
  check('Design 2c: no id is used twice', [ids(gi).filter((x, i, a) => a.indexOf(x) !== i), ids(fm).filter((x, i, a) => a.indexOf(x) !== i)], [[], []]);
  // Hänga gubbe: the game first (New word is the one main action), then Words and Settings that fold
  check('Hänga gubbe: the game first, then the Words and Settings tabs',
    rising(order(gi, ['gallows', 'btnNext', 'btnHint', 'btnSound', 'btnReveal', 'sideTabs', 'secWords', 'btnList', 'btnPick', 'secSettings', 'theme', 'diff', 'famMode', 'keyHint'])), true);
  check('Hänga gubbe: New word is the one primary button', [(markup(gi).match(/class="[^"]*\bprimary\b/g) || []).length, /<button id="btnNext" class="primary">/.test(gi)], [1, true]);
  check('Hänga gubbe: Words and Settings are two tabs, the chosen one remembered',
    [/<div id="sideTabs" class="wbTabs" role="tablist"/.test(gi), /<div id="secWords" class="sec" role="tabpanel" aria-labelledby="tabWords">/.test(gi),
     /<div id="secSettings" class="sec" role="tabpanel" aria-labelledby="tabSettings" hidden>/.test(gi),
     /wbTabs\(\$\('sideTabs'\), \{ key: 'gissa-tab' \}\)/.test(gi), /src="js\/shared\/flikar\.js"/.test(gi),
     /'#tabWords': '\d+'/.test(gi), /'#tabSettings': '\d+'/.test(gi), /<details/.test(gi)], [true, true, true, true, true, true, true, false]);
  check('Hänga gubbe: the score is two counters in the top bar, in both languages',
    [/<span class="score" id="score"><span class="stat"><b id="nWon">0<\/b>/.test(gi), /\$\('score'\)\.innerHTML = '<span class="stat"><b id="nWon">0<\/b> <span>solved<\/span>/.test(gi)], [true, true]);
  check('Hänga gubbe: Tab wraps from the last control that shows, not from inside a folded part',
    [/function lastControl\(\)/.test(gi), /el\.checkVisibility\(\)/.test(gi), /!ev\.shiftKey && document\.activeElement === last/.test(gi)], [true, true, true]);
  check('Hänga gubbe: a narrow window is one column (no panel pinned to a track)',
    /@media \(max-width:760px\)\{[\s\S]*?#picker,#left,#right\{grid-column:auto\}/.test(gi), true);
  check('Hänga gubbe: no empty "Wrong guesses" row', /#wrongRow\[hidden\]\{display:none\}/.test(gi), true);
  check('Hänga gubbe: the board lines have English names', /tr\('sky', 'himmel'\)/.test(gi) && /tr\('earth', 'jord'\)/.test(gi), true);
  // Formfamiljer: on/off settings are switches, the match is one row of choices
  const sw = (h, id) => new RegExp(`<input type="checkbox" id="${id}"[^>]*role="switch"`).test(h);
  check('Formfamiljer: the on/off settings are switches', ['famMode', 'speakPick', 'speakHover', 'copyText'].filter(id => !sw(fm, id)), []);
  check('Hänga gubbe: "Rätt familj räcker" is a switch', sw(gi, 'famMode'), true);
  check('Formfamiljer: the match is three choices with a pressed state and its symbol',
    [/<div id="matchBtns" class="choices" role="group" aria-labelledby="matchHead">/.test(fm),
     ['only', 'all', 'any'].filter(v => !new RegExp(`class="choice" data-v="${v}" aria-pressed=`).test(fm)),
     ['matchOnly', 'matchAll', 'matchAny'].filter(id => !new RegExp(`'#${id}': '\\d+'`).test(fm)),
     /b\.setAttribute\('aria-pressed', String\(b\.dataset\.v === r\.value\)\)/.test(fm),
     /<label><input type="radio" name="mode" value="all" checked>/.test(fm)],
    [true, [], [], true, true]);
  check('Formfamiljer: what the English translation changes is in the page',
    ['#famModeRow .tt', '#speakPickRow .tt', '#speakHoverRow .tt', '#copyTextRow > span', "$('modeHead')", "$('matchHead')"].filter(sel => !fm.includes(sel)).concat(
    ['id="famModeRow"', 'id="copyTextRow"', 'id="modeHead"', 'id="matchHead"', 'class="tt"'].filter(x => !fm.includes(x))), []);
  check('Formfamiljer: a narrow window lets the page scroll (a valid rule)',
    [/\};body\{/.test(fm), /@media \(max-width:900px\)\{\s*body\{height:auto;min-height:100vh\}/.test(fm)], [false, true]);
  check('Formfamiljer: Send to Skriv is the one primary button', [(markup(fm).match(/class="[^"]*\bprimary\b/g) || []).length, /<button id="dSkriv" class="primary">/.test(fm)], [1, true]);
  // the switch steps over what a closed <details> hides (it has boxes, but cannot take focus)
  check('Brytare: nothing inside a closed folding part is a stop', /\(!el\.checkVisibility \|\| el\.checkVisibility\(\)\)/.test(read('js/shared/switch.js')), true);
}

/* ---------- 6. Skriv writes by Bliss-glosor's rules (js/shared/bliss-skriv.js), 2026-11-19 ----------
   Skriv's real parser (wParse in app.js) on Bliss-glosor's approved sentences
   (tests/fixtures/meningar.json): with the articles and "ska" left out it must
   give exactly the key, as Bliss-glosor's own test does. */
{
  const app = read('js/editor/app.js');
  const grab = (a, b) => { const i = app.indexOf(a); if (i < 0) throw new Error('app.js: not found: ' + a); return app.slice(i, app.indexOf(b, i)); };
  const ctx = sandbox('sv');
  const input = { value: '', selectionStart: 0 };
  ctx.__input = input;
  vm.runInContext(`var lang = 'sv', glossLang = '', lists = { A: { syms: [] } };
    var $ = (id) => (id === 'wInput' ? __input : {}); var tr = (e, s) => s; var toast = () => {}; var wRender = () => {};
    function firstGloss(s) { return (s.n || '').split(',')[0]; }\n` +
    globalize([grab('function wWriteLang()', 'function translatedGloss'), grab('function translatedGloss', '/* ================= wbs'),
      grab('const W_INDICATORS', 'function wWordEls')].join('\n'),
      ['W', 'W_INDEX', 'W_INDEX_LANG', 'W_LIST_REV', 'W_PICKS', 'W_INDICATORS', 'W_IND_CHOICES', 'W_GRAMMAR', 'wOpen']), ctx, { filename: 'app.js (Skriv)' });
  const parse = (text) => { input.value = text; input.selectionStart = text.length; ctx.wParse(); return ctx.W; };
  const one = (w) => (w.skip ? 'skip' : w.asText ? 'TEXT' : w.ids[w.pick] + (w.ind ? '+' + w.ind : ''));
  const shown = (W) => W.filter(w => !w.br && !w.punct && !w.skip).map(one);
  // as in the sentence exercise: articles and "ska" left out (one click each)
  const leaveOut = (W) => {
    for (const w of W) if (w.opts && w.opts.some(o => o.skip)) { ctx.wTakeOption(w, w.opts.find(o => o.skip)); w.manual = true; }
    ctx.wRedefault();
    return W;
  };
  const key = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'meningar.json'), 'utf8')).meningar;
  const OTHER = new Set([23, 34, 37]);   // the exercise picked another of the options (fisk (mat), tänka om, gå framåt)
  const bad = [];
  for (const m of key) {
    const W = leaveOut(parse(m.sv));
    const want = m.ord.map(o => o.id + (o.form && o.form.length ? '+' + o.form[0] : ''));
    if (OTHER.has(m.nr)) {
      const words = W.filter(w => !w.br && !w.punct && !w.skip);
      m.ord.forEach((o, i) => { if (!words[i] || !words[i].ids.includes(o.id)) bad.push(`${m.nr}: ${o.id} not among the options`); });
    } else if (JSON.stringify(shown(W)) !== JSON.stringify(want)) bad.push(`${m.nr} ${m.sv}: ${JSON.stringify(shown(W))}`);
  }
  check(`Skriv: the ${key.length} approved Bliss-glosor sentences`, bad, []);

  check('Skriv: a phrase is one symbol, "ska" is BCI\'s skall', shown(parse('Vi tycker om katter.')), ['18212', '15210', '12383+plural']);
  const ska = parse('Barnet ska läsa en bok');
  check('Skriv: "ska" and the article can be left out', ska.filter(w => !w.punct).map(w => !!(w.opts && w.opts.some(o => o.skip))), [false, true, false, true, false]);
  check('Skriv: "ska" left out = the verb in the future', shown(leaveOut(ska)), ['13166', '16465+future_action', '12875']);
  check('Skriv: ... and the word under it says so', ska[2].label, 'ska läsa');
  check('Skriv: "såg" after an article is the saw, otherwise see in the past',
    [shown(parse('jag köpte en såg'))[3], shown(parse('Hunden såg katten'))[1]], ['16727', '16747+past_action']);
  check('Skriv: BCI\'s proper names only with a capital mid-sentence', [shown(parse('Solen är på himlen'))[3], shown(parse('de kom till Himlen'))[3]], ['17006', '24149']);
  check('Skriv: an inflected noun is not the pronoun', shown(parse('Mannen ser månen'))[0], '15416');
  const brand = parse('branden')[0];
  check('Skriv: a synonym (Swesaurus) is marked', [one(brand), brand.via], ['14183', 'eld']);
  check('Skriv: a derived verb gets the action indicator', one(parse('tystnar')[0]), '16981+action');
  const kalle = parse('Kalle')[0];
  check('Skriv: an unknown word stays text, with suggestions', [kalle.asText, kalle.guess], [true, true]);
  // "gå #2": the form code is put on the word before once the sentence is resolved, and survives the re-parse
  const ga = parse('jag gå #2 ');
  check('Skriv: "gå #2" gives the present', [input.value, ga.filter(w => !w.punct).map(one)], ['jag gå  ', ['14916', '18031+present_action']]);
  check('Skriv: ... and keeps it while writing on', parse('jag gå  hem').filter(w => !w.punct).map(one), ['14916', '18031+present_action', '14885']);
  // a word chosen by hand keeps its choice when the sentence changes around it
  const W2 = parse('Barnet ska läsa');
  ctx.wTakeOption(W2[1], W2[1].opts.find(o => o.skip)); W2[1].manual = true; ctx.wRedefault();
  check('Skriv: a left-out word stays left out while writing on', shown(parse('Barnet ska läsa en bok')), ['13166', '16465+future_action', '12321', '12875']);
}

/* ---------- 7. Bildspel, Gravyrkort, Almanacka: the same rules (blisstext.js) ---------- */
{
  const ctx = bt('sv');
  const st = (text, words) => { const s = { text, words: words || [] }; ctx.BT.parse(s); return s; };
  const one = (w) => (w.skip ? 'skip' : w.asText ? 'TEXT' : w.ids[w.pick] + (w.ind ? '+' + w.ind : ''));
  check('blisstext: Bliss-glosor\'s rules too', st('Vi tycker om katter och branden tystnar').words.filter(w => !w.punct).map(one),
    ['18212', '15210', '12383+plural', '12374', '14183', '16981+action']);
  // Skriv hands its words over (left-out words and the options included): the choices are kept
  const s1 = st('Barnet ska läsa en bok');
  for (const w of s1.words) if (w.opts && w.opts.some(o => o.skip)) { ctx.SkrivGlosor.take(w, w.opts.find(o => o.skip)); w.manual = true; }
  ctx.SkrivGlosor.redefault(s1.words, { pickOf: () => undefined });
  const handed = JSON.parse(JSON.stringify(s1.words, (k, v) => (k === 'futureOf' ? undefined : v)));
  check('blisstext: words handed over from Skriv keep their choices', st('Barnet ska läsa en bok', handed).words.map(one),
    ['13166', 'skip', '16465+future_action', 'skip', '12875']);
  check('blisstext: a left-out word draws nothing', ctx.BT.wordEls(st('ska läsa', handed.slice(1, 3)).words[0]).length, 0);
}

/* ---------- 8. Bildspel (2026-11-19: "Nya bildspelet" became the one Bildspel) ---------- */
{
  const page = read('bildspel.html');
  const cut = (start, end) => { const i = page.indexOf(start); if (i < 0) throw new Error('bildspel.html: not found: ' + start); return page.slice(i, page.indexOf(end, i)); };
  // one Bildspel: one card on the start page, one button in Skriv, and the old address sends on
  const start = read('start.html'), stub = read('bildspel-ny.html');
  check('Bildspel: one card, one Skriv button, the old address sends on with its query',
    [(start.match(/class="card" href="bildspel/g) || []).length, /wToShowNy/.test(read('index.html') + read('js/editor/app.js') + read('js/editor/i18n.js')),
     /location\.replace\('bildspel\.html' \+ location\.search \+ location\.hash\)/.test(stub), /Nya bildspelet/.test(page)],
    [1, false, true, false]);
  // moving a slide (buttons, Alt+↑/↓, drag and drop): the moved slide stays the current one
  const ctx = vm.createContext({ console });
  vm.runInContext('var show = { slides: [] }, cur = 0; var go = (i) => { cur = i; }, autosave = () => {};\n' + cut('function moveSlide', 'const move ='), ctx);
  const order = (from, to) => { ctx.show.slides = ['a', 'b', 'c', 'd']; ctx.cur = from; ctx.moveSlide(from, to); return ctx.show.slides.join('') + ctx.cur; };
  check('Bildspel: move a slide', [order(0, 2), order(3, 0), order(1, 1), order(0, 9)], ['bcad2', 'dabc0', 'abcd1', 'abcd0']);
  // removing a slide can be undone, also the only one
  const ctx2 = vm.createContext({ console, setTimeout: () => 0, clearTimeout: () => {} });
  vm.runInContext(`var focused = null; var els = {}; var $ = (id) => (els[id] = els[id] || { id, hidden: true, textContent: '', onclick: null,
      addEventListener() {}, matches: () => false, contains: (x) => x === els[id], focus() { focused = id; },
      children: id === 'slides' ? [0, 1, 2, 3].map(i => ({ focus() { focused = 'slide' + i; } })) : [] });
    var document = { addEventListener() {} }; var tr = (en, sv) => sv;
    var show = { slides: [] }, cur = 0; var go = (i) => { cur = i; }, autosave = () => {};
    var newSlide = (from) => ({ text: '', img: null, words: [] });\n` + cut('let snackT = null', '$(\'btnDel\').onclick'), ctx2);
  const S = (t) => ({ text: t, img: null, words: [] });
  ctx2.show.slides = [S('a'), S('b'), S('c')]; ctx2.cur = 1; ctx2.delSlide();
  const gone = ctx2.show.slides.map(x => x.text).join('') + ctx2.cur + (ctx2.els.snack.hidden ? '' : ' undo');
  ctx2.els.snackUndo.onclick();
  check('Bildspel: remove a slide, then undo', [gone, ctx2.show.slides.map(x => x.text).join('') + ctx2.cur], ['ac1 undo', 'abc1']);
  ctx2.show.slides = [S('only')]; ctx2.cur = 0; ctx2.delSlide(); ctx2.els.snackUndo.onclick();
  check('Bildspel: undo the only slide', ctx2.show.slides.map(x => x.text), ['only']);
  ctx2.show.slides = [S('x'), S('')]; ctx2.cur = 1; ctx2.els.snack.hidden = true; ctx2.delSlide();
  check('Bildspel: an empty slide goes without an undo', [ctx2.show.slides.length, ctx2.els.snack.hidden], [1, true]);
  // with a key or a switch, Undo is where the focus goes — and back to the slide after undoing
  ctx2.show.slides = [S('a'), S('b')]; ctx2.cur = 1; ctx2.delSlide(true);
  const atUndo = ctx2.focused;
  ctx2.els.snackUndo.onclick();
  check('Bildspel: removed with a key, focus goes to Undo, then back to the slide', [atUndo, ctx2.focused, ctx2.show.slides.length], ['snackUndo', 'slide1', 2]);
  ctx2.focused = null; ctx2.show.slides = [S('a'), S('b')]; ctx2.cur = 1; ctx2.delSlide(false);
  check('Bildspel: removed with a click, focus stays', ctx2.focused, null);
  // reachable with a switch (Tab + Enter) or the eyes: no roving tab stops, steppers, size buttons, show controls
  check('Bildspel: every slide thumbnail is a Tab stop', /\.tabIndex = i === cur/.test(page), false);
  check('Bildspel: − and + beside each slider', /for \(const \[id, step\] of \[\['optImg', 5\], \['optGap', 1\], \['optPen', 1\]\]\)/.test(page), true);
  check('Bildspel: back, next and end on screen while showing',
    ['showPrev', 'showNext', 'showExit', 'optClickNext'].map(id => page.includes(`id="${id}"`)), [true, true, true, true]);
  check('Bildspel: Undo waits 30 s and never while in use', /setTimeout\(\(\) => \{ if \(\$\('snack'\)\.matches\(':hover, :focus-within'\)\) armSnack\(\); else hideSnack\(\); \}, 30000\)/.test(page), true);
  // every button symbol is a BCI-AV symbol
  const data = sandbox('sv').BLISS_DATA, ids = new Set(data.map(x => x.id));
  const missing = [...page.matchAll(/data-bliss="([\d,]+)"/g)].flatMap(m => m[1].split(',').map(Number)).filter(id => !ids.has(id));
  check('Bildspel: the button symbols are BCI-AV symbols', missing, []);
}

/* ---------- 8a2. Bildspel in the shared look (design step 2b, 2026-11-26) ---------- */
{
  const page = read('bildspel.html');
  const css = page.slice(page.indexOf('<style>'), page.indexOf('</style>'));
  const head = page.slice(page.indexOf('<header>'), page.indexOf('</header>'));
  check('Bildspel design: the name and what it is for sit together, the show\'s name heads the slide list',
    [/<div class="wbTitle"><h1/.test(head), /class="sub" data-en="pictures with Bliss text"/.test(head), head.includes('id="showTitle"'),
     /<div id="docRow">\s*<input id="showTitle"[\s\S]*?<span id="saveState"[\s\S]*?<h2 id="slidesHead"/.test(page)],
    [true, true, false, true]);
  check('Bildspel design: the file buttons are one Arkiv group and never lose their words',
    [/<div class="tools" role="toolbar" aria-label="Arkiv" data-en-aria="File">/.test(head),
     ['btnOpen', 'btnSave', 'btnSaveAs', 'btnPptx'].every(id => new RegExp(`id="${id}" class="tb"><span class="bi" data-bliss="(std:\\w+|[\\d,]+)"></span><span class="lbl"`).test(head)),
     /header \.tools \.lbl\{position:absolute/.test(css), /clip:rect\(0 0 0 0\)/.test(css),
     /@media \(max-width:1360px\)\{\s*header \.tools > \.tb\{flex-direction:column/.test(css)],
    [true, true, false, false, true]);
  check('Bildspel design: Visa is the one primary, the window buttons are the shared ones',
    [(page.match(/class="[^"]*\bprimary\b[^"]*"/g) || []).length, /id="btnPlay" class="tb primary big"/.test(page), /header #wbWin button\{/.test(css),
     /^\.primary\{/m.test(css)],
    [2, true, false, false]);                            // Visa and the dialog's OK
  check('Bildspel design: main buttons are 44 px targets',
    [/body > header > \.tb\{min-height:var\(--target\)\}/.test(css), /#slideBtns \.tb\{min-height:var\(--target\)/.test(css),
     /\.stepper \.tb\{min-width:var\(--target\);min-height:var\(--target\)/.test(css), /#imgRow \.tb,#dirRow \.tb,#controls \.secBody > \.tb\{min-height:var\(--target\)\}/.test(css)],
    [true, true, true, true]);
  check('Bildspel design: where the text goes, its size, the format and the symbol size are Memory\'s picture choices',
    [/<div id="posBtns" class="choices"/.test(page), /<div id="formatBtns" class="choices"/.test(page), /sizeButtons\(\$\('optSize'\), 'sizeBtns',/.test(page) && /box\.id = id; box\.className = 'choices sizes'/.test(page),
     (page.match(/b\.className = 'choice';/g) || []).length, /\.choice\[aria-pressed="true"\]\{background:var\(--accent\)/.test(css)],
    [true, true, true, 5, true]);
  check('Bildspel design: the colours in an even grid, the chosen one marked for the eye and for a screen reader',
    [/\.bgRow\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/.test(css), /#bgSwatches,#tbgSwatches\{display:contents\}/.test(css),
     /button\.on::after\{content:"✓"/.test(css), /b\.setAttribute\('aria-pressed', String\(on\)\)/.test(page)],
    [true, true, true, true]);
  // the ids the keys, the switch and the tests rely on are all still there
  const ids = ['btnOpen', 'btnSave', 'btnSaveAs', 'btnPptx', 'btnPlay', 'btnKeys', 'showTitle', 'saveState', 'slides', 'slideBtns', 'btnAdd', 'btnUp', 'btnDown',
    'btnDup', 'btnDel', 'stageCta', 'ctaImg', 'ctaTxt', 'btnSpeak', 'controls', 'secLook', 'secShow', 'bgSwatches', 'tbgSwatches', 'optBg', 'optTextBg',
    'posBtns', 'formatBtns', 'optSize', 'optImg', 'optGap', 'optPen', 'show', 'showCtl', 'showPrev', 'showNext', 'showExit', 'showSpeak'];
  check('Bildspel design: every id kept', ids.filter(id => !page.includes(`id="${id}"`)), []);
  // the panel in three tabs (2026-12-10) instead of one long scroll
  check('Bildspel design: the panel is five tabs (Innehåll · Färger · Layout · Visning · Bildspel), one shown at a time and remembered',
    [/<div id="panelTabs" role="tablist"/.test(page), (page.match(/class="ptab" role="tab"/g) || []).length,
     /<div id="secContent" class="tabPanel" role="tabpanel" aria-labelledby="tabContent">/.test(page),
     /<div id="secLook" class="tabPanel" role="tabpanel" aria-labelledby="tabLook" hidden>/.test(page)
       && /<div id="secLayout" class="tabPanel" role="tabpanel" aria-labelledby="tabLayout" hidden>/.test(page)
       && (page.match(/class="tb lookAll"/g) || []).length === 2,
     /<div id="secShow" class="tabPanel" role="tabpanel" aria-labelledby="tabShow" hidden>/.test(page)
       && /<div id="secView" class="tabPanel" role="tabpanel" aria-labelledby="tabView" hidden>/.test(page),
     /<details/.test(page), /JSON\.stringify\(\{ tab: cur,/.test(page), /ArrowLeft: i - 1, ArrowRight: i \+ 1/.test(page)],
    [true, 5, true, true, true, false, true, true]);
  // 2026-12-11: the word's choices under the slide; symbol, text or both; the text's own size
  const view = page.slice(page.indexOf('<div id="secView"'), page.indexOf('<div id="secShow"'));
  check('Bildspel: a word opens its choices under the slide, Esc or Klar closes them',
    [page.indexOf('id="chooser"') > page.indexOf('id="stageWrap"') && page.indexOf('id="chooser"') < page.indexOf('id="stageBar"'),
     /function openWord\(i\)/.test(page), /ev\.key === 'Escape'\) \{ ev\.preventDefault\(\); ev\.stopPropagation\(\); closeWord\(\)/.test(page), /done\.onclick = closeWord;/.test(page)],
    [true, true, true, true]);
  check('Bildspel: the Visning tab — symbol, text or both, the symbol size, the text size and the line thickness',
    [['viewBtns', 'optSymbols', 'optLabels', 'optSize', 'optTextSize', 'optPen'].every(id => view.includes(`id="${id}"`)), /Linjetjocklek/.test(view),
     /const viewOf = \(\) => !show\.symbols \? 'text' : show\.labels \? 'both' : 'symbol';/.test(page),
     /const labelFS = \(\) => FS \* textK\(\) \* 120 \/ show\.size;/.test(page), /Symbolavstånd/.test(page)],
    [true, true, true, true, true]);
}

/* ---------- 8b. the word under a symbol is broken to fit its room (blisstext.js, 2026-11-19) ---------- */
{
  const { BT } = bt('sv');
  const ch = 300 * 0.56;                                // one letter, outside a page
  check('label: fits, stays whole', BT.labelLines('Blisshuset', 20 * ch, 300), ['Blisshuset']);
  check('label: broken before a syllable, with a hyphen', BT.labelLines('Blisshuset', 8 * ch, 300), ['Blisshu-', 'set']);
  check('label: at the space first', BT.labelLines('tycker om', 6 * ch, 300), ['tycker', 'om']);
  check('label: never less than three letters a line', BT.labelLines('Blisshuset', 2 * ch, 300), ['Blisshuset']);
  // in the slide: tight spacing, long words -> the words do not overlap
  const page = read('bildspel.html');
  const cut = (start, end) => { const i = page.indexOf(start); return page.slice(i, page.indexOf(end, i)); };
  const ctx = vm.createContext({ BT, escXml: (t) => String(t), show: { gap: 8 } });
  vm.runInContext('var SW = 1600, SH = 900, FS = 300, LINE_GAP = 140;\nvar labelFS = () => FS;\nvar boxOf = (w) => ({ body: "", vx: 0, vy: 0, vw: 1000, vh: 1600 });\n' + cut('function gapOf', '/* show.symbols off'), ctx);
  const texts = (gap) => [...ctx.lineOf([{ token: 'Blisshuset' }, { token: 'sjukgymnasten' }], true, gap).body.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)/g)]
    .map(m => [+m[1], +m[2], m[3]]);
  const tight = texts(1), wide = texts(24);
  check('label: wide spacing, one line each', wide.length, 2);
  const right = (t) => t[0] + t[2].length * ch / 2, left = (t) => t[0] - t[2].length * ch / 2;
  const firstWord = tight.filter(t => t[0] === tight[0][0]), second = tight.filter(t => t[0] !== tight[0][0]);
  check('label: tight spacing, broken and not overlapping', [firstWord.length > 1, Math.max(...firstWord.map(right)) <= Math.min(...second.map(left))], [true, true]);
}

/* ---------- 8c. keys on the slideshows' buttons, in their tooltips (shortcuts.js, 2026-11-19) ---------- */
{
  const keysRun = (platform) => {
    const els = {}, clicked = [];
    const el = (id, title, extra) => (els[id] = Object.assign({ id, title, textContent: title, tagName: 'BUTTON', disabled: false,
      attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; },
      getClientRects: () => [1], click() { clicked.push(id); } }, extra));
    el('btnAdd', '+ Ny sida'); el('btnUp', 'Flytta upp'); el('btnSaveAs', 'Spara som…'); el('btnSpeak', 'Läs upp (Alt+P)');
    el('btnDel', 'Ta bort', { disabled: true });
    let onKey = null, paused = false;
    const ctx = vm.createContext({ console, wbLang: () => 'sv', navigator: { platform }, MutationObserver: class { observe() {} },
      document: { getElementById: (id) => els[id] || null, addEventListener: (t, f) => { onKey = f; }, querySelector: () => null } });
    vm.runInContext(read('js/shared/shortcuts.js'), ctx);
    const K = ctx.wbButtonKeys([
      { id: 'btnAdd', key: 'Alt+N', name: () => 'ny sida' }, { id: 'btnUp', key: 'Alt+ArrowUp', name: () => 'upp' },
      { id: 'btnSaveAs', key: 'Ctrl+Shift+S', name: () => 'spara som' }, { id: 'btnSpeak', key: 'Alt+P', shown: true, name: () => 'läs' },
      { id: 'btnDel', key: 'Alt+R', name: () => 'ta bort' }, { id: 'nothing', key: 'Alt+X', name: () => '' },
    ], { paused: () => paused });
    const press = (o, target = { tagName: 'BODY' }) => {
      let prevented = false;
      onKey(Object.assign({ key: '', code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, target,
        preventDefault() { prevented = true; } }, o));
      return prevented;
    };
    return { els, clicked, K, press, pause: (v) => { paused = v; } };
  };
  const win = keysRun('Win32');
  check('keys: the tooltip ends with the key, the page\'s own key is not repeated',
    ['btnAdd', 'btnUp', 'btnSaveAs', 'btnSpeak'].map(id => win.els[id].title),
    ['Ny sida (Alt+N)', 'Flytta upp (Alt+↑)', 'Spara som… (Ctrl+Skift+S)', 'Läs upp (Alt+P)']);
  check('keys: screen readers get the key', [win.els.btnAdd.attrs['aria-keyshortcuts'], win.els.btnSaveAs.attrs['aria-keyshortcuts']], ['Alt+N', 'Control+Shift+S']);
  win.press({ key: '~', code: 'KeyN', altKey: true }, { tagName: 'TEXTAREA' });          // while writing, as Alt+P
  win.press({ key: 'ArrowUp', code: 'ArrowUp', altKey: true }, { tagName: 'TEXTAREA' }); // the caret's, in a text field
  win.press({ key: 'S', code: 'KeyS', ctrlKey: true, shiftKey: true });
  win.press({ key: 'r', code: 'KeyR', altKey: true });                                   // a disabled button: nothing
  win.press({ key: 'n', code: 'KeyN', altKey: true, ctrlKey: true });                     // AltGr: not Alt+N
  win.pause(true); win.press({ key: 'n', code: 'KeyN', altKey: true }); win.pause(false); // while showing: nothing
  check('keys: each key presses its button, only when it should', win.clicked, ['btnAdd', 'btnSaveAs']);
  check('keys: the list rows', win.K.rows().map(r => r[0]), ['Alt+N', 'Alt+↑', 'Ctrl+Skift+S', 'Alt+P', 'Alt+R']);
  const mac = keysRun('MacIntel');
  check('keys: on a Mac ⌥ and ⌘', [mac.els.btnAdd.title, mac.els.btnSaveAs.title, mac.K.label('Ctrl+V')], ['Ny sida (⌥N)', 'Spara som… (⌘⇧S)', '⌘V']);
  mac.press({ key: 'S', code: 'KeyS', metaKey: true, shiftKey: true });
  mac.press({ key: 'S', code: 'KeyS', ctrlKey: true, shiftKey: true });                   // Ctrl on a Mac is not ⌘
  check('keys: ⌘ on a Mac', mac.clicked, ['btnSaveAs']);
  // Bildspel has its keys and a help button
  const a = read('bildspel.html');
  check('keys: Bildspel has its keys and a help button', [/const KEYS = wbButtonKeys\(/.test(a), /id="btnKeys"/.test(a)], [true, true]);
  // Skriv (2026-11-19): its own keys, only while writing; help in the header and, embedded, in the tools row
  const app = read('js/editor/app.js'), idx = read('index.html');
  check('keys: Skriv has keys on its buttons, only while writing, and help shows its list',
    [/wbButtonKeys\(\[[\s\S]*?\{ id: 'wToShow' \}[\s\S]*?\], \{ tool: 'skriv', paused: \(\) => !inWriting\(\) \}\)/.test(app),
     /function openHelp\(\) \{[\s\S]*?classList\.contains\('writing'\) && SC\) SC\.openList\(\)/.test(app),
     /id="wHelp"/.test(idx), /body\.embed #wHelp\{display:inline-block\}/.test(idx)],
    [true, true, true, true]);
  const cut = (src, a0, b0) => src.slice(src.indexOf(a0), src.indexOf(b0, src.indexOf(a0)));
  const styrSrc = read('js/shared/styrning.js');
  const MAP = vm.runInContext(styrSrc.slice(styrSrc.indexOf('const WB_KEYMAP'), styrSrc.indexOf('const wbStyr')) + 'WB_KEYMAP', vm.createContext({}));
  const skrivKeys = MAP.find(g => g.tool === 'skriv').keys.map(k => k.key);
  check('keys: no key twice in Skriv, none taken by the window keys (Alt+1/2/3/V/H)',
    [new Set(skrivKeys).size === skrivKeys.length, skrivKeys.some(k => /^Alt\+[123VH]$/.test(k))], [true, false]);
  // a tooltip that already names its key keeps its own words
  const own = keysRun('Win32');
  check('keys: a tooltip that names its key is not given it twice', own.els.btnSpeak.title, 'Läs upp (Alt+P)');
}

/* ---------- 8d. switches and joysticks (js/shared/switch.js, 2026-11-19) ---------- */
{
  const load = (stored) => {
    const handlers = {}, store = { 'wb-brytare': stored === undefined ? null : JSON.stringify(stored) };
    const ctx = vm.createContext({ console, setTimeout, clearTimeout, wbLang: () => 'sv', navigator: {},
      localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
      addEventListener: (t, f) => { (handlers[t] = handlers[t] || []).push(f); } });
    vm.runInContext(globalize(read('js/shared/switch.js'), ['wbSwitch']), ctx);
    return { S: ctx.wbSwitch, handlers, store };
  };
  const { S } = load({ step: { code: 'F8', key: 'F8' }, confirm: { pad: 'button', i: 5 }, back: { pad: 'axis', i: 1, dir: -1 }, stick: false });
  check('switch: what was learned, in words', [S.nameOf(S.config.step), S.nameOf(S.config.confirm), S.nameOf(S.config.back), S.nameOf(null), S.nameOf({ key: ' ' })],
    ['F8', 'joystickknapp 6', 'joystick upp', 'inte inlärd', 'Mellanslag']);
  check('switch: the stick setting is kept', S.config.stick, false);
  const X = '<img src=x onerror=alert(1)>';
  check('switch: a bad stored setting is dropped, never markup', JSON.stringify(load({ step: { key: X + X + X }, confirm: { pad: 'button', i: -1 }, back: { pad: 'axis', i: 0, dir: 2 }, junk: 1 }).S.config),
    JSON.stringify({ stick: true, groups: true }));
  check('switch: nothing stored, nothing learned', JSON.stringify(load().S.config), JSON.stringify({ stick: true, groups: true }));
  // the parts first (2026-12-18): on unless turned off, and kept when the switches are forgotten
  check('switch: stepping in parts first is kept off when turned off, also after forgetting the switches',
    (() => { const { S: G } = load({ groups: false }); const a = G.config.groups; G.forget(); return [a, G.config.groups]; })(), [false, false]);
  check('switch: the parts are the top bar, the work area and the panel; the settings page can turn it off', (() => {
    const sw = read('js/shared/switch.js'), set = read('installningar.html');
    return [/const GROUP_SEL = 'body > header, main > \*, body > aside, \[data-wb-group\]'/.test(sw), /T\('⤴ Back out to the parts', '⤴ Tillbaka ut till delarna'\)/.test(sw),
      /SW\.setGroups\(\$\('optGroups'\)\.checked\)/.test(set), /row\.setAttribute\('data-wb-group', ''\)/.test(read('former.html')),
      /<div id="palette" data-wb-group/.test(read('gissa.html')), /<div id="cards" aria-label="Verktygen">/.test(read('start.html'))];
  })(), [true, true, true, true, true, true]);
  check('switch: keys are heard before the page, keyups too', Object.keys(load().handlers).sort(), ['gamepadconnected', 'gamepaddisconnected', 'keydown', 'keyup', 'storage']);
  // in every part, and in the app offline
  const parts = ['index.html', 'bildspel.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'almanacka.html', 'start.html'];
  check('switch: in every part, and kept offline', [parts.filter(p => !read(p).includes('<script src="js/shared/switch.js"></script>')), /'js\/shared\/switch\.js'/.test(read('sw.js'))], [[], true]);
}

/* ---------- 8f. styrning (js/shared/styrning.js, 2026-11-20): one way to steer, for every part ---------- */
{
  const src = read('js/shared/styrning.js');
  const load = (stored, platform = 'Win32') => {
    const handlers = {}, store = { 'wb-styrning': stored === undefined ? null : JSON.stringify(stored) };
    const ctx = vm.createContext({ console, setTimeout, clearTimeout, wbLang: () => 'sv', navigator: { platform },
      localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
      addEventListener: (t, f) => { (handlers[t] = handlers[t] || []).push(f); } });
    vm.runInContext(globalize(src, ['wbStyr', 'WB_KEYMAP']), ctx);
    return { S: ctx.wbStyr, MAP: ctx.WB_KEYMAP, handlers, store };
  };
  const { S, MAP, handlers, store } = load();
  const ev = (o) => Object.assign({ key: '', code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }, o);
  check('styrning: a key press in words',
    [S.keyOf(ev({ key: 'n', code: 'KeyN', altKey: true })), S.keyOf(ev({ key: 'S', code: 'KeyS', ctrlKey: true, shiftKey: true })),
     S.keyOf(ev({ key: 'F5', code: 'F5' })), S.keyOf(ev({ key: '?', code: 'Minus', shiftKey: true })), S.keyOf(ev({ key: ' ', code: 'Space' })),
     S.keyOf(ev({ key: 'Alt', code: 'AltLeft', altKey: true })), S.keyOf(ev({ key: 'ArrowUp', code: 'ArrowUp', altKey: true }))],
    ['Alt+N', 'Ctrl+Shift+S', 'F5', '?', 'Space', null, 'Alt+ArrowUp']);
  check('styrning: ⌘ is Ctrl on a Mac', load(undefined, 'MacIntel').S.keyOf(ev({ key: 's', code: 'KeyS', metaKey: true })), 'Ctrl+S');
  check('styrning: a key matches only itself',
    [S.matches('Alt+N', ev({ key: '~', code: 'KeyN', altKey: true })), S.matches('Alt+N', ev({ key: 'n', code: 'KeyN', altKey: true, shiftKey: true })),
     S.matches('F2', ev({ key: 'F2', code: 'F2' })), S.matches('F2', ev({ key: 'F2', code: 'F2', shiftKey: true })), S.matches('$ S', ev({ key: 'S', code: 'KeyS' }))],
    [true, false, true, false, false]);
  const X = '<img src=x onerror=alert(1)>';
  const c = S.clean({ mode: 'evil', scan: { ms: 1, rounds: 99 }, dwell: { ms: 'x', ring: false }, strong: 'yes',
    keys: { 'skriv:wMic': { key: 'F9' }, 'skriv:nope': { key: 'F2' }, 'bildspel:btnAdd': { key: X }, 'memory:btnNew': { pad: 'button', i: 3 }, 'gissa:btnHint': { pad: 'axis', i: 0, dir: 5 } } });
  check('styrning: what is stored is checked, never markup',
    [c.mode, c.scan.ms, c.scan.rounds, c.dwell.ms, c.dwell.ring, c.strong, JSON.stringify(c.keys)],
    ['standard', 500, 9, 1000, false, false, JSON.stringify({ 'skriv:wMic': { key: 'F9' }, 'memory:btnNew': { pad: 'button', i: 3 } })]);
  S.save({ keys: { 'bildspel:btnAdd': { key: 'F2' }, 'alla:speak': { key: 'F9' }, 'memory:btnNew': { pad: 'button', i: 3 } } });
  check('styrning: an own key replaces the standard, an always-key gets one more, a joystick button leaves the key',
    [S.keyFor('bildspel', 'btnAdd'), S.extraKey('bildspel', 'btnAdd'), S.keyFor('alla', 'speak'), S.extraKey('alla', 'speak'), S.keyFor('memory', 'btnNew')],
    ['F2', null, 'Alt+P', 'F9', 'Alt+N']);
  check('styrning: a key already in use, in the part or in every part',
    [S.conflicts('bildspel', 'btnDup', { key: 'F2' }).map(x => x.id), S.conflicts('bildspel', 'btnDup', { key: 'Alt+N' }).map(x => x.id),
     S.conflicts('bildspel', 'btnDup', { key: 'F9' }).map(x => x.id), S.conflicts('memory', 'btnNew', { key: 'Alt+R' }).map(x => x.id),
     S.conflicts('skriv', 'wMic', { pad: 'button', i: 3 }).map(x => x.id), S.conflicts('memory', 'btnNew', { key: 'Alt+N' }).map(x => x.id)],
    [['btnAdd'], [], ['speak'], [], [], []]);
  check('styrning: keys that must stay what they are',
    ['Tab', 'Enter', 'Space', 'Escape', 'ArrowUp', 'Alt+1', 'Alt+V', 'Ctrl+C', 'Ctrl+Z', '$', 'Alt+ArrowUp', 'F2', 'Alt+N', 'Ctrl+Shift+S'].map(k => S.reserved(k)),
    [true, true, true, true, true, true, true, true, true, true, false, false, false, false]);
  let ran = 0; S.onPad('memory', 'btnNew', () => { ran++; });
  check('styrning: a joystick button does its shortcut', [S.padAction({ pad: 'button', i: 3 }), S.padAction({ pad: 'button', i: 4 }), ran], [true, false, 1]);
  let heard = 0; S.onChange(() => { heard++; });
  store['wb-styrning'] = JSON.stringify({ mode: 'oga' });
  handlers.storage.forEach(f => f({ key: 'wb-styrning' }));
  check('styrning: a change in another tab holds here at once', [S.settings.mode, heard, S.keyFor('bildspel', 'btnAdd')], ['oga', 1, 'Alt+N']);
  // the list itself: every button is on its page, no key twice in a part, none that must stay what it is
  const pageOf = { skriv: 'index.html', bildspel: 'bildspel.html', memory: 'memory.html', svara: 'svara.html', gissa: 'gissa.html' };
  const missing = [], twice = [], bad = [];
  const alla = MAP.find(g => g.tool === 'alla').keys.map(k => k.key);
  for (const g of MAP) {
    if (pageOf[g.tool]) for (const k of g.keys) if (!read(pageOf[g.tool]).includes(`id="${k.id}"`)) missing.push(g.tool + ':' + k.id);
    const ks = g.keys.map(k => k.key).concat(g.tool === 'alla' ? [] : alla);
    for (const k of new Set(ks)) if (ks.filter(x => x === k).length > 1) twice.push(g.tool + ':' + k);
    for (const k of g.keys) if (!k.fixed && S.reserved(k.key)) bad.push(g.tool + ':' + k.id);
  }
  check('styrning: the shortcut list matches the pages', [missing, twice, bad], [[], [], []]);
  // the pages: the module before the keys, the settings page offline, a way there from everywhere
  const parts = ['index.html', 'bildspel.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'almanacka.html', 'start.html', 'installningar.html'];
  const order = parts.filter(p => { const t = read(p), a = t.indexOf('js/shared/styrning.js'), b = t.indexOf('js/shared/switch.js'); return a < 0 || a > b; });
  check('styrning: in every part before the switches, the settings page offline and linked from the start page',
    [order, /'installningar\.html'/.test(read('sw.js')), /'js\/shared\/styrning\.js'/.test(read('sw.js')), /href="installningar\.html"/.test(read('start.html'))],
    [[], true, true, true]);
}

/* ---------- 8f2. the settings page speaks Bliss too: every symbol on it is a BCI-AV symbol ---------- */
{
  const page = read('installningar.html');
  const ids = new Set([...page.matchAll(/data-bliss="([\d,]+)"/g)].flatMap(m => m[1].split(',')));
  const sym = page.slice(page.indexOf('const SYM = {'), page.indexOf('};', page.indexOf('const SYM = {')));
  for (const m of sym.matchAll(/'([\d,]+)'/g)) for (const id of m[1].split(',')) ids.add(id);
  const ctx = vm.createContext({});
  vm.runInContext(read('js/data/bliss-data.js') + ';this.D = BLISS_DATA;', ctx);
  const known = new Set(ctx.D.map(s => String(s.id)));
  // every shortcut in the list has its symbol too (js/shared/styrning.js, b:)
  const st = read('js/shared/styrning.js'), map = st.slice(st.indexOf('const WB_KEYMAP'), st.indexOf('const wbStyr'));
  const rows = [...map.matchAll(/\{ id: '(\w+)'(, b: '([\d,]+)')?/g)];
  check('installningar: every shortcut has a symbol', rows.filter(m => !m[3]).map(m => m[1]), []);
  for (const m of rows) if (m[3]) for (const id of m[3].split(',')) ids.add(id);
  check('installningar: the symbols are BCI-AV symbols, and the engine is there to draw them',
    [ids.size > 20, [...ids].filter(id => !known.has(id)), /src="js\/engine\/bliss-engine\.js"/.test(page), /src="js\/data\/bliss-data\.js"/.test(page)],
    [true, [], true, true]);
}

/* ---------- 8f3. a Bliss symbol beside every setting (js/shared/ikoner.js, 2026-11-20) ---------- */
{
  const ctx = vm.createContext({});
  vm.runInContext(read('js/data/bliss-data.js') + ';this.D = BLISS_DATA;', ctx);
  const known = new Set(ctx.D.map(s => String(s.id)));
  const bad = [], lost = [], none = [];
  for (const page of ['bildspel.html', 'memory.html', 'svara.html', 'gissa.html', 'gravyr.html', 'almanacka.html', 'former.html', 'index.html']) {
    // Editera and Skriv keep their list in js/editor/ikoner.js
    const html = read(page), t = page === 'index.html' ? html + read('js/editor/ikoner.js') : html, i = t.indexOf('wbIcons.put({');
    if (i < 0 || !html.includes('<script src="js/shared/ikoner.js"></script>')) { none.push(page); continue; }
    const body = t.slice(i, t.indexOf('});', i));
    for (const m of body.matchAll(/'([^']+)': '([\d,]+)'/g)) {
      for (const id of m[2].split(',')) if (!known.has(id)) bad.push(page + ' ' + m[1] + ' ' + id);
      for (const id of m[1].matchAll(/#([\w-]+)/g)) if (!t.includes(`id="${id[1]}"`) && !t.includes(`.id = '${id[1]}'`) && !t.includes(`, '${id[1]}', `)) lost.push(page + ' ' + m[1]);
    }
  }
  check('symbols: in every part, BCI-AV symbols, on settings that are there', [none, bad, lost], [[], [], []]);
  // the symbol holds no text: a button's words (read and written back while reading aloud) stay its words
  check('symbols: no <style> text inside the symbol', /replace\(\/<style>\[\\s\\S\]\*\?<\\\/style>\/g, ''\)/.test(read('js/shared/ikoner.js')), true);
}

/* ---------- 8g. the keys on the buttons follow the settings (shortcuts.js + styrning.js) ---------- */
{
  const els = {}, clicked = [];
  const el = (id, title) => (els[id] = { id, title, textContent: title, tagName: 'BUTTON', disabled: false, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; }, removeAttribute(k) { delete this.attrs[k]; },
    getClientRects: () => [1], click() { clicked.push(id); } });
  el('btnAdd', 'Ny sida'); el('btnPlay', 'Visa'); el('btnSpeak', 'Läs upp');
  const store = { 'wb-styrning': JSON.stringify({ keys: { 'bildspel:btnAdd': { key: 'F2' }, 'bildspel:btnPlay': { pad: 'button', i: 2 } } }) };
  const handlers = {}; let onKey = null;
  const ctx = vm.createContext({ console, setTimeout, clearTimeout, wbLang: () => 'sv', navigator: { platform: 'Win32' }, MutationObserver: class { observe() {} },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    addEventListener: (t, f) => { (handlers[t] = handlers[t] || []).push(f); },
    document: { getElementById: (id) => els[id] || null, addEventListener: (t, f) => { if (t === 'keydown') onKey = f; }, querySelector: () => null } });
  ctx.window = ctx;
  vm.runInContext(globalize(read('js/shared/styrning.js'), ['wbStyr', 'WB_KEYMAP']) + '\n' + read('js/shared/shortcuts.js'), ctx);
  const K = ctx.wbButtonKeys([{ id: 'btnAdd' }, { id: 'btnPlay' }, { id: 'btnSpeak', of: 'alla:speak', name: () => 'läs' }], { tool: 'bildspel' });
  const press = (o) => { let p = false; onKey(Object.assign({ key: '', code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, target: { tagName: 'BODY' }, preventDefault() { p = true; } }, o)); return p; };
  press({ key: 'n', code: 'KeyN', altKey: true });       // the standard key, replaced: nothing
  press({ key: 'F2', code: 'F2' });                       // the own key
  press({ key: 'F5', code: 'F5' });                       // always the page's own (not pressed here)
  ctx.wbStyr.padAction({ pad: 'button', i: 2 });          // the joystick button for Show
  check('keys: the own key replaces the standard, a joystick button presses its button', clicked, ['btnAdd', 'btnPlay']);
  check('keys: the tooltips and the list show the keys that work',
    [els.btnAdd.title, els.btnPlay.title, els.btnAdd.attrs['aria-keyshortcuts'], K.rows().map(r => r[0])],
    ['Ny sida (F2)', 'Visa (F5 / joystickknapp 3)', 'F2', ['F2', 'F5 / joystickknapp 3', 'Alt+P']]);
  store['wb-styrning'] = JSON.stringify({});
  handlers.storage.forEach(f => f({ key: 'wb-styrning' }));
  check('keys: a key reset in another tab is back in the tooltip at once', [els.btnAdd.title, els.btnPlay.title], ['Ny sida (Alt+N)', 'Visa (F5)']);
}

/* ---------- 8d2. Svara (svara.html, 2026-12-16): an answer row for quizzes, surveys and evaluations ---------- */
{
  const page = read('svara.html');
  const a = page.indexOf('/* ---- the answer row'), b = page.indexOf('/* ---- end of the answer row');
  const ctx = vm.createContext({ Math, JSON });
  vm.runInContext(globalize(page.slice(a, b), ['MAXQ', 'TPL', 'YES', 'NO', 'tplOf', 'blankQ', 'fmtOf', 'optsOf', 'fits', 'shown', 'unpin', 'isFree', 'FREE_MAX']), ctx);
  const R = ctx.newRow(5, '1x2');
  check('svara: a new row has the chosen number of questions, none answered',
    [R.count, R.q.length, R.q.every(q => q.a === null && q.k === null), ctx.newRow(0, 'nope').tpl, ctx.newRow(999, 'abcd').count], [5, 5, true, '1x2', 200]);
  check('svara: an answer must fit the question\'s template', [ctx.choose(R, 0, 'X'), ctx.choose(R, 1, 'A'), ctx.choose(R, 9, '1'), R.q[0].a, R.q[1].a], [true, false, false, 'X', null]);
  ctx.choose(R, 3, '2'); ctx.choose(R, 4, '1');
  check('svara: fewer questions hide the last ones and keep their answers; more brings them back',
    [ctx.setCount(R, 3), R.q[4].a, ctx.summary(R).answered, ctx.setCount(R, 5), R.q[4].a, ctx.summary(R).answered], [3, '1', 1, 5, '1', 3]);
  check('svara: a question\'s own template, chosen, removes the answer that does not fit (the page asks first)',
    [ctx.wouldGo(R, 3, 'abcd'), ctx.wouldGo(R, 3, '1-5'), ctx.setFormat(R, 3, '1-5'), R.q[3].a, ctx.setFormat(R, 3, 'abcd'), R.q[3].a, R.q[3].fmt, ctx.setFormat(R, 3, ''), R.q[3].fmt],
    [1, 0, 0, '2', 1, null, 'abcd', 0, null]);
  ctx.choose(R, 3, '2');
  // a new template for all questions is for new answers: the answered keep theirs
  check('svara: a new template keeps the answered questions on the template they were answered with',
    [ctx.setTemplate(R, 'abcd'), R.q.map(q => q.fmt).join(','), [0, 1, 2, 3, 4].map(i => ctx.shown(R, i)).join(','), ctx.summary(R).answered],
    [3, '1x2,,,1x2,1x2', 'X,,,2,1', 3]);
  check('svara: an answer removed lets its question follow the template of all again; a chosen one stays',
    [(ctx.clearAnswer(R, 0), R.q[0].fmt), (ctx.setFormat(R, 1, '1-5'), ctx.clearAnswer(R, 1), R.q[1].fmt), ctx.setTemplate(R, '1x2'), R.q.map(q => q.fmt || '').join(',')],
    [null, '1-5', 0, ',1-5,,,']);
  const J = ctx.newRow(4, 'jnv');
  ctx.choose(J, 0, 'ja'); ctx.choose(J, 1, 'vet');
  check('svara: word answers carry their Bliss symbol, and keep their template when it changes',
    [ctx.optsFor('jnv').map(o => o.b), ctx.setTemplate(J, 'jn'), ctx.shown(J, 0), ctx.shown(J, 1), ctx.fmtOf(J, 2)],
    [['18294', '15722', '15733,15161'], 2, 'ja', 'vet', 'jn']);
  const W = ctx.newRow(3, '1x2'); ctx.choose(W, 0, '1'); ctx.useFacit(W, ['1', 'X']); ctx.setTemplate(W, 'abc');
  ctx.clearRow(W);
  check('svara: a new row clears the answers and the key, and the kept templates with them',
    [W.q.every(q => q.a === null && q.k === null), W.q.map(q => q.fmt).join(','), W.tpl], [true, ',,', 'abc']);
  const E = ctx.newRow(3, 'egen');
  check('svara: own answers — comma or new line between, each once, at most 12',
    [ctx.parseOwn('Bra, okej;\nDåligt, bra,, ').join('|'), ctx.parseOwn(Array.from({ length: 20 }, (_, i) => 'x' + i).join(',')).length, ctx.optsOf(E, 0).length],
    ['Bra|okej|Dåligt', 12, 0]);
  ctx.setOwn(E, 'Bra, Dåligt'); ctx.choose(E, 0, 'Dåligt');
  check('svara: an own answer that is taken away is hidden, and back when it is written again',
    [ctx.shown(E, 0), ctx.setOwn(E, 'Bra, Okej'), ctx.shown(E, 0), ctx.setOwn(E, 'Bra, Okej, Dåligt'), ctx.shown(E, 0)], ['Dåligt', 1, null, 0, 'Dåligt']);
  // the key: written together or apart, numbered, a dash for none, words in either language
  const K = ctx.newRow(5, '1x2');
  check('svara: an answer key written together, apart or numbered',
    [JSON.stringify(ctx.parseFacit(K, '1x22-').keys), JSON.stringify(ctx.parseFacit(K, '1, X, 2, 2, 1, X').keys), ctx.parseFacit(K, '1, X, 2, 2, 1, X').extra,
     JSON.stringify(ctx.parseFacit(K, '1. X\n2. 1\n3:2').keys), JSON.stringify(ctx.parseFacit(K, '1 Q 2')), JSON.stringify(ctx.parseFacit(ctx.newRow(2, 'jn'), 'Yes nej').keys)],
    ['["1","X","2","2",null]', '["1","X","2","2","1"]', 1, '["X","1","2"]', '{"keys":["1",null,"2"],"fmts":[null,null,null],"bad":[2],"extra":0}', '["ja","nej"]']);
  ctx.useFacit(K, ctx.parseFacit(K, '1x2-1').keys);
  ['1', '2', '2'].forEach((v, i) => ctx.choose(K, i, v));
  const S = ctx.summary(K);
  check('svara: the summary counts the answered, the right ones among the questions with a key, and each answer',
    [S.answered, S.keyed, S.right, S.rows.map(r => r.ok).join(','), JSON.stringify(S.tally[0].counts)],
    [3, 4, 2, 'true,false,true,,false', '[{"v":"1","n":1},{"v":"X","n":0},{"v":"2","n":2}]']);
  check('svara: a stored row is read back checked; anything odd is dropped',
    [JSON.stringify(ctx.loadRow(JSON.parse(JSON.stringify(K)))) === JSON.stringify(K), ctx.loadRow({ q: 'x' }),
     JSON.stringify(ctx.loadRow({ tpl: 'abc', count: 2, cur: 9, q: [{ a: 'Z', fmt: '<b>' }, { a: 'B' }] }).q.slice(0, 2))],
    [true, null, '[{"fmt":null,"a":"Z","k":null,"pin":false,"t":"","cm":false,"c":""},{"fmt":null,"a":"B","k":null,"pin":false,"t":"","cm":false,"c":""}]']);
  // posted answer-key rows: GitHub issues made with the form, or plain
  const P1 = ctx.parsePosted('Facitrad: Vecka 51', '### Mall\n\nA B C D\n\n### Facit\n\nABDCA-B');
  check('svara: a posted row from the issue form — its name, template, questions and key, the key hidden',
    [P1.R.title, P1.R.tpl, P1.R.count, P1.R.q.map(q => q.k || '-').join(''), P1.R.hideKey, P1.R.q.every(q => q.a === null)],
    ['Vecka 51', 'abcd', 7, 'ABDCA-B', true, true]);
  check('svara: a plain posted row — "Mall:" on a line, or the template every answer fits; an empty one is none',
    [ctx.parsePosted('Tipset', '1X21X2').R.tpl, ctx.parsePosted('x', 'Mall: 1-5\n3 4 5 1').R.q.map(q => q.k).join(''), ctx.parsePosted('x', 'ABCA').R.tpl,
     ctx.parsePosted('x', '### Mall\n\n1 X 2\n\n### Facit\n\n_No response_'), ctx.parsePosted('x', 'hej då'), ctx.parsePosted('x', 'Mall: Ja · Nej\nja nej nej').R.tpl,
     ctx.parsePosted('x', '### Mall\n\nJa · Nej\n\n### Facit\n\nja\nnej\nja').R.count],
    ['1x2', '3451', 'abc', null, null, 'jn', 3]);
  const issues = [{ number: 3, title: 'Facitrad: Quiz', body: '1X2', author_association: 'OWNER', created_at: '2026-12-16T10:00:00Z' },
    { number: 4, title: 'Facitrad: Fusk', body: '111', author_association: 'NONE' },
    { number: 5, title: 'PR', body: '1X2', author_association: 'OWNER', pull_request: {} },
    { number: 6, title: 'Trasig', body: 'nej tack', author_association: 'COLLABORATOR' }];
  const rows = ctx.postedRows(issues);
  check('svara: only rows posted by the repository\'s own people, not pull requests or rows that cannot be read',
    [rows.map(r => r.n), rows[0].title, rows[0].date, rows[0].R.src, ctx.postedRows(null).length], [[3], 'Quiz', '2026-12-16', 3, 0]);
  const L = ctx.loadRow(JSON.parse(JSON.stringify(rows[0].R)));
  ctx.clearRow(L);
  check('svara: a posted row is kept with its name; a new row clears it',
    [ctx.loadRow(JSON.parse(JSON.stringify(rows[0].R))).title, ctx.loadRow(JSON.parse(JSON.stringify(rows[0].R))).hideKey, L.title, L.src, L.hideKey], ['Quiz', true, '', 0, false]);
  check('svara: every open posted form is offered, the newest first, the kept ones marked',
    [ctx.postedRows([{ number: 7, title: 'A', body: '1X2', author_association: 'OWNER' }, { number: 9, title: 'B', body: 'AB', author_association: 'OWNER', labels: [{ name: 'behåll' }] },
                     { number: 8, title: 'C', body: '12', author_association: 'OWNER', labels: ['facitrad'] }]).map(r => [r.n, r.keep]),
     ctx.postedRows([1, 2, 3, 4, 5, 6, 7].map(n => ({ number: n, title: 'F' + n, body: '1X2', author_association: n === 7 ? 'NONE' : 'MEMBER' }))).map(r => r.n)],
    [[[9, true], [8, false], [7, false]], [6, 5, 4, 3, 2, 1]]);
  // posting from Svara: the form filled in, and read back as the same row
  const PR = ctx.newRow(5, '1x2'); ctx.useFacit(PR, ['1', 'X', null, '2', '1']);
  const link = ctx.postLink(PR, ' Musikquiz v51 ');
  const q = new URL(link.url).searchParams;
  const back = ctx.parsePosted(q.get('title'), `### Mall\n\n${q.get('mall')}\n\n### Facit\n\n${q.get('facit')}`);
  check('svara: rows posted before as "Facitrad: …" are still read, with the name without it',
    [ctx.parsePosted('Facitrad: Gammal', '### Mall\n\n1 X 2\n\n### Facit\n\n1X2').R.title, ctx.parsePosted('Formulär: Ny', '### Mall\n\n1 X 2\n\n### Facit\n\n1X2').R.title], ['Gammal', 'Ny']);
  check('svara: a row posted from Svara opens the filled-in form, and reads back as the same row',
    [link.url.startsWith('https://github.com/logopedhakan/Blissverktyg/issues/new?template=facitrad.yml&'), q.get('title'), q.get('mall'), q.get('facit'),
     back.R.title, back.R.tpl, back.R.q.map(x => x.k).join(',')],
    [true, 'Formulär: Musikquiz v51', '1 X 2', '1X-21', 'Musikquiz v51', '1x2', '1,X,,2,1']);
  const P5 = ctx.newRow(2, '1-10'); ctx.useFacit(P5, ['10', '3']);
  const PO = ctx.newRow(2, 'egen'); PO.own = 'Bra, Dåligt'; ctx.useFacit(PO, ['Bra', null]);
  const PM = ctx.newRow(2, '1x2'); ctx.useFacit(PM, ['1', null]); ctx.setFormat(PM, 1, 'abc');
  check('svara: a key with longer answers is spaced; no title, or neither key nor questions, cannot be posted',
    [new URL(ctx.postLink(P5, 'x').url).searchParams.get('facit'), ctx.postLink(PR, ' ').error, !!ctx.postLink(PO, 'x').url, !!ctx.postLink(PM, 'x').url,
     ctx.postLink(ctx.newRow(3, 'abc'), 'x').error], ['10 3', 'title', true, true, 'empty']);
  // each question's template is posted and read back; answers never are, the key only when there is one (2026-12-17)
  const PX = ctx.newRow(4, 'glad'); PX.own = 'Bra, Okej, Dåligt';
  ctx.setFormat(PX, 2, '1-5'); ctx.setFormat(PX, 3, 'egen');
  ctx.setQuestions(PX, 'Hur var det?\nMaten?\nBetyg?\nKänslan?');
  ['glad', 'ledsen', '4', 'Okej'].forEach((v, i) => ctx.choose(PX, i, v));
  const px = new URL(ctx.postLink(PX, 'Kurs').url).searchParams;
  const pbody = (u) => ['Mall', 'Mallar', 'Egna svar', 'Facit', 'Frågor'].map(h => `### ${h}\n\n${u.get({ Mall: 'mall', Mallar: 'mallar', 'Egna svar': 'egna', Facit: 'facit', 'Frågor': 'fragor' }[h]) || '_No response_'}`).join('\n\n');
  const PB = ctx.parsePosted(px.get('title'), pbody(px));
  check('svara: each question\'s template and the own answers are posted, no answers and no key without one, and read back',
    [px.get('mall'), px.get('mallar'), px.get('egna'), px.get('facit'), [...px.keys()].join(','),
     PB.R.tpl, PB.R.q.map(q => q.fmt || '').join(','), PB.R.own, PB.R.q.every(q => q.a == null && q.k == null), PB.R.q.map(q => q.t).join('|')],
    ['Glad · Mitt emellan · Ledsen', 'glad glad 1-5 egen', 'Bra, Okej, Dåligt', null, 'template,title,mall,mallar,egna,fragor',
     'glad', ',,1-5,egen', 'Bra, Okej, Dåligt', true, 'Hur var det?|Maten?|Betyg?|Känslan?']);
  ctx.useFacit(PX, ['glad', null, '5', 'Bra']);
  const pk = new URL(ctx.postLink(PX, 'Quiz').url).searchParams, PK = ctx.parsePosted(pk.get('title'), pbody(pk));
  check('svara: with a key the key is posted and read back against each question\'s template',
    [PK.R.q.map(q => q.k).join(','), PK.bad.length, PK.R.hideKey, PK.R.q.every(q => q.a == null)], ['glad,,5,Bra', 0, true, true]);
  check('svara: a form posted with only each question\'s template and no Mall takes the template most questions have',
    [ctx.parsePosted('Formulär: X', '### Mallar\n\n1-5 glad glad\n\n### Frågor\n\nA\nB\nC').R.tpl], ['glad']);
  // free text (2026-12-17): any written answer, no key, kept as written, posted as the template Fritext
  const FR = ctx.newRow(3, 'abcd'); ctx.choose(FR, 0, 'B'); ctx.setFormat(FR, 1, 'fri');
  check('svara: a free-text question takes any written answer, no key, and empty text is no answer',
    [ctx.isFree(FR, 1), ctx.optsOf(FR, 1).length, ctx.setFree(FR, 1, 'Det var  roligt\n!'), ctx.shown(FR, 1), ctx.choose(FR, 1, 'nåt', true), ctx.shown(FR, 1, true),
     ctx.setFree(FR, 0, 'x'), ctx.setFree(FR, 1, '   '), ctx.shown(FR, 1), ctx.setFree(FR, 1, 'x'.repeat(900)), FR.q[1].a.length],
    [true, 0, true, 'Det var  roligt\n!', false, null, false, true, null, true, ctx.FREE_MAX]);
  ctx.setFree(FR, 1, 'Kul');
  check('svara: a free-text answer is kept when the template changes, and a key does not fit free text',
    [ctx.setTemplate(FR, 'fri'), ctx.fmtOf(FR, 0), ctx.shown(FR, 1), ctx.wouldGo(FR, 0, 'fri'), (ctx.useFacit(FR, ['B']), ctx.wouldGo(FR, 0, 'fri')),
     ctx.loadRow(JSON.parse(JSON.stringify(FR))).q[1].a, ctx.summary(FR).answered], [1, 'abcd', 'Kul', 0, 1, 'Kul', 2]);
  const FP = ctx.newRow(2, 'fri'); ctx.setQuestions(FP, 'Vad tyckte du?\nNågot mer?');
  const fq = new URL(ctx.postLink(FP, 'Utvärdering').url).searchParams;
  const FB = ctx.parsePosted(fq.get('title'), `### Mall\n\n${fq.get('mall')}\n\n### Facit\n\n_No response_\n\n### Frågor\n\n${fq.get('fragor')}`);
  const FM = ctx.newRow(2, 'abc'); ctx.useFacit(FM, ['A']); ctx.setFormat(FM, 1, 'fri');
  const fm = new URL(ctx.postLink(FM, 'Blandat').url).searchParams.get('facit');
  check('svara: a free-text form can be posted (no key) and reads back; a free question among others is fri:-',
    [fq.get('mall'), fq.get('facit'), FB.R.tpl, FB.R.count, FB.R.hideKey, fm, JSON.stringify(ctx.parseFacit(ctx.newRow(2, 'abc'), fm))],
    ['Fritext', null, 'fri', 2, false, 'A fri:-', '{"keys":["A",null],"fmts":[null,"fri"],"bad":[],"extra":0}']);
  check('svara: free-text answers are counted up like the others',
    [JSON.stringify(ctx.tallyAnswers('1. Vad tyckte du? — Kul\n1. Vad tyckte du? — Kul\n1. Vad tyckte du? — –').qs[0].counts)], ['[{"a":"Kul","n":2}]']);
  // a comment beside the answer (2026-12-17): only where there is room for one, not on free text
  const CM = ctx.newRow(3, '1-5'); ctx.setFormat(CM, 2, 'fri'); ctx.choose(CM, 0, '4');
  check('svara: a comment is written only where the question has room for one, and not on a free-text question',
    [ctx.setComment(CM, 0, 'Roligt'), (ctx.setCommentOn(CM, null, true), ctx.setComment(CM, 0, 'Roligt  men långt')), ctx.setComment(CM, 2, 'x'),
     ctx.cmText(CM), ctx.summary(CM).rows.map(r => r.c).join('|'), ctx.loadRow(JSON.parse(JSON.stringify(CM))).q[0].c, ctx.summary(CM).answered],
    [false, true, false, '1, 2', 'Roligt  men långt||', 'Roligt  men långt', 1]);
  const CN = ctx.newRow(2, '1-5'); ctx.setCommentOn(CN, null, true); ctx.setCount(CN, 3);
  const CO = ctx.newRow(2, '1-5'); ctx.setCommentOn(CO, 0, true); ctx.setCount(CO, 3);
  check('svara: a question added gets room for a comment when every question has it',
    [CN.q.map(q => q.cm).join(','), CO.q.map(q => q.cm).join(',')], ['true,true,true', 'true,false,false']);
  ctx.setQuestions(CM, 'Hur var dagen?\nMaten?\nNågot mer?');
  const cq = new URL(ctx.postLink(CM, 'Dagen').url).searchParams;
  const CB = ctx.parsePosted(cq.get('title'), `### Mall\n\n${cq.get('mall')}\n\n### Facit\n\nfri:- fri:- fri:-\n\n### Frågor\n\n${cq.get('fragor')}\n\n### Kommentar\n\n${cq.get('kommentar')}`);
  const CA = ctx.parsePosted('Formulär: A', '### Mall\n\nGlad · Mitt emellan · Ledsen\n\n### Frågor\n\nX\nY\n\n### Kommentar\n\nalla');
  check('svara: the questions with room for a comment are posted, and read back as numbers or "alla"',
    [cq.get('kommentar'), CB.R.q.slice(0, 3).map(q => q.cm).join(','), CA.R.q.map(q => q.cm).join(','), ctx.clearRow(CA.R) || CA.R.q.some(q => q.cm)],
    ['1, 2', 'true,true,false', 'true,true', false]);
  const TN = ctx.tallyAnswers('Kurs — 2026-12-17\nNamn: Anna\nBesvarade: 1 av 1\n1. Hur? — Glad\n   💬 Kul\n\nKurs — 2026-12-17\nName: Bo\n1. Hur? — Ledsen\n\n1. Hur? — Glad');
  check('svara: the names of those who answered are listed when counting up, and a comment carries the name',
    [TN.names.join(','), TN.answers, TN.qs[0].cmts.join('|'), ctx.tallyText(TN, 'Kurs').split('\n')[0]], ['Anna,Bo', 3, 'Anna: Kul', 'Kurs — 3 svar från Anna, Bo']);
  check('svara: comments under the answers are gathered when counting up',
    [ctx.tallyText(ctx.tallyAnswers('1. Hur var dagen? — 4\n   💬 Roligt\n2. Maten? — 3\n1. Hur var dagen? — 5\n> 💬 Bra')).split('\n').join('|')],
    ['2 svar|1. Hur var dagen? — 4 1 · 5 1|   💬 Roligt|   💬 Bra|2. Maten? — 3 1']);
  // questions in text, posted with the row (or alone: a survey) and read back
  const QT = ctx.newRow(2, 'abcd');
  check('svara: the questions in text, one per line; more lines add questions',
    [ctx.setQuestions(QT, 'Vem sjunger?\r\n\nVilket år?\nVar?\n\n'), QT.count, QT.q.map(q => q.t).join('|')], [4, 4, 'Vem sjunger?||Vilket år?|Var?']);
  const qp = new URL(ctx.postLink(QT, 'Enkät').url).searchParams;
  const QB = ctx.parsePosted(qp.get('title'), `### Mall\n\n${qp.get('mall')}\n\n### Facit\n\n_No response_\n\n### Frågor\n\n${qp.get('fragor')}`);
  check('svara: questions without a key are posted as a survey and read back with their numbers',
    [qp.get('facit'), qp.get('fragor'), QB.R.count, QB.R.q.map(q => q.t).join('|'), QB.R.hideKey, QB.R.tpl], [null, 'Vem sjunger?\n-\nVilket år?\nVar?', 4, 'Vem sjunger?||Vilket år?|Var?', false, 'abcd']);
  ctx.useFacit(QT, ['A', 'B']);
  const qk = new URL(ctx.postLink(QT, 'Quiz').url).searchParams;
  const QK = ctx.parsePosted(qk.get('title'), `### Mall\n\n${qk.get('mall')}\n\n### Facit\n\n${qk.get('facit')}\n\n### Frågor\n\n${qk.get('fragor')}`).R;
  check('svara: questions and a key together; a new row clears the questions too',
    [QK.count, QK.q.map(q => (q.k || '-') + ':' + q.t).join('|'), QK.hideKey, (ctx.clearRow(QK), QK.q.every(q => q.t === ''))], [4, 'A:Vem sjunger?|B:|-:Vilket år?|-:Var?', true, true]);
  // different templates on the questions: template:answer, read back with the same templates
  const MX = ctx.newRow(5, '1x2');
  ctx.setFormat(MX, 1, 'abcd'); ctx.setFormat(MX, 3, '1-5'); ctx.setFormat(MX, 4, 'jn');
  ctx.useFacit(MX, ['X', 'C', '2', null, 'nej']);
  const mq = new URL(ctx.postLink(MX, 'Blandat').url).searchParams;
  const MB = ctx.parsePosted(mq.get('title'), `### Mall\n\n${mq.get('mall')}\n\n### Facit\n\n${mq.get('facit')}`).R;
  check('svara: a row with different templates on the questions is posted as template:answer and read back the same',
    [mq.get('facit'), MB.tpl, MB.q.map(q => q.fmt || '').join(','), MB.q.map(q => q.k || '-').join(','),
     JSON.stringify(ctx.parseFacit(ctx.newRow(3, '1x2'), 'ABCD:c 1-5:- ja').fmts), ctx.parseFacit(ctx.newRow(3, '1x2'), 'ABCD:c 1-5:- ja').bad.join()],
    ['X abcd:C 2 1-5:- jn:nej', '1x2', ',abcd,,1-5,jn', 'X,C,2,-,nej', '["abcd","1-5",null]', '3']);
  const wf = read('../.github/workflows/facitrad.yml');
  check('svara: the same title replaces, each person keeps five, behåll is kept — only the own people\'s forms',
    [/types: \[opened, labeled, unlabeled, reopened\]/.test(wf), /issues: write/.test(wf), /\["OWNER","MEMBER","COLLABORATOR"\]/.test(wf),
     /select\(\.who == \$who and \.t == \$t and \.n < \$new\)/.test(wf), /select\(\.who == \$who and \(\.keep \| not\)\) \| \.n' \| sort -rn \| tail -n \+6/.test(wf),
     /KEEP='behåll'/.test(wf), /TITLE: \$\{\{ github\.event\.issue\.title \}\}/.test(wf), /run: \|[\s\S]*\$\{\{/.test(wf.slice(wf.indexOf('run: |')))],
    [true, true, true, true, true, true, true, false]);
  check('svara: the older (closed) forms are shown on asking, and a link to one finds it there',
    [/issues\?labels=facitrad&state=closed/.test(page), /\$\('archSec'\)\.addEventListener\('toggle'/.test(page), /loadArchive\(true\)\.then\(old => \{/.test(page), /KEEP_LABEL = 'behåll'/.test(page)],
    [true, true, true, true]);
  // an evaluation sent to an address, and the answers counted up
  const EV = ctx.newRow(3, 'glad');
  ctx.setQuestions(EV, 'Tycker du om att måla?\nÄr maten god?\nVill du åka buss?');
  EV.to = 'utvardering@skolan.se';
  const evq = new URL(ctx.postLink(EV, 'Höst').url).searchParams;
  const EB = ctx.parsePosted(evq.get('title'), `### Mall\n\n${evq.get('mall')}\n\n### Facit\n\n_No response_\n\n### Frågor\n\n${evq.get('fragor')}\n\n### Mottagare\n\n${evq.get('mottagare')}`).R;
  const bad = ctx.newRow(1, '1x2'); ctx.setQuestions(bad, 'Q'); bad.to = 'inte en adress';
  check('svara: an evaluation posted with an address is read back with it; a bad address cannot be posted or be read',
    [evq.get('mottagare'), EB.to, EB.hideKey, ctx.postLink(bad, 'x').error,
     ctx.loadRow(Object.assign(ctx.newRow(1, '1x2'), { to: 'a@b.se?bcc=x@y.se' })).to, ctx.loadRow(Object.assign(ctx.newRow(1, '1x2'), { to: 'a@b.se?body=x' })).to, ctx.loadRow(Object.assign(ctx.newRow(1, '1x2'), { to: 'a@b.se' })).to],
    ['utvardering@skolan.se', 'utvardering@skolan.se', false, 'to', '', '', 'a@b.se']);
  // the mail can be written in Gmail, Outlook.com or Microsoft 365 in the browser, not only the mail program (2026-12-17)
  const mg = (v) => ctx.mailLink(EB, '1. A — Glad\n2. B — –', 'Höst — Anna', v);
  check('svara: the answers can be sent with Gmail, Outlook.com, Outlook at school or the mail program',
    [new URL(mg('gmail')).origin + new URL(mg('gmail')).pathname, Object.fromEntries(new URL(mg('gmail')).searchParams),
     new URL(mg('outlook')).host + new URL(mg('outlook')).pathname, new URL(mg('outlook')).searchParams.get('body'),
     new URL(mg('m365')).host + new URL(mg('m365')).pathname, new URL(mg('m365')).searchParams.get('to'), mg('app').startsWith('mailto:'), mg('nope').startsWith('mailto:')],
    ['https://mail.google.com/mail/', { view: 'cm', fs: '1', to: 'utvardering@skolan.se', su: 'Höst — Anna', body: '1. A — Glad\n2. B — –' },
     'outlook.live.com/mail/0/deeplink/compose', '1. A — Glad\n2. B — –', 'outlook.office.com/mail/deeplink/compose', 'utvardering@skolan.se', true, true]);
  const ml = ctx.mailLink(EB, '1. Tycker du om att måla? — Glad', 'Höst');
  check('svara: Send opens a mail to the row\'s address with the answers; no address, no mail',
    [ml.startsWith('mailto:utvardering@skolan.se?subject=H%C3%B6st&body='), decodeURIComponent(ml.split('body=')[1]), ctx.mailLink(ctx.newRow(1, '1x2'), 'x')],
    [true, '1. Tycker du om att måla? — Glad', '']);
  const T = ctx.tallyAnswers(['Höst — 2026-12-16', 'Besvarade: 3 av 3',
    '1. Tycker du om att måla? — Glad', '2. Är maten god? — Mitt emellan', '3. Vill du åka buss? — –',
    '', 'Höst — 2026-12-16', '1. Tycker du om att måla? — Glad', '2. Är maten god? — Ledsen', '3. Vill du åka buss? — Glad',
    '> 1. Tycker du om att måla? — Ledsen', '2. Är maten god? — Glad ✓', '3. Vill du åka buss? — Glad ✗ (facit: Ledsen)'].join('\r\n'));
  check('svara: answers pasted together are counted per question, the most common first',
    [T.answers, T.qs.length, T.qs[0].t, JSON.stringify(T.qs[0].counts), T.qs[2].none, JSON.stringify(T.qs[2].counts),
     ctx.tallyText(T, 'Höst').split('\n')[0], ctx.tallyText(T, '').split('\n')[3], ctx.tallyAnswers('ingenting här').qs.length],
    [3, 3, 'Tycker du om att måla?', '[{"a":"Glad","n":2},{"a":"Ledsen","n":1}]', 1, '[{"a":"Glad","n":2}]',
     'Höst — 3 svar', '3. Vill du åka buss? — Glad 2 · inget svar 1', 0]);
  check('svara: the questions and own answers are drawn in Bliss by the word machinery of Skriv',
    [/<script src="js\/shared\/blisstext\.js"><\/script>/.test(page), /BT\.parse\(st, null\)/.test(page), /fmtOf\(R, i\) === 'egen' \? ownBliss\(label\(o\)\)/.test(page),
     /<div id="qBliss" role="img"><\/div>/.test(page)], [true, true, true, true]);
  check('svara: the answers can be shared — the device\'s Share with the row as text, else copied',
    [/<button id="btnSumShare"[ >]/.test(page), /navigator\.share\(\{ title, text \}\)/.test(page), /else copyRow\(pasteIt\)/.test(page)], [true, true, true]);
  check('svara: Next on the last question adds one more question; in the summary checking or sending comes first',
    [/if \(R\.cur < R\.count - 1 \|\| facitMode\) \{ go\(R\.cur \+ 1\); return; \}\n  \/\/ a shared form: the last Next is the summary, no added questions\n  if \(R\.src > 0\) \{ openSummary\(false\); return; \}\n  \/\/ past the last question: one more, then that question\n  setCount\(R, R\.count \+ 1\);/.test(page), /!\$\('btnSumGrade'\)\.hidden \? \$\('btnSumGrade'\) : R\.to \? \(\$\('btnSumSend'\)\.hidden \? \$\('sumVia'\)\.querySelector\('button'\) : \$\('btnSumSend'\)\) : \$\('btnSumShare'\)/.test(page)], [true, true]);
  // a plain YAML value with ": " or " #" in it breaks the whole form: GitHub then opens a blank
  // issue without the fields or the label (2026-12-17, issue #93)
  check('svara: the issue form is valid YAML — no plain value with ": " or " #"',
    read('../.github/ISSUE_TEMPLATE/facitrad.yml').split('\n').filter(l => { const m = l.match(/^\s*(?:- )?[a-z_]+: (?![>|"'\[])(.*)$/); return m && /: | #/.test(m[1]); }), []);
  check('svara: a new posted form is offered with Start and Cancel (not Later)',
    [/<button id="btnNewPosted" class="primary"><span data-en="Start it">Börja<\/span><\/button>/.test(page), /<button id="btnNewLater" class="quiet"><span data-en="Cancel">Avbryt<\/span><\/button>/.test(page), />Senare</.test(page)], [true, true, false]);
  check('svara: "New form" sits left of Summary and clears like the panel button',
    [/<div id="strip"[^>]*><\/div>\n\s*<button id="btnNewForm"><span data-en="New form">Nytt formulär<\/span><\/button>\n\s*<button id="btnSum" class="primary">/.test(page), /\$\('btnNewForm'\)\.onclick = \$\('btnNewRow'\)\.onclick = /.test(page)], [true, true]);
  check('svara: in a shared (posted) form the last Next is the summary, not one more question',
    [/toSum = last && !facitMode && R\.src > 0, toAdd = last && !facitMode && !toSum/.test(page), /\$\('btnNext'\)\.disabled = last && \(facitMode \|\| \(toAdd && R\.count >= MAXQ\)\)/.test(page)], [true, true]);
  check('svara: the size of the symbols and the text is set on this computer (60–200 %), the question heading is small',
    [/const SIZE_MIN = 0\.6, SIZE_MAX = 2/.test(page), /unit = base \* size\.sym/.test(page), /fs = Math\.max\(12, Math\.round\(base \* 3\.4 \* size\.txt\)\)/.test(page),
     /sym: size\.sym, txt: size\.txt \}/.test(page), /#qNum\{font-size:clamp\(28px,5vmin,48px\)/.test(page)], [true, true, true, true, true]);
  check('the start page calls the settings Inställningar (2026-12-18)',
    /<a id="btnSwitch" href="installningar\.html" data-sv="⚙ Inställningar" data-en="⚙ Settings">⚙ Inställningar<\/a>/.test(read('start.html')), true);
  check('the part\'s menu can sit under the work area; Start and the top bar stay at the top (Styrning → Hjälpmedel)', (() => {
    const css = read('css/wb-base.css'), st = read('js/shared/styrning.js'), set = read('installningar.html');
    return [/menu: o\.menu === 'under' \? 'under' : 'over'/.test(st), /setAttribute\('data-wb-meny', 'under'\)/.test(st),
      /html\[data-wb-meny="under"\] \[data-wb-verktyg\]\{order:99\}/.test(css), /data-wb-meny="under"\][^{]*header/.test(css),
      /<div id="stripRow" data-wb-verktyg>/.test(page), /<div id="edTools" data-wb-verktyg/.test(read('index.html')), /put\(\{ menu: b\.dataset\.v \}\)/.test(set)];
  })(), [true, true, true, false, true, true, true]);
  check('svara: a form just posted is fetched again on coming back from GitHub, past the ten-minute list',
    [/postedAt = Date\.now\(\);/.test(page), /document\.addEventListener\('visibilitychange', \(\) => \{\n  if \(document\.hidden \|\| !postedAt[^\n]*\n  refetchedAt = Date\.now\(\);\n  loadPosted\(true\);/.test(page)], [true, true]);
  check('svara: the panel for making forms is closed from the start and when a shared form is started; Ändra only with it open',
    [/let sideOpen = false;/.test(page), /sideOpen = false; renderSideBtns\(\);\n  render\(\);\n  const keyed/.test(page), /\$\('btnEditQ'\)\.hidden = !sideOpen;/.test(page), /#btnEditQ\[hidden\]\{display:none\}/.test(page)], [true, true, true, true]);
  check('svara: a low window (half the screen) scrolls, and the answers and the free-text box keep their room',
    [/@media \(max-height:620px\) and \(min-width:761px\)\{\n  body\{height:auto;min-height:100vh\}/.test(page), /#answers\{flex:none;height:clamp\(130px,52vh,240px\)\}/.test(page),
     /#freeBox,#cmtBox\{flex:none;max-height:none;overflow:visible\}/.test(page)], [true, true, true]);
  check('svara: rows are posted with an issue form that gives them the label',
    [/labels: \["facitrad"\]/.test(read('../.github/ISSUE_TEMPLATE/facitrad.yml')), /issues\?labels=facitrad&state=open/.test(page)], [true, true]);
  check('svara: on the start page, offline, steered by switches like the other parts',
    [/href="svara\.html"/.test(read('start.html')), /'svara\.html'/.test(read('sw.js')), /\|svara\|/.test(read('start.html')),
     /wbSwitch\.scope = /.test(page), /\{ tool: 'svara'/.test(read('js/shared/styrning.js'))], [true, true, true, true, true]);
  check('svara: the answer buttons are big enough to rest the eyes on, and say which is chosen',
    [Number((page.match(/\.ans\{[^}]*min-height:(\d+)px/) || [])[1]) >= 44, /setAttribute\('aria-pressed', String\(o\.v === v\)\)/.test(page)], [true, true]);
}

/* ---------- 8e. Memory (memory.html, 2026-11-19): pairs of Bliss cards ---------- */
{
  const page = read('memory.html');
  const a = page.indexOf('/* ---- game core'), b = page.indexOf('/* ---- end of the game core');
  const ctx = vm.createContext({ Math });
  vm.runInContext(page.slice(a, b), ctx);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sym = (id) => ({ id });
  const pool = [{ sym: sym(1), word: 'katt' }, { sym: sym(1), word: 'katt' }, { sym: sym(2), word: 'Katt' },
                { sym: sym(3), word: 'hund' }, { sym: sym(4), word: 'sol' }, { sym: sym(5), word: 'boll' }];
  const picked = ctx.pickEntries(pool, 10, rnd);
  check('memory: different symbols and different words, as many as there are',
    [picked.length, new Set(picked.map(e => e.sym.id)).size, new Set(picked.map(e => e.word.toLowerCase())).size], [4, 4, 4]);
  const entries = [{ sym: sym(1), word: 'katt' }, { sym: sym(3), word: 'hund' }];
  const same = ctx.makeDeck(entries, 'same', rnd), word = ctx.makeDeck(entries, 'word', rnd);
  check('memory: two cards a pair — the symbol twice, or the symbol and its word',
    [same.length, same.every(c => c.show === 'sym'), entries.map((_, p) => word.filter(c => c.p === p).map(c => c.show).sort().join('+'))],
    [4, true, ['sym+word', 'sym+word']]);
  // the grid stays put during a game (2026-12-07): find where 12 cards flip between two grids,
  // then a board a little lower (a message, a badge) keeps the grid; a real change of the window moves it
  let flipH = 0;
  for (let h = 300; h < 800 && !flipH; h += 2) if (ctx.gridFor(12, 800, h).cols !== ctx.gridFor(12, 800, h + 2).cols) flipH = h;
  const above = ctx.steadyGrid(null, 12, 800, flipH + 20), justBelow = ctx.steadyGrid(above, 12, 800, flipH - 20);
  const farAway = ctx.steadyGrid(above, 12, 1600, 300);
  check('memory: the card grid does not jump when the board gets a little lower or higher',
    [flipH > 0, ctx.gridFor(12, 800, flipH - 20).cols !== above.cols, justBelow.cols === above.cols, farAway.cols !== above.cols, ctx.steadyGrid(above, 16, 800, flipH - 20).count],
    [true, true, true, true, 16]);
  // a game on a known deck: cards 0+2 are a pair, 1+3 are a pair
  const deck = () => [{ p: 0 }, { p: 1 }, { p: 0 }, { p: 1 }].map(c => Object.assign(c, { found: false }));
  let G = ctx.newState(deck(), 2);
  const steps = [0, 1, 1, 3, 2, 0, 2, 1, 3].map(i => ctx.turnCard(G, i).what + G.turn);
  check('memory: a miss passes the turn, a pressed open card only turns them back, a pair keeps the turn',
    [steps, G.scores, G.moves, G.over],
    [['up0', 'miss1', 'cover1', 'up1', 'miss0', 'up0', 'pair0', 'up0', 'end0'], [2, 0], 4, true]);
  G = ctx.newState(deck(), 1);
  ctx.turnCard(G, 0); ctx.turnCard(G, 1);
  const third = ctx.turnCard(G, 2);
  check('memory: a third card turns the two back and itself up — one press', [third.what, third.covered, G.up], ['up', true, [2]]);
  check('memory: a found card or a finished game does nothing', (() => { const H = ctx.newState(deck(), 1);
    ctx.turnCard(H, 0); ctx.turnCard(H, 2); return ctx.turnCard(H, 0).what; })(), 'none');
  check('memory: the timer turns back only a missed pair', (() => { const H = ctx.newState(deck(), 1);
    ctx.turnCard(H, 0); const one = ctx.coverCards(H); ctx.turnCard(H, 1); return [one, ctx.coverCards(H), H.up.length]; })(), [false, true, 0]);
  // up to four players (2026-11-26): a miss passes the turn round; the pair is the finder's; the leader is known
  {
    const deck6 = () => [{ p: 0 }, { p: 1 }, { p: 2 }, { p: 0 }, { p: 1 }, { p: 2 }].map(c => Object.assign(c, { found: false }));
    const H = ctx.newState(deck6(), 3);
    const turns = [];
    const two = (x, y) => { ctx.coverCards(H); ctx.turnCard(H, x); ctx.turnCard(H, y); };
    for (const [x, y] of [[0, 1], [1, 2], [2, 3], [0, 3]]) { two(x, y); turns.push(H.turn); }
    check('memory: three players take turns in a ring, the pair is the finder\'s',
      [turns, H.scores, H.deck[0].by, H.deck[3].by, ctx.leaders(H), ctx.newState(deck6(), 9).scores.length, ctx.leaders(ctx.newState(deck6(), 2))],
      [[1, 2, 0, 0], [1, 0, 0], 0, 0, [0], 4, []]);
    two(1, 2); two(2, 5);   // player 0 misses, then player 1 finds 2+5
    check('memory: a tie in the lead is everyone with the most pairs', [H.scores, ctx.leaders(H)], [[1, 1, 0], [0, 1]]);
  }
  check('memory: near-square cards in a wide board and a tall one',
    [[12, 1000, 600], [16, 1000, 600], [24, 1000, 600], [12, 400, 900]].map(([n, w, h]) => { const g = ctx.gridFor(n, w, h); return g.cols + 'x' + g.rows; }),
    ['4x3', '6x3', '6x4', '3x4']);
  check('memory: on the start page, offline, with the shared everyday words',
    [/href="memory\.html"/.test(read('start.html')), /'memory\.html'/.test(read('sw.js')), /'js\/shared\/vardagsord\.js'/.test(read('sw.js')),
     /src="js\/shared\/vardagsord\.js"/.test(page), /const HAKAN = WB_VARDAGSORD/.test(read('gissa.html'))],
    [true, true, true, true, true]);  // pairs, players and the turning back as picture buttons (2026-11-26); the selects stay, hidden, and hold the value
  check('memory: pairs, players and turning back are rows of buttons over the kept selects',
    ['optPairs', 'optPlayers', 'optBack'].map(id => [new RegExp(`choiceRow\\('${id}'`).test(page), new RegExp(`<select id="${id}">`).test(page),
      page.includes(`id="${id}Head"`)]),
    [[true, true, true], [true, true, true], [true, true, true]]);
  check('memory: the chosen button is marked for screen readers too', /setAttribute\('aria-pressed', String\(b\.dataset\.v === \$\(id\)\.value\)\)/.test(page), true);
}

/* ---------- 9. Skriv -> Bildspel (2026-11-19): an open Bildspel gets the text, else one opens ---------- */
{
  const app = read('js/editor/app.js');
  const i = app.indexOf('function wSendToShow'), src = app.slice(i, app.indexOf("$('wToShow').onclick", i));
  const run = (open) => {
    const sent = [], opened = [];
    const ctx = vm.createContext({
      W: [{ token: 'hej' }], wShowPayload: () => ({ text: 'hej' }), toast: () => {}, tr: (e, s) => s,
      localStorage: { setItem() {} }, setTimeout: (f) => f(),
      window: { open: (u) => { opened.push(u); return {}; } },
      BroadcastChannel: class {
        constructor() { this.onmessage = null; }
        postMessage(m) {
          if (m.type === 'ping')
            for (const p of open)
              this.onmessage({ data: Object.assign({ type: 'pong' }, p) });
          else sent.push(m.to);
        }
        close() {}
      },
    });
    ctx.window.BroadcastChannel = ctx.BroadcastChannel;
    vm.runInContext(src.replace("'BroadcastChannel' in window", 'true'), ctx);
    ctx.wSendToShow();
    return sent.length ? 'add:' + sent[0] : 'open:' + opened[0];
  };
  check('Skriv: an open Bildspel gets the text, else Bildspel opens with it',
    [run([{ tab: 'A', page: 'bildspel' }]), run([{ tab: 'OLD', page: 'bildspel-ny' }]), run([])],
    ['add:A', 'add:OLD', 'open:bildspel.html?from=skriv']);
}

/* ---------- 10. compound words (2026-11-19): "fisk+pinne" is one Bliss word ---------- */
{
  const app = read('js/editor/app.js');
  const grab = (a, b) => { const i = app.indexOf(a); if (i < 0) throw new Error('app.js: not found: ' + a); return app.slice(i, app.indexOf(b, i)); };
  const ctx = sandbox('sv');
  const input = { value: '', selectionStart: 0 };
  ctx.__input = input;
  vm.runInContext(`var lang = 'sv', glossLang = '', lists = { A: { syms: [] } };
    var $ = (id) => (id === 'wInput' ? __input : {}); var tr = (e, s) => s; var toast = () => {}; var wRender = () => {};
    function firstGloss(s) { return (s.n || '').split(',')[0]; }\n` +
    globalize([grab('function wWriteLang()', 'function translatedGloss'), grab('function translatedGloss', '/* ================= wbs'),
      grab('const W_INDICATORS', 'function wWordEls')].join('\n'),
      ['W', 'W_INDEX', 'W_INDEX_LANG', 'W_LIST_REV', 'W_PICKS', 'W_INDICATORS', 'W_IND_CHOICES', 'W_GRAMMAR', 'wOpen']), ctx, { filename: 'app.js (Skriv)' });
  const parse = (text) => { input.value = text; input.selectionStart = text.length; ctx.wParse(); return ctx.W.filter(w => !w.punct && !w.br); };
  const head = (id) => ctx.SkrivGlosor.headOf(id);
  const fp = parse('Vi åt fisk+pinne.');
  check('compound: "fisk+pinne" is one word with two parts', [fp.length, fp[2].token, fp[2].label, fp[2].parts.map(p => p.token), fp[2].asText],
    [3, 'fisk+pinne', 'fiskpinne', ['fisk', 'pinne'], false]);
  check('compound: each part is its BCI word', fp[2].parts.map(p => head(p.ids[p.pick])), ['fisk', 'pinne']);
  const ds = parse('dum+skalle')[0];
  check('compound: "dum+skalle"', [ds.label, ds.parts.map(p => head(p.ids[p.pick]))], ['dumskalle', ['dum', 'skalle']]);
  // another symbol chosen for a part stays while writing on
  const fisk = parse('fisk+pinne')[0];
  fisk.parts[0].pick = fisk.parts[0].ids.length - 1; fisk.manual = true;
  const chosen = fisk.parts[0].ids[fisk.parts[0].pick];
  check('compound: a part\'s chosen symbol stays while writing on', parse('fisk+pinne och mer')[0].parts[0].ids[parse('fisk+pinne och mer')[0].parts[0].pick], chosen);
  check('compound: a part BCI does not have makes the word text', parse('fisk+xyzzy')[0].asText, true);
  check('compound: not while the second part is still being written', !!parse('fisk+')[0].parts, false);

  // drawn side by side, a quarter square apart, without the parts' indicators
  const sg = vm.createContext({ console, window: {} });
  vm.runInContext(read('js/shared/bliss-grammar.js'), sg);
  // a stand-in for the engine's measure: every element is one half-unit wide from its x
  vm.runInContext(`var blissSVG = (sym) => { const xs = sym.e.map(e => e[4]); const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1;
      return '<svg viewBox="' + (x0 * 100) + ' 0 ' + ((x1 - x0) * 100) + ' 100">'; };` +
    read('js/shared/skriv-glosor.js').replace(/^const SkrivGlosor/m, 'var SkrivGlosor'), sg);
  const syms = { 1: { id: 1, e: [['H', 1, 1, 0, 0, 8, 0, 0, '', 0, 4], ['H', 1, 1, 0, 3, 8, 0, 0, '', 0, 4]] },
                 2: { id: 2, e: [['H', 1, 1, 0, 0, 8, 0, 0, '', 0, 4], ['V', 5, 1, 0, 0, 4, 27, 5, '', 0, 4]] } };   // V5 at y 4 = the action indicator
  const els = sg.SkrivGlosor.compoundEls({ parts: [{ ids: [1], pick: 0 }, { ids: [2], pick: 0 }] }, (id) => syms[id], '');
  check('compound: the second part starts a quarter square (2 half-units) after the first, its indicator left out',
    els.map(e => e[0] + e[4]), ['H0', 'H3', 'H6']);
  // written straight into Bildspel, Gravyrkort or Almanacka (blisstext.js)
  const bctx = bt('sv');
  const st = { text: 'en dum+skalle', words: [] }; bctx.BT.parse(st);
  const d2 = st.words.filter(w => !w.punct);
  check('compound: in Bildspel too', [d2.length, d2[1].label, d2[1].parts.map(p => bctx.SkrivGlosor.headOf(p.ids[p.pick]))], [2, 'dumskalle', ['dum', 'skalle']]);

  // a fixed exception (2026-11-19): "Blisshuset" is the house symbol + the Bliss symbol, "Blisshuset" under it
  for (const text of ['Vi är på blisshuset.', 'Blisshuset']) {
    const b = parse(text).find(w => /blisshuset/i.test(w.token));
    check(`Blisshuset: "${text}" in Skriv`, [b.asText, b.parts.map(p => head(p.ids[p.pick])), b.ids, b.label], [false, ['hus', 'bliss'], [14905, 23031], 'Blisshuset']);
  }
  const bh = { text: 'blisshuset', words: [] }; bctx.BT.parse(bh);
  check('Blisshuset: in Bildspel too', [bh.words[0].ids, bh.words[0].label], [[14905, 23031], 'Blisshuset']);
  check('Blisshuset: only that word', [parse('blisshus')[0].asText, !!parse('blisshus')[0].parts], [true, false]);

  // a symbol code whose name is more than one word stays in the text: its form is kept while more is written (2026-12-25)
  const kc = { text: '#16495 #16495', words: [] }; bctx.BT.parse(kc);
  kc.words[1].ind = bctx.BT.indToggle(kc.words[1].ind, 'plural'); kc.words[1].manual = true;
  kc.text += ' hem'; bctx.BT.parse(kc);
  check('a symbol code keeps its form when more is written: Bildspel', kc.words.map(w => [w.ids[w.pick], w.ind]), [[16495, ''], [16495, 'plural'], [14885, '']]);
  const ap = read('js/editor/app.js');
  const ks = vm.createContext({}); vm.runInContext('var W = [];' + ap.slice(ap.indexOf('function wKeepCode'), ap.indexOf('const W_PUNCT')), ks);
  check('a symbol code keeps its form when more is written: Skriv',
    [vm.runInContext(`(() => { const old = [{ code: 7, ind: '', label: 'a' }, { code: 7, ind: 'plural', label: 'b', manual: true }];
        for (let i = 0; i < 3; i++) W.push(wKeepCode({ code: 7, ind: '', label: 'x' }, old)); return JSON.stringify(W.map(w => [w.ind, w.label])); })()`, ks),
     /W\.push\(wKeepCode\(\{ token: gw, code: sym\.id,/.test(ap)],
    ['[["","a"],["plural","b"],["","x"]]', true]);
}

/* ---------- 10b. light to run (2026-11-26): the tools load what they use ---------- */
{
  const load = (f) => { const c = vm.createContext({}); vm.runInContext(read(f).replace(/^const (BLISS_GLOSSES|GLOSS_LANGS)\b/gm, 'var $1'), c); return c; };
  const all = load('js/data/glosses.js'), sv = load('js/data/glosses-sv.js');
  check('glosses-sv.js is the Swedish of glosses.js (node tools/glosor-sv.js)',
    [JSON.stringify(sv.BLISS_GLOSSES.sv) === JSON.stringify(all.BLISS_GLOSSES.sv), Object.keys(sv.BLISS_GLOSSES), sv.GLOSS_LANGS], [true, ['sv'], [['sv', 'Svenska']]]);
  const full = ['index.html', 'bildspel.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'almanacka.html']
    .filter(f => read(f).includes('src="js/data/glosses.js"'));
  check('only Skriv/Editera loads every language\'s glosses; the other tools only Swedish', full, ['index.html']);
  check('the Swedish glosses are kept for offline use', /'js\/data\/glosses-sv\.js'/.test(read('sw.js')), true);
  // drawing a symbol measures it once: no svg added to and removed from the page for each one
  const eng = read('js/engine/bliss-engine.js');
  // 2026-12-04: the engine itself is the approved original again; the guard outside it keeps its drawings
  check('a drawn symbol is kept, outside the engine', /kept\.get\(key\)/.test(read('js/shared/motorvakt.js')), true);
  check('Skriv reads the text once per moment while typing', /addEventListener\('input', wParseSoon\)/.test(read('js/editor/app.js')), true);
}

/* ---------- 10c. Skriv: words without a symbol are marked in the text field (2026-11-26) ---------- */
{
  const html = read('index.html'), app = read('js/editor/app.js');
  check('Skriv: the text field has a layer behind it for the marks, shown only once it is in place',
    [/<div id="wInBox"><div id="wInMarks" aria-hidden="true"><\/div><textarea id="wInput"/.test(html),
     /#wInBox\.marked #wInput\{color:transparent;caret-color:var\(--ink\)/.test(html), /\$\('wInBox'\)\.classList\.add\('marked'\)/.test(app)],
    [true, true, true]);
  check('Skriv: the words without a symbol can be gone through, with buttons and F4 / Shift+F4',
    [/<div id="wNoSymBar"[^>]*hidden>/.test(html), /\{ id: 'wNoSymNext', b: '[\d,]+', key: 'F4'/.test(read('js/shared/styrning.js')),
     /\{ id: 'wNoSymPrev', b: '[\d,]+', key: 'Shift\+F4'/.test(read('js/shared/styrning.js')), /\{ id: 'wNoSymNext' \}, \{ id: 'wNoSymPrev' \}/.test(app)],
    [true, true, true, true]);
  const f = vm.createContext({});
  vm.runInContext(app.slice(app.indexOf('const wNoSym'), app.indexOf('\n', app.indexOf('const wNoSym'))) + ';this.f = wNoSym;', f);
  check('Skriv: a word with no symbol, or only a guess, is marked; a chosen text form, a symbol, a left-out word or a full stop is not',
    [f.f({ asText: true, ids: [] }), f.f({ asText: true, ids: [1], fuzzy: true }), f.f({ asText: true, ids: [1], guess: true }),
     f.f({ asText: true, ids: [1] }), f.f({ asText: false, ids: [1] }), f.f({ asText: true, ids: [], skip: true }), f.f({ punct: true, asText: true, ids: [] })],
    [true, true, true, false, false, false, false]);
}

/* ---------- 10d. Skriv: PDF and Word as A4 pages (2026-11-26) ---------- */
{
  const app = read('js/editor/app.js');
  check('Skriv: PDF and Word are A4 pages, lines wrap to the page and are not split',
    [/const A4 = \{ w: 210, h: 297, m: 18 \}/.test(app), /@page\{size:A4;margin:\$\{A4\.m\}mm\}/.test(app),
     /\.line\{break-inside:avoid;page-break-inside:avoid/.test(app), /@page WordSection1\{size:\$\{pt\(A4\.w\)\} \$\{pt\(A4\.h\)\}/.test(app),
     /p\.line\{margin:0 0 6pt 0;page-break-inside:avoid\}/.test(app), /wLines\(Math\.max\(8, cw \/ unit - 1\.6\), opts\)/.test(app)],
    [true, true, true, true, true, true]);
  check('Skriv: the symbols\' and the words\' size are chosen before printing or saving Word, and kept',
    [/\$\('wDoc'\)\.onclick = \(\) => wPageDlg\('word'\)/.test(app), /\$\('wPrint'\)\.onclick = \(\) => wPageDlg\('print'\)/.test(app),
     /localStorage\.setItem\('wb-skriv-sida'/.test(app), /<dialog id="pageDlg"/.test(read('index.html'))],
    [true, true, true, true]);
}

/* ---------- 10e. read aloud what the mouse points at, in every part (hovertal.js, 2026-11-26) ---------- */
{
  const pages = ['start.html', 'index.html', 'bildspel.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'almanacka.html', 'installningar.html'];
  check('Läs vid muspekare: every part loads hovertal.js right after speak.js',
    pages.filter(f => !/<script src="js\/shared\/speak\.js"><\/script>\n<script src="js\/shared\/hovertal\.js"><\/script>/.test(read(f))), []);
  check('Läs vid muspekare: kept for offline use', /'js\/shared\/hovertal\.js'/.test(read('sw.js')), true);
  // one setting for all parts, in the shared steering settings
  const st = vm.createContext({ localStorage: { getItem: () => null, setItem() {} } });
  vm.runInContext(globalize(read('js/shared/styrning.js'), ['wbStyr']), st);
  check('Läs vid muspekare: one shared setting, off unless turned on',
    [st.wbStyr.clean({}).hover, st.wbStyr.clean({ hover: true }).hover, st.wbStyr.clean({ hover: 'yes' }).hover], [false, true, false]);
  // what is said: no pictographs or arrows, one line
  const hv = vm.createContext({ document: { addEventListener() {}, readyState: 'complete' } });
  vm.runInContext(read('js/shared/hovertal.js') + ';this.H = wbHover;', hv);
  const hvSrc = read('js/shared/hovertal.js');
  check('Läs vid muspekare: a square icon button with a tip, no words or Bliss symbols on it',
    [/btn\.innerHTML = ICON;/.test(hvSrc), /wbIcons\.svg\('23593,16728'\)/.test(hvSrc), /class="lbl"/.test(hvSrc), /content:attr\(data-tip\)/.test(hvSrc),
     /btn\.setAttribute\('aria-label', tr\('Read on mouse-over', 'Läs vid muspekare'\)\)/.test(hvSrc)],
    [true, false, false, true, true]);
  // open, save and save as: the standard icons, beside their words (2026-12-04)
  const ik = vm.createContext({});
  vm.runInContext(read('js/shared/ikoner.js').replace('const wbIcons', 'var wbIcons'), ik);
  check('Standardikoner: open, save and save as are drawn; Bliss ids still go to the engine',
    [/<svg viewBox="0 0 24 24"/.test(ik.wbIcons.svg('std:open')), /<path/.test(ik.wbIcons.svg('std:save')), /<path/.test(ik.wbIcons.svg('std:saveas')), ik.wbIcons.svg('std:nope')],
    [true, true, true, '']);
  check('Standardikoner: the file buttons use them in Bildspel, Skriv/Editera and Almanacka',
    [/id="btnOpen" class="tb"><span class="bi" data-bliss="std:open">/.test(read('bildspel.html')), /id="btnSaveAs" class="tb"><span class="bi" data-bliss="std:saveas">/.test(read('bildspel.html')),
     /'#wOpenDoc': 'std:open', '#wSaveDoc': 'std:save'/.test(read('js/editor/ikoner.js')), /'#btnSaveFile': 'std:save'/.test(read('almanacka.html'))],
    [true, true, true, true]);
  // Bildspel (2026-12-07): a plus for a new slide, standard copy and delete, a big house on Start
  const bsp = read('bildspel.html');
  check('Bildspel: Ny sida is a plus with its name, Kopiera and Ta bort have the standard icons',
    [/<button id="btnAdd" class="tb wide" aria-label="Ny sida" data-en-aria="New slide"><span class="bi" data-bliss="std:plus"><\/span><\/button>/.test(bsp),
     /id="btnDup" class="tb"><span class="bi" data-bliss="std:copy">/.test(bsp), /id="btnDel" class="tb"><span class="bi" data-bliss="std:delete">/.test(bsp),
     ['plus', 'copy', 'delete'].every(n => /<path/.test(ik.wbIcons.svg('std:' + n)))], [true, true, true, true]);
  check('Start: the house is a big icon in every part, and Skriv\'s translation keeps it',
    ['index.html', 'bildspel.html', 'gissa.html', 'memory.html', 'svara.html', 'former.html', 'gravyr.html', 'almanacka.html', 'installningar.html']
      .filter(f => !/class="(bIcon )?homeIco" aria-hidden="true"><svg/.test(read(f))), []);
  check('Start: Skriv translates only the word', /\['#homeLink', 'Start'\]/.test(read('js/editor/i18n.js')), true);
  // the step-by-step key (2026-12-09): + by default, chosen on the Styrning page, $ still works
  let stepStore = null;
  const stx = vm.createContext({ localStorage: { getItem: () => stepStore, setItem: (k, v) => { stepStore = v; } } });
  vm.runInContext(globalize(read('js/shared/styrning.js'), ['wbStyr']), stx);
  const SY = stx.wbStyr;
  const st1 = [SY.clean({}).step, SY.clean({ step: '<' }).step, SY.clean({ step: '§' }).step, SY.keyLabel('$ C'), SY.reserved('+')];
  SY.save(Object.assign({}, SY.settings, { step: '-' }));
  check('Kortkommandon: the step key is + unless another is chosen, and every list shows the chosen one',
    [...st1, SY.keyLabel('$ S'), SY.reserved('-')], ['+', '<', '+', '+ C', true, '- S', true]);
  check('Kortkommandon: the step key or $ starts a step, and the help shows the chosen key',
    [/if \(ev\.key === P\(\) \|\| ev\.key === '\$'\)/.test(read('js/shared/shortcuts.js')), /class="stepKey"/.test(read('js/editor/i18n.js')),
     /id="stepBtns" class="seg"/.test(read('installningar.html'))], [true, true, true]);
  // Gravyrkort (2026-12-10): text from Skriv shrinks until it fits the tag; a height set by hand is not touched
  const grv = read('gravyr.html');
  check('Gravyrkort: text from Skriv is made to fit the tag, and says so',
    [/if \(fromSkriv && chosen\.length\) \{\s*const r = fitToTag\(\);/.test(grv), /function fitToTag\(\)/.test(grv), /<div id="fitNote" role="status" hidden><\/div>/.test(grv)],
    [true, true, true]);
  // Allmänna arvsfonden on the start page (2026-12-10): the logo for light and for dark, kept offline
  const stp = read('start.html');
  check('Start: Med stöd från Allmänna arvsfonden, light and dark, kept offline; link to bliss.furuboda.se',
    [/<img class="pos" src="img\/arvsfonden-positiv\.png"[^>]*alt="Med stöd från Allmänna arvsfonden">/.test(stp), /<img class="neg" src="img\/arvsfonden-negativ\.png"/.test(stp),
     /'img\/arvsfonden-positiv\.png', 'img\/arvsfonden-negativ\.png'/.test(read('sw.js')), fs.existsSync(path.join(WB, 'img/arvsfonden-positiv.png')),
     /<a href="https:\/\/bliss\.furuboda\.se">bliss\.furuboda\.se<\/a>/.test(stp)],
    [true, true, true, true, true]);
  // Bildspel (2026-12-10): "Klistra in bild" reads a picture from the clipboard; Ctrl+V still works
  const bsPaste = read('bildspel.html');
  check('Bildspel: a Paste button (picture or text) under the slide and on an empty slide, with the keys as the way back',
    [/<div id="stageBar">[\s\S]*?<button id="btnPaste" class="tb"[^>]*><span class="bi" data-bliss="std:paste">[\s\S]*?<\/div>/.test(bsPaste) && !/<div id="controls">[\s\S]*?id="btnPaste"[\s\S]*?id="dirRow"/.test(bsPaste)
       && /<button id="ctaPaste" class="tb cta"/.test(bsPaste) && /\$\('ctaPaste'\)\.onclick = pasteClip;/.test(bsPaste), /\$\('btnPaste'\)\.onclick = pasteClip;/.test(bsPaste) && /function pasteText\(t\)/.test(bsPaste),
     /navigator\.clipboard\.read\(\)/.test(bsPaste), /window\.addEventListener\('paste'/.test(bsPaste), /paste: '<path/.test(read('js/shared/ikoner.js'))],
    [true, true, true, true, true]);
  check('Läs vid muspekare: says the words, not the pictures', hv.H.clean('🔊 Läs  upp\n◀ Förra  ↓'), 'Läs upp Förra');
  // the parts' own switches from before are the shared one now
  check('Läs vid muspekare: Almanacka and Formfamiljer use the shared switch',
    [/id="hoverToggle"/.test(read('almanacka.html')), /wbHover\.say/.test(read('almanacka.html')), /wbHover\.set\(\$\('speakHover'\)\.checked\)/.test(read('former.html')),
     /id="optHover"/.test(read('installningar.html'))],
    [false, true, true, true]);
}

/* ---------- 10f. the window keeps the size Windows docked it to (2026-11-26) ---------- */
{
  const w = read('js/shared/window.js');
  check('window: the chosen size is set once when the app starts, not on every change of part, and never over a docked window',
    [/sessionStorage\.getItem\('wb-fonster-satt'\)/.test(w), /if \(first && own\(\) && st\.chosen && !st\.manual\)/.test(w),
     /st\.manual = true; save\(\); mark\(\);/.test(w), /Object\.assign\(st, patch, \{ chosen: true, manual: false \}\)/.test(w),
     /if \(own\(\) && st\.chosen\) \{ if \(document\.readyState/.test(w)],
    [true, true, true, true, false]);
}

/* ---------- 10g. Skriv and Editera in the shared look (design step 2a, 2026-11-26) ---------- */
{
  const html = read('index.html'), i18n = read('js/editor/i18n.js'), app = read('js/editor/app.js');
  // the buttons of a named group, in order: from the group's id to the next group or the end of its row
  const groupOf = (id) => {
    const a = html.indexOf(`id="${id}"`);
    if (a < 0) return null;
    const ends = ['class="tGroup"', 'id="wHint"', 'id="hint"', 'id="edStdBadge"'].map(t => html.indexOf(t, a + 1)).filter(i => i > 0);
    const part = html.slice(a, Math.min(...ends));
    return { head: html.slice(html.lastIndexOf('<', a), html.indexOf('>', a) + 1), btns: [...part.matchAll(/<button id="([^"]+)"/g)].map(m => m[1]) };
  };
  const groups = { wgDoc: ['wOpenDoc', 'wSaveDoc'], wgShare: ['wPrint', 'wDoc', 'wPNG', 'wSVG', 'wClip'], wgSend: ['wToShow', 'wToTag'],
    edgSym: ['btnNewSym', 'btnAddToList', 'btnAddToListB', 'btnSaveAsNew'], edgEdit: ['btnRotate', 'btnDelete', 'btnDup', 'btnUndo'],
    edgExport: ['btnExportSVG', 'btnExportPNG', 'btnCopyClip', 'btnGravyr'] };
  check('design 2a: the tools are in named groups — Dokument · Dela · Skicka till, Symbol / Redigera / Export',
    Object.fromEntries(Object.keys(groups).map(g => [g, groupOf(g) && groupOf(g).btns])), groups);
  check('design 2a: every group is a group with a name for a screen reader, and a small name that shows',
    Object.keys(groups).filter(g => { const h = groupOf(g).head; return !/role="group"/.test(h) || !/aria-label="[^"]+"/.test(h) || !html.includes(`<span class="tLbl" id="${g}L" aria-hidden="true">`); }), []);
  check('design 2a: the groups\' names are in Swedish too, shown and read',
    [['wgDocL', 'Dokument'], ['wgShareL', 'Dela'], ['wgSendL', 'Skicka till'], ['edgSymL', 'Symbol'], ['edgEditL', 'Redigera'], ['edgExportL', 'Export']]
      .filter(([id, sv]) => !i18n.includes(`['#${id}', '${sv}']`) || !new RegExp(`\\['${id.slice(0, -1)}', '[^']+', '${sv}'\\]`).test(i18n)), []);
  // Skriv: the header toggles are one row of choices; Diktera and Läs upp are the main actions, the rest quiet
  const seg = html.slice(html.indexOf('<span id="wtSeg"'), html.indexOf('</span>', html.indexOf('<span id="wtSeg"')));
  check('design 2a: Lista, Ordval and Böjning are one .seg group, pressed = shown',
    [/class="seg" role="group" aria-label="Show"/.test(seg), [...seg.matchAll(/<button id="(\w+)"[^>]*aria-pressed="true"/g)].map(m => m[1]),
     /\.wToggle:not\(\.on\)\{opacity/.test(html)],
    [true, ['wtList', 'wtChips', 'wtChooser'], false]);
  const cls = (id) => ((html.match(new RegExp(`<button id="${id}"[^>]*?class="([^"]*)"`)) || [])[1] || '');
  check('design 2a: beside the text, Diktera and Läs upp stand out and Formfamiljer, Rensa and ⚙ are quiet',
    [['wMic', 'wSpeak'].map(cls), ['wFam', 'wClear', 'wSettings', 'wHelp'].map(cls),
     /<div id="wInActs">/.test(html), /tr\('Dictate', 'Diktera'\)/.test(app)],
    [['wMain', 'wMain'], ['quiet', 'quiet', 'quiet', 'quiet'], true, true]);
  // Editera: the save is the one primary action above the canvas
  const ed = html.slice(html.indexOf('<section id="editor"'), html.indexOf('</section>', html.indexOf('<section id="editor"')));
  check('design 2a: in Editera the save is the one primary button (its twin for list B shows only instead of it)',
    [...ed.matchAll(/<button id="(\w+)" class="primary"/g)].map(m => m[1]), ['btnAddToList', 'btnAddToListB']);
  // nothing lost: every id, once
  const ids = ['wtList', 'wtChips', 'wtChooser', 'btnWrite', 'btnSettings', 'btnHelp', 'wMic', 'wAI', 'wSpeak', 'wFam', 'wClear', 'wSettings', 'wHelp',
    'wNoSymBar', 'wNoSymPrev', 'wNoSymNext', 'wChips', 'gloss', 'symId', 'wclass', 'edBackWrite', 'edStdBadge', 'hint', 'wHint']
    .concat(...Object.values(groups));
  check('design 2a: every button and field keeps its id, once', ids.filter(id => html.split(`id="${id}"`).length !== 2), []);
}

/* ---------- 10c. the Bliss engine is locked (2026-12-04): unchanged, undistorted ---------- */
{
  const crypto = require('crypto'), ROOT = path.join(__dirname, '..');
  const lock = JSON.parse(read('js/engine/bliss-motor.lock.json'));
  const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(WB, f))).digest('hex');
  check('the engine and the BCI-AV symbols are the approved originals, byte for byte',
    Object.entries(lock.files).map(([f, h]) => [f, sha(f) === h]), Object.keys(lock.files).map(f => [f, true]));
  check('the lock approves the same originals as Bliss-glosor', [lock.files['js/engine/bliss-engine.js'], lock.files['js/engine/bliss-shapes.js']],
    ['ed58e7e50d3361ef959464a10f155b877d1cf426d2ca65b20f683496bbc8bcc7', '991559de0de0a1b37ba8e3f942ce8057a46299de148888e8e68943895a7dbd7c']);
  const las = require(path.join(ROOT, 'tools', 'motorlas.js')).run(false);
  check('every page loads the engine, the guard and the symbols with the right integrity (node tools/motorlas.js)', las.problems, []);
  // the guard: the same picture as the engine, kept; and nothing can replace the engine afterwards
  const ctx = vm.createContext({ console, document: undefined });
  let drawn = 0;
  vm.runInContext(`class BlissCanvas {} ; const BLISS_SHAPES = { A1() {} };
    function renderBliss() {} function blissSVG(sym, opts) { drawn(); return '<svg>' + sym.e.length + (opts.unit || '') + '</svg>'; }`, ctx);
  ctx.drawn = () => drawn++;
  vm.runInContext(read('js/shared/motorvakt.js'), ctx);
  const one = vm.runInContext(`[blissSVG({ e: [['A', 1]] }, { unit: 3 }), blissSVG({ e: [['A', 1]] }, { unit: 3 }), blissSVG({ e: [['Z', 1]] }), blissSVG({ e: [['Z', 1]] })]`, ctx);
  const locked = vm.runInContext(`(() => { const was = blissSVG; try { blissSVG = () => 'fake'; } catch (_) {} try { BLISS_SHAPES.A1 = null; } catch (_) {}
    try { BlissCanvas.prototype.ElementA1 = null; } catch (_) {} return [blissSVG === was, typeof BLISS_SHAPES.A1, BlissCanvas.prototype.ElementA1 === undefined]; })()`, ctx);
  check('the guard draws a symbol once and keeps it; letters are drawn each time', [one, drawn], [['<svg>13</svg>', '<svg>13</svg>', '<svg>1</svg>', '<svg>1</svg>'], 3]);
  check('nothing on the page can replace or change the engine', locked, [true, 'function', true]);
  check('the guard is kept for offline use, code owners guard the engine', [/'js\/shared\/motorvakt\.js'/.test(read('sw.js')),
    /workbench\/js\/engine\//.test(fs.readFileSync(path.join(ROOT, '.github', 'CODEOWNERS'), 'utf8'))], [true, true]);
  const pub = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8');
  check('nothing is published when the lock does not hold', /node tools\/motorlas\.js --check[\s\S]*upload-pages-artifact/.test(pub), true);
}

/* ---------- 11. a BlissOnline PDF into Skriv (2026-11-26): a page made here, its text read back ---------- */
const asyncChecks = (async () => {
  const zlib = require('zlib');
  const ctx = vm.createContext({ console, DecompressionStream, Response, Blob, Uint8Array, TextDecoder });
  for (const f of ['js/shared/pdf-vektor.js', 'js/shared/blissonline.js', 'js/data/blissonline-glyfer.js'])
    vm.runInContext(globalize(read(f), ['wbPdf', 'wbBlissOnline', 'WB_BO_GLYPHS']), ctx);
  // a row as BlissOnline draws it: a white band, white Bliss boxes (20 units high), each word's
  // letters as one filled shape, and after a word its symbol — lines and a filled dot, above
  const u = 2.6, rowTop = 780, cellTop = rowTop - 2, baseline = cellTop - 20 * u - 6;
  const f2 = (v) => v.toFixed(2);
  // (drawn from the table's 16-point outlines: letters with few corners, so the drawing stays true to them;
  // I, O and ! come from the font, not from a sample)
  const words = ['Ingrid', 'såg', 'IDA:', 'Ola!', 'lika', 'för att'];
  let c = `1 1 1 rg 36 ${f2(baseline - 6)} 523 ${f2(rowTop - baseline + 6)} re f\n`;
  let x = 40;
  for (const word of words) {
    c += `1 1 1 rg ${f2(x)} ${f2(cellTop - 20 * u)} ${f2(8 * u)} ${f2(20 * u)} re f\n0 0 0 rg\n`;
    let lx = x;
    for (const ch of word) {
      if (ch === ' ') { lx += 0.95 * u; continue; }
      const shape = ctx.WB_BO_GLYPHS[ch][0];
      for (const o of shape) c += o.map(([px, py], i) => `${f2(lx + px * u)} ${f2(baseline + py * u)} ${i ? 'l' : 'm'}`).join('\n') + '\nh\n';
      lx += Math.max(...shape.flat().map(p => p[0])) * u + 0.6;
    }
    c += 'f\n';
    // the symbol: a square (lines) with a filled dot in it — not read, never taken for a word
    c += `0 0 0 RG 0.87 w ${f2(x)} ${f2(cellTop - 16 * u)} m ${f2(x + 8 * u)} ${f2(cellTop - 16 * u)} l ${f2(x + 8 * u)} ${f2(cellTop - 8 * u)} l ${f2(x)} ${f2(cellTop - 8 * u)} l h S\n`;
    c += `0 0 0 rg ${f2(x + 4 * u)} ${f2(cellTop - 12 * u)} 0.6 0.6 re f\n`;
    x = Math.max(lx, x + 8 * u) + 3 * u;
  }
  const body = zlib.deflateSync(Buffer.from(c, 'latin1'));
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << >> >>'];
  let pdf = '%PDF-1.4\n';
  objs.forEach((o, i) => { pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const pdfBytes = Buffer.concat([Buffer.from(pdf + `4 0 obj\n<< /Length ${body.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'), body,
    Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1')]);
  ctx.bytes = new Uint8Array(pdfBytes);
  const pages = await vm.runInContext('wbPdf.read(bytes)', ctx);
  check('BlissOnline: the PDF is read — its lines and its filled shapes', [pages.length, pages[0].items.some(i => i.paint === 'stroke'), pages[0].items.some(i => i.paint === 'fill')], [1, true, true]);
  ctx.pages = pages;
  const lay = vm.runInContext('wbBlissOnline.layout(pages)', ctx);
  check('BlissOnline: the words are read from their letter shapes (the symbols are not words)',
    [lay.rows.length, lay.rows[0].words.map(w => w.text), lay.rows[0].words.reduce((n, w) => n + w.unknown, 0)], [1, words, 0]);
  // letters no sample had come from Arial itself
  check('BlissOnline: capitals, w and signs from the font', ['A', 'W', 'w', '!', '(', 'Ä', 'Q'].filter(ch => !ctx.WB_BO_GLYPHS[ch]), []);
  // l and I are all but the same bar in Arial: the word around them decides
  const L = (w, start) => ctx.wbBlissOnline.settleLI(w.replace(/#/g, '\u0001'), start);
  check('BlissOnline: l or I by the word around it',
    [L('#ngrid', false), L('#ika', false), L('#KEA', false), L('#ika', true), L('Wi#a', false), L('i#', false)],
    ['Ingrid', 'lika', 'IKEA', 'Iika', 'Wila', 'il']);
  // Skriv opens a PDF with Open…; its own symbols are used, and everything is kept offline
  const app = read('js/editor/app.js'), idx = read('index.html'), sw = read('sw.js');
  check('BlissOnline: Skriv opens PDFs — the text, with its own symbols — and the scripts are in the page and offline',
    [/if \(wIsPdf\(f\)\) \{ await wImportPdf\(f\); return; \}/.test(app), /wbBlissMatch|bliss-match/.test(app + idx + sw),
     ['js/shared/pdf-vektor.js', 'js/shared/blissonline.js', 'js/data/blissonline-glyfer.js'].filter(f => !idx.includes(`src="${f}"`) || !sw.includes(`'${f}'`))],
    [true, false, []]);
  // dragged in (2026-11-26): files only, while writing, PDF or .wbd — before the browser can open them itself
  check('BlissOnline: a PDF or .wbd dragged into Skriv opens there',
    [/const wFileDrop = \(ev\) => wHasFiles\(ev\) && document\.body\.classList\.contains\('writing'\)/.test(app),
     /document\.addEventListener\('drop', \(ev\) => \{\s*if \(!wFileDrop\(ev\)\) return;\s*ev\.preventDefault\(\); ev\.stopPropagation\(\);/.test(app),
     /if \(wIsPdf\(f\)\) wImportPdf\(f\); else f\.text\(\)\.then\(wApplyDoc\);/.test(app), /#writeView\.fileOver::after\{content:attr\(data-drop\)/.test(idx)],
    [true, true, true, true]);
})().catch(e => { fail++; console.log('✗ BlissOnline: ' + (e && e.stack || e)); });

/* ---------- 10g. the new look, step 2d (2026-11-26): Gravyrkort, Almanacka, Start, Inställningar ---------- */
{
  // Gravyrkort: the panel folds in parts that are remembered; every slider has − and +; one main action, always in view
  const g = read('gravyr.html');
  // 2026-12-10: the parts are tabs (js/shared/flikar.js) — one at a time, the chosen one remembered
  const secs = [...g.matchAll(/<div id="(\w+)" class="tabPanel" role="tabpanel"/g)].map(m => m[1]);
  check('Gravyrkort: the settings in four tabs, remembered; the background on the Kort tab',
    [secs, /const sideTabs = wbTabs\(\$\('sideTabs'\), \{ key: 'wb-gravyr-tab' \}\);/.test(g), /<script src="js\/shared\/flikar\.js"><\/script>/.test(g),
     g.indexOf('id="secBg"') > g.indexOf('id="secCard"') && g.indexOf('id="secBg"') < g.indexOf('id="secHoles"'), /<details class="sec"/.test(g)],
    [['secText', 'secSym', 'secCard', 'secHoles'], true, true, true, false]);
  const ranges = [...g.matchAll(/<input id="(\w+)" type="range"/g)].map(m => m[1]).sort();
  const steps = Object.keys(Function('return ' + g.match(/const STEPS = (\{[^}]*\})/)[1])()).sort();
  check('Gravyrkort: every slider gets a − and a + (a switch, the eyes)', [ranges.filter(id => !steps.includes(id)), steps.filter(id => !ranges.includes(id))], [[], []]);
  const exp = g.slice(g.indexOf('<div id="exportBox">'), g.indexOf('</aside>', g.indexOf('<div id="exportBox">')));
  check('Gravyrkort: the laser SVG is the one main action, outside the tabs',
    [(g.match(/class="primary"/g) || []).length, /id="btnSVG" class="primary"/.test(exp), /id="hint2"/.test(exp)], [1, true, true]);
  check('Gravyrkort: the parts are named in English too, and the search field has a name',
    [secs.every(id => new RegExp(`role="tab" aria-controls="${id}"[^>]*><span class="lbl" data-en="[^"]+">`).test(g)), /#side \[role="tab"\] \[data-en\]/.test(g), /id="search"[^>]*aria-label="Sök ord"/.test(g)],
    [true, true, true]);

  // Almanacka: the week bar, today, the quiet add button, a dialog in the middle
  const a = read('almanacka.html');
  const nav = a.slice(a.indexOf('<div id="weekNav"'), a.indexOf('</div>', a.indexOf('<div id="weekNav"')));
  check('Almanacka: the week bar keeps its buttons in order, and says the new week',
    [[...nav.matchAll(/id="(\w+)"/g)].map(m => m[1]).slice(1), /id="weekLabel" aria-live="polite"/.test(nav), /<div class="wbTitle"><h1>/.test(a)],
    [['prevWeek', 'thisWeek', 'weekLabel', 'nextWeek'], true, true]);
  check('Almanacka: today stands out, + Ny bokning is quiet, the dialog sits in the middle',
    [/\.day\.today \.dayHead\{background:var\(--accent\);color:var\(--on-accent,#fff\)/.test(a), /\.add\{[^}]*border:1\.5px dashed var\(--line\)/.test(a),
     /dialog\{margin:auto;/.test(a), /\.dlgBtns button\{min-height:var\(--target\)/.test(a)],
    [true, true, true, true]);
  check('Almanacka: in English the buttons\' names follow their titles',
    /if \(el\.hasAttribute\('aria-label'\)\) el\.setAttribute\('aria-label', el\.dataset\.enTitle\)/.test(a), true);

  // Start: one row of settings at the top right, and the part used last
  const st = read('start.html');
  const end = st.slice(st.indexOf('<div id="startEnd">'), st.indexOf('</header>'));
  check('Start: the settings are one row at the top right — Läs vid muspekare joins them',
    [/<div data-wb-end>/.test(end), ['installApp', 'btnSwitch', 'langRow'].filter(id => !end.includes(`id="${id}"`)), /id="langRow" class="seg"/.test(end),
     /<div class="wbTitle"><h1>WinBliss/.test(st), st.includes('<script src="js/shared/ikoner.js"></script>')],
    [true, [], true, true, true]);
  check('Start: a card shows when it is pointed at or reached with Tab',
    /\.card:hover,\.card:focus-visible\{/.test(st) && /\.card:focus-visible\{outline:3px solid var\(--accent\)/.test(st), true);
  // the part used last is read before window.js remembers the start page instead
  const head = st.slice(0, st.indexOf('</script>'));
  check('Start: the part used last is read before anything else',
    head.indexOf("window.wbLastPart = localStorage.getItem('wb-senast')") > 0 && head.indexOf("window.wbLastPart") < head.indexOf("sessionStorage.getItem('wb-igang')"), true);
  const wantSrc = st.match(/const want = ([^;]+);/)[1];
  const want = (last) => Function('last', 'return ' + wantSrc)(last);
  const hrefs = [...st.matchAll(/<a class="card" href="([^"]+)"/g)].map(m => m[1]);
  check('Start: the card of the part used last',
    ['index.html', 'index.html?vy=skriv', 'bildspel-ny.html', 'almanacka.html?x=1', 'gravyr.html?from=skriv', 'start.html'].map(l => hrefs.includes(want(l)) ? want(l) : null),
    ['index.html', 'index.html?vy=skriv', 'bildspel.html', 'almanacka.html', 'gravyr.html', null]);

  // Inställningar: the shared buttons, 44 px, readable while learning in dark mode
  const ins = read('installningar.html');
  check('Inställningar: 44 px buttons and rows, no white text on the pink of dark mode',
    [/main button\{min-height:var\(--target\)/.test(ins), /\.row label\{[^}]*min-height:var\(--target\)/.test(ins), /button\.learning\{[^}]*color:#fff/.test(ins),
     /details\.tool > summary\{[^}]*min-height:var\(--target\)/.test(ins)],
    [true, true, false, true]);
}

/* ---------- 11a0. Bildspel: write and click on the big slide (2026-12-25) ---------- */
{
  const page = read('bildspel.html'), from = (a, b) => page.slice(page.indexOf(a), page.indexOf(b, page.indexOf(a)));
  const c = vm.createContext({});
  vm.runInContext(`var f = { selectionStart: 0, selectionEnd: 0 }, $ = () => f, writing = true;
    var FS = 300, LINE_GAP = 140, labelFS = () => FS, BT = { labelLines: (t) => [t], textWidth: (t) => t.length * 100 }, escXml = (s) => String(s).replace(/"/g, '&quot;');
    var boxOf = (w) => w.caret ? CARET : ({ body: '', vx: 0, vy: 0, vw: 1000, vh: 1600 });\n` +
    from('const CARET', 'function boxOf').replace('const ', 'var ') + from('function gapOf', '/* show.symbols off') + from('function stageSlide', '/** What is marked'), c);
  const T = 'jag ser katt.\n\nhej', word = (t, off) => ({ token: t, ids: [1], pick: 0, ind: '', off, end: off + t.length });
  const sl = { text: T, textFit: 'fill', words: [word('jag', 0), word('ser', 4), word('katt', 8), { ...word('.', 12), punct: true }, { br: true }, { br: true }, word('hej', 15)] };
  const at = (p, q = p) => { c.f.selectionStart = p; c.f.selectionEnd = q; return c.stageSlide(sl).words.map(w => w.caret ? '|' : w.br ? '/' : w.edit ? '<' + w.token + '>' : w.token).join(' '); };
  check('Bildspel, the big slide: the caret stands between words, on an empty line and last; the word being written is letters',
    [at(4), at(0), at(5), at(7), at(13), at(14), at(18), at(0, 7)],
    ['jag | ser katt . / / hej', '| jag ser katt . / / hej', 'jag <ser> katt . / / hej', 'jag <ser> katt . / / hej', 'jag ser katt . | / / hej',
     'jag ser katt . / | / hej', 'jag ser katt . / / <hej>', 'jag ser katt . / / hej']);
  check('Bildspel, the big slide: the slide itself is not changed, an empty one keeps the caret small', [(at(0), sl.words.length), sl.words[1].edit, c.stageSlide({ text: '', words: [], textFit: 'fill' }).textFit], [7, undefined, 'show']);
  const two = [{ token: 'a', wi: 0 }, { token: 'b', wi: 1 }], wd = (ws) => c.lineOf(ws, false, 8).w;
  check('Bildspel, the big slide: the caret moves no word', wd([two[0], { caret: true }, two[1]]), wd(two));
  check('Bildspel, the big slide: a word can be pressed with the eyes too', /if \(el\.click\) el\.click\(\); else el\.dispatchEvent\(new MouseEvent\('click'/.test(read('js/shared/styrning.js')), true);
  check('Bildspel, the big slide: every word can be clicked there, and only there',
    [(c.lineOf(two, true, 8).body.match(/<rect class="wHit" data-w="\d" role="button" aria-label="[ab]"/g) || []).length, /wHit/.test(c.lineOf([{ token: 'a' }], true, 8).body),
     page.includes(`big.replace(/<rect class="[wt]Hit"[^>]*>/g, '')`)], [2, false, true]);
}

/* ---------- 11a1. Bildspel: the Bliss text is always there to read (2026-12-25) ---------- */
{
  const page = read('bildspel.html'), c = vm.createContext({});
  vm.runInContext(`var show = { symbols: true, size: 120, imgPct: 62, bg: '#ffffff', pen: 35 }, slideSize = () => [1600, 900], textK = () => 1;
    var blockOf = (s, wrap) => { const rows = Math.max(1, Math.ceil(s.len / wrap)); return { body: '<path class="bsl" stroke="none"/><path d="M0 0"/>', W: Math.min(s.len, wrap), H: rows * 1900 }; };\n` +
    page.slice(page.indexOf('function layoutOf'), page.indexOf('function slideSVG')), c);
  const lay = (o) => c.layoutOf({ words: [{}], img: 'x', imgW: 800, imgH: 500, bg: '#ffeecc', imgPct: 62, len: 9000, ...o });
  const small = lay({}), big = lay({ imgPct: 85 }), long = lay({ imgPct: 85, len: 90000 }), fill = lay({ imgPct: 85, textFit: 'fill' }), own = lay({ imgPct: 85, textBg: '#112233' });
  check('Bildspel: text that fits under the picture stays there', [small.front, small.tile, small.shrunk, small.txt.y >= small.img.y + small.img.h], [false, null, false, true]);
  check('Bildspel: under a big picture the text keeps its size and goes in front of it, on a tile',
    [big.front, big.tile, big.shrunk, big.txt.y < big.img.y + big.img.h, big.txt.y + big.txt.h, big.txt.h / big.vb.h > 0.119, big.img.h === lay({ imgPct: 85, len: 1 }).img.h],
    [true, '#ffeecc', false, true, 870, true, true]);
  check('Bildspel: … a very long one leaves some of the picture, a filling one is not smaller, an own tile stays',
    [long.txt.h, long.shrunk && Math.abs(long.vb.y + long.vb.h - long.blk.H) < 1e-6, fill.front, fill.txt.h / fill.vb.h > 0.119, own.tile], [504, true, true, true, '#112233']);
  const on = lay({ textPos: 'bottom' }), edge = c.inkBody(on, '#000');
  check('Bildspel: text straight on the picture has an edge in the opposite colour, on a tile it has not',
    [/<g stroke="#fff" stroke-width="125"/.test(edge), /fill="#fff" stroke="#fff"/.test(edge), /stroke="#fff"/.test(c.inkBody(lay({ textPos: 'bottom', textBg: '#ffffff' }), '#000'))], [true, true, false]);
  check('Bildspel: the same on the slide and in PowerPoint', [(page.match(/\$\{inkBody\(L, ink\)\}/g) || []).length, page.includes('if (L.blk && L.tile) {')], [2, true]);
}

/* ---------- 11a. Bildspel: pasted text ends with a space, the caret after it (2026-12-11) ---------- */
{
  const bp = read('bildspel.html');
  const body = bp.slice(bp.indexOf('function pasteText(t)'), bp.indexOf('async function pasteClip()'));
  const text0 = (old, t) => Function('t', 'old', 'const s = { text: old }; ' + body.match(/  s\.text = (.*);\n/)[0] + ' return s.text;')(t, old);
  check('Bildspel: pasted text gets a space after it, so typing goes straight on',
    [text0('', 'katt'), text0('hund ', 'katt'), text0('hund', 'en\nkatt'), /f\.setSelectionRange\(f\.value\.length, f\.value\.length\)/.test(body)],
    ['katt ', 'hund katt ', 'hund\nen\nkatt ', true]);
}

/* ---------- 11b. tabs instead of long scrolls (2026-12-10): js/shared/flikar.js ---------- */
{
  const fl = read('js/shared/flikar.js'), base = read('css/wb-base.css'), sw = read('sw.js');
  check('Tabs: one shared module, kept offline, and a hidden panel stays hidden over a page\'s own display',
    [/window\.wbTabs = wbTabs/.test(fl), /'js\/shared\/flikar\.js'/.test(sw), /\[role="tabpanel"\]\[hidden\]\{display:none !important\}/.test(base),
     /ArrowUp: i - 1, ArrowDown: i \+ 1/.test(fl), /ArrowLeft: i - 1, ArrowRight: i \+ 1/.test(fl), /Home: 0, End: tabs\.length - 1/.test(fl)],
    [true, true, true, true, true, true]);
  // every tab names a panel that exists and points back to it; one tab open at the start
  const tabsOf = (html) => [...html.matchAll(/<button id="(\w+)" role="tab" aria-controls="(\w+)" aria-selected="(true|false)"/g)]
    .map(([, tab, panel, sel]) => ({ tab, panel, sel, ok: new RegExp(`id="${panel}"[^>]*role="tabpanel" aria-labelledby="${tab}"`).test(html) }));
  const ins = read('installningar.html'), ix = read('index.html'), app = read('js/editor/app.js'), i18n = read('js/editor/i18n.js');
  const insTabs = tabsOf(ins), setTabs = tabsOf(ix);
  check('Styrning: five tabs down the side, the chosen one remembered',
    [insTabs.map(t => t.tab), insTabs.every(t => t.ok), insTabs.filter(t => t.sel === 'true').length,
     /role="tablist" aria-orientation="vertical"/.test(ins), /wbTabs\(\$\('setTabs'\), \{ key: 'wb-styrning-tab' \}\)/.test(ins), /src="js\/shared\/flikar\.js"/.test(ins)],
    [['tabMode', 'tabSw', 'tabEye', 'tabAids', 'tabKeys'], true, 1, true, true, true]);
  check('Styrning: the notes point to the Switches tab, not "below"',
    [/Välj nedan/.test(ins), /under ”Brytare”/.test(ins)], [false, true]);
  check('Editera/Skriv: the settings dialog in five tabs, remembered, in both languages',
    [setTabs.map(t => t.tab), setTabs.every(t => t.ok), /wbTabs\(\$\('setTabs'\), \{ key: 'wb-editor-settab' \}\)/.test(app),
     /<h3 class="dlgSec"/.test(ix.slice(ix.indexOf('id="settingsDlg"'), ix.indexOf('</dialog>', ix.indexOf('id="settingsDlg"')))),
     /#settingsDlg h3:nth-of-type/.test(i18n), ['#stIf .lbl', '#stExp .lbl', '#stWs .lbl', '#setSpeakHead', '#aboutHead'].every(k => i18n.includes(`['${k}'`)),
     /src="js\/shared\/flikar\.js"/.test(ix) && ix.indexOf('js/shared/flikar.js') < ix.indexOf('js/editor/app.js')],
    [['stIf', 'stExp', 'stWs', 'stSpeak', 'stAbout'], true, true, false, false, true, true]);
  check('Memory: the choice buttons stay big enough (44 px) though tighter',
    [Number((read('memory.html').match(/\.choice\{[^}]*min-height:(\d+)px/) || [])[1]) >= 44], [true]);
}

/* ---------- 12. the service worker: one page, one source (2026-12-09) ----------
   A page and its files come all from the network or all from the kept copy. Run with a
   pretend network and cache: fast, slow, gone, gone half-way, and a file not kept yet. */
const swChecks = (async () => {
  const src = read('sw.js').replace('const SLOW_MS = 6000;', 'const SLOW_MS = 40;');
  const handlers = {}, store = new Map();
  const res = (body) => ({ ok: true, body, clone() { return res(body); } });
  const key = (r) => (typeof r === 'string' ? r : r.url).split('?')[0];
  const cache = { match: async (r) => (store.has(key(r)) ? res(store.get(key(r))) : undefined), put: async (r, x) => { store.set(key(r), x.body); }, addAll: async () => {} };
  let net = {};
  const fetchMock = (url) => {
    const n = net[key(url)] || net['*'];
    if (n === 'gone') return Promise.reject(new TypeError('offline'));
    return new Promise(r => setTimeout(() => r(res(n.body)), n.delay || 0));
  };
  const ctx = vm.createContext({ self: { addEventListener: (t, f) => { handlers[t] = f; }, location: { origin: 'https://x' }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true }, fetch: fetchMock, URL, setTimeout, Promise, Map, TypeError });
  vm.runInContext(src, ctx);
  const get = (path, mode, page) => new Promise((ok, no) => handlers.fetch({
    request: { method: 'GET', url: 'https://x/' + path, mode }, clientId: mode === 'navigate' ? '' : page, resultingClientId: mode === 'navigate' ? page : '',
    respondWith: (p) => p.then(r => ok(r.body), no), waitUntil: () => {} }));
  store.set('https://x/a.html', 'old page'); store.set('https://x/a.js', 'old script');
  const out = [];
  net = { '*': { body: 'new' } };                                                   // a good network
  out.push(await get('a.html', 'navigate', 'p1'), await get('a.js', 'no-cors', 'p1'));
  net = { 'https://x/a.html': { body: 'new page', delay: 200 }, '*': { body: 'new' } }; // the page is slow
  out.push(await get('a.html?vy=skriv', 'navigate', 'p2'), await get('a.js', 'no-cors', 'p2'));
  net = { '*': 'gone' };                                                            // no network
  out.push(await get('a.html', 'navigate', 'p3'), await get('a.js', 'no-cors', 'p3'));
  net = { '*': { body: 'new' } };
  const p4 = await get('a.html', 'navigate', 'p4');
  net = { '*': 'gone' };                                                            // gone half-way
  out.push(p4, await get('a.js', 'no-cors', 'p4'));
  net = { '*': { body: 'brand new' } };                                             // a file not kept yet
  out.push(await get('b.js', 'no-cors', 'p1'), store.get('https://x/b.js'), store.get('https://x/a.js'));
  check('service worker: one page, one source — fast, slow, offline, offline half-way, a new file',
    out, ['new', 'new', 'old page', 'old script', 'old page', 'old script', 'new', 'old script', 'brand new', 'brand new', 'old script']);
})();

Promise.all([asyncChecks, swChecks]).then(() => {
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
});
