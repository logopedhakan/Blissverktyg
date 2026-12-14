/* Kontoret — reading aloud (2026-12-11). Uses the browser's own speech
   synthesis and the voices installed on the device (on Windows e.g.
   "Microsoft Bengt", in Edge also the natural online voices, on a Mac "Alva"),
   so it works offline wherever such a voice exists. The voice and the speed
   are chosen on the settings page and hold in every part.
     ktTal.speak(text, { onword, onend })   the whole text; onword(start, end)
                                             follows the word being read when
                                             the voice tells where it is
     ktTal.speakWords(text, { onword, onend, pause })  one word at a time, a
                                             short pause between: always marks
                                             the word, with every voice
     ktTal.button(btn, getText)             a "Läs upp" button (click again = stop)
     ktTal.hotkey(start)                    Alt+P reads or stops, in every part
   And "Läs vid muspekare" (ktHover): reads what the mouse points at, after a
   short rest. With eye control the pointer follows the eyes. Needs js/kt.js. */
'use strict';
const KT_SPEECH = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

/* the words of a text with where they are: [{ start, end, text }] — pure, tested in node */
function ktWords(text) {
  const out = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(String(text || '')))) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  return out;
}
/** the word at (or just after) a place in the text, or null */
function ktWordAt(words, i) {
  for (const w of words) if (i < w.end) return w;
  return null;
}
/** what is said: no pictures or arrows, one line */
function ktSpeakable(s) {
  return String(s || '').replace(/[\p{Extended_Pictographic}←-⇿⌀-⏿■-◿✀-➿️]/gu, ' ').replace(/\s+/g, ' ').trim();
}

const ktTal = (() => {
  const can = KT_SPEECH;
  const langOf = (l) => ((l || ktLang()) === 'sv' ? 'sv' : 'en');
  /* the voices for a language, the best first (natural/neural voices sound far better) */
  function voices(lang) {
    if (!can) return [];
    const want = langOf(lang);
    return speechSynthesis.getVoices()
      .filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(want))
      .sort((a, b) => (/natural|neural|online/i.test(b.name) - /natural|neural|online/i.test(a.name)) || (b.localService - a.localService));
  }
  function voice(lang) {
    const vs = voices(lang);
    const want = ktSettings.get()[langOf(lang) === 'sv' ? 'voiceSv' : 'voiceEn'];
    return vs.find(v => v.name === want) || vs[0] || null;
  }
  let gen = 0;                                  // a new reading makes the old one's callbacks quiet
  function utter(t, lang) {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = langOf(lang) === 'sv' ? 'sv-SE' : 'en-GB';
    const v = voice(lang);
    if (v) u.voice = v;
    u.rate = ktSettings.get().rate || 0.9;
    return u;
  }
  /* Speaks `text`. Answers false when the browser cannot speak, 'empty' when there is
     nothing to say, 'novoice' when there is no voice for the language (the default
     voice reads instead), true otherwise. */
  function speak(text, opts = {}) {
    if (!can) return false;
    stop();
    const t = String(text || '');
    if (!t.trim()) return 'empty';
    const my = ++gen;
    const u = utter(t, opts.lang);
    if (opts.onword) u.onboundary = (e) => {
      if (my !== gen || (e.name && e.name !== 'word')) return;
      const w = ktWordAt(ktWords(t), e.charIndex);
      if (w) opts.onword(w.start, w.end);
    };
    const end = () => { if (my === gen && opts.onend) opts.onend(); };
    u.onend = end; u.onerror = end;
    speechSynthesis.speak(u);
    return voice(opts.lang) ? true : 'novoice';
  }
  /* one word at a time: each word is its own utterance, so the mark is always right */
  function speakWords(text, opts = {}) {
    if (!can) return false;
    stop();
    const t = String(text || '');
    const words = ktWords(t).filter(w => ktSpeakable(w.text));
    if (!words.length) return 'empty';
    const my = ++gen;
    let i = opts.from ? Math.max(0, words.findIndex(w => w.end > opts.from)) : 0;
    const next = () => {
      if (my !== gen) return;
      if (i >= words.length) { if (opts.onend) opts.onend(); return; }
      const w = words[i++];
      if (opts.onword) opts.onword(w.start, w.end);
      const u = utter(w.text, opts.lang);
      const go = () => { if (my === gen) setTimeout(next, opts.pause ?? 250); };
      u.onend = go; u.onerror = go;
      speechSynthesis.speak(u);
    };
    next();
    return voice(opts.lang) ? true : 'novoice';
  }
  function stop() { gen++; if (can) speechSynthesis.cancel(); }
  const speaking = () => can && (speechSynthesis.speaking || speechSynthesis.pending);
  /* the message for false / 'empty' / 'novoice' */
  function problem(res) {
    if (res === false) return ktT('Den här webbläsaren kan inte läsa upp text.', 'This browser cannot read text aloud.');
    if (res === 'empty') return ktT('Det finns inget att läsa upp.', 'There is nothing to read aloud.');
    if (res === 'novoice') return ktT('Ingen svensk röst hittades. Standardrösten läser i stället.', 'No English voice was found. The default voice reads instead.');
    return '';
  }
  /* a button that reads aloud: click = read, click while reading = stop.
     A .kb button changes its picture (speaker ↔ stop) and its word. */
  function button(btn, getText, opts = {}) {
    if (!can) { btn.hidden = true; return; }
    let warned = false;
    const words = btn.querySelector('.w') || btn;
    let idleWord = words.textContent, idleIc = btn.dataset.ic;
    const done = () => {
      if (!btn.classList.contains('speaking')) return;
      btn.classList.remove('speaking'); btn.setAttribute('aria-pressed', 'false');
      words.textContent = idleWord; if (idleIc) { btn.dataset.ic = idleIc; ktIcons.fill(btn.parentElement); }
      if (opts.onend) opts.onend();
    };
    btn.addEventListener('click', () => {
      if (btn.classList.contains('speaking')) { stop(); done(); return; }
      idleWord = words.textContent; idleIc = btn.dataset.ic;
      const res = (opts.run || ((t, o) => speak(t, o)))(getText(), { onend: done, onword: opts.onword });
      if (res === false || res === 'empty') { ktToast(problem(res)); return; }
      btn.classList.add('speaking'); btn.setAttribute('aria-pressed', 'true');
      words.textContent = ktT('Stoppa', 'Stop');
      if (idleIc) { btn.dataset.ic = 'stop'; ktIcons.fill(btn.parentElement); }
      if (res === 'novoice' && !warned) { warned = true; ktToast(problem(res), 4500); }
    });
    // another reading started elsewhere: this button is no longer reading
    return { reset: done };
  }
  /* Alt+P reads or stops in every part (Option+P on a Mac, matched on the key's place) */
  function hotkey(start) {
    if (!can) return;
    document.addEventListener('keydown', (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== 'KeyP') return;
      e.preventDefault();
      if (speaking()) stop(); else start();
    });
  }
  // Chrome loads its voice list late: ask early so it is ready at the first click
  if (can) { speechSynthesis.getVoices(); speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices()); }
  return { can, voices, voice, speak, speakWords, stop, speaking, problem, button, hotkey };
})();

/* ---- "Läs vid muspekare": read what the mouse points at ----
   After a short rest (passing over things stays quiet): a button's, link's or
   setting's words (aria-label first), a picture's text, a heading. A part with
   something better to say marks the element data-hover-own and calls
   ktHover.say(text) itself. The button in the top bar is #ktHoverBtn. */
const ktHover = (() => {
  const can = KT_SPEECH;
  const on = () => can && ktSettings.get().hover;
  const WAIT = 350;
  let t = null, last = null, mine = false;
  function say(text, key, generic) {
    clearTimeout(t);
    mine = !!generic;
    if (!on()) return;
    const s = ktSpeakable(text).slice(0, 240);
    if (!s) return;
    const k = key || s;
    t = setTimeout(() => {
      if (k === last && ktTal.speaking()) return;
      last = k;
      ktTal.speak(s, { onend: () => { if (last === k) last = null; } });
    }, WAIT);
  }
  const stop = () => clearTimeout(t);
  const SEL = 'button, a[href], summary, label, [role="button"], [role="tab"], img[alt], select, input:not([type="hidden"]), h1, h2, h3, [data-speak]';
  function textOf(el) {
    const own = el.getAttribute('data-speak') || el.getAttribute('aria-label');
    if (own) return own;
    if (/^(INPUT|SELECT)$/.test(el.tagName)) {
      const lab = el.labels && el.labels[0];
      return (lab && lab.innerText) || el.placeholder || el.title || '';
    }
    if (el.tagName === 'IMG') return el.alt;
    return el.innerText || el.title || el.dataset.tip || '';
  }
  let current = null;
  function over(ev) {
    if (!on() || ev.pointerType === 'touch') return;
    const el = ev.target && ev.target.closest ? ev.target.closest(SEL) : null;
    if (el === current) return;
    current = el;
    // aria-hidden parts are skipped, unless marked data-hover-read (a picture of what the page also says in words)
    const hid = el && el.closest('[aria-hidden="true"]');
    if (!el || el.closest('[data-hover-own], [hidden]') || (hid && !hid.hasAttribute('data-hover-read'))) { if (mine) clearTimeout(t); return; }
    say(textOf(el), el, true);
  }
  function out(ev) {
    if (current && !(ev.relatedTarget && current.contains(ev.relatedTarget))) { current = null; if (mine) clearTimeout(t); }
  }
  let btn = null;
  function sync() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on()));
    btn.dataset.tip = on()
      ? ktT('Läs vid muspekare: på. Klicka för att stänga av.', 'Read on mouse-over: on. Click to turn it off.')
      : ktT('Läs vid muspekare: av. Klicka för att läsa upp det musen pekar på.', 'Read on mouse-over: off. Click to read aloud what the mouse points at.');
  }
  function set(v) {
    if (!can) return;
    ktSettings.set({ hover: !!v });
    clearTimeout(t); last = null;
    ktTal.speak(v ? ktT('Läs vid muspekare: på', 'Read on mouse-over: on') : ktT('Läs vid muspekare: av', 'Read on mouse-over: off'));
  }
  if (can && typeof document !== 'undefined') {
    document.addEventListener('pointerover', over, { passive: true });
    document.addEventListener('pointerout', out, { passive: true });
    ktSettings.onChange(() => { sync(); if (!on()) stop(); });
    const wire = () => {
      btn = document.getElementById('ktHoverBtn');
      if (!btn) return;
      btn.onclick = () => set(!on());
      sync();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  } else if (typeof document !== 'undefined') {
    const hide = () => { const b = document.getElementById('ktHoverBtn'); if (b) b.hidden = true; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hide); else hide();
  }
  return { say, stop, on, set, textOf };
})();
if (typeof module === 'object' && module.exports) module.exports = { ktWords, ktWordAt, ktSpeakable };
