/* WinBliss² — read aloud what the mouse points at, in every part (Håkan, 2026-11-26).
   "Läs vid muspekare" is one setting for all parts: wbStyr's `hover` ('wb-styrning'),
   so turning it on in one part turns it on everywhere — in other open tabs at once.
   Each part gets the same button in its top bar to turn it on and off, and the
   settings page has it under Hjälpmedel. With eye control the pointer follows the
   eyes, so it reads what the eyes rest on.
   What is read, after a short pause (passing over things stays quiet): a button's,
   link's or setting's words (its aria-label first), a picture's text, a heading.
   A part that has something better to say marks the element data-hover-own and
   calls wbHover.say(text) itself (Formfamiljer, Almanacka).
   Needs speak.js and styrning.js. */
'use strict';
const wbHover = (() => {
  const can = typeof WB_SPEECH !== 'undefined' && WB_SPEECH && typeof wbStyr !== 'undefined';
  const on = () => can && !!wbStyr.settings.hover;
  const sv = () => (typeof wbLang === 'function' ? wbLang() : (document.documentElement.lang || 'sv')) !== 'en';
  const tr = (en, s) => (sv() ? s : en);
  const WAIT = 350;

  // what is said: no pictographs or arrows ("🔊", "◀", "↓"), one line, not too long
  const clean = (s) => String(s || '')
    .replace(/[\p{Extended_Pictographic}←-⇿⌀-⏿■-◿✀-➿️]/gu, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 240);

  let t = null, last = null, mine = false;
  /** Reads `text` after the pause, once: the same thing is not read again while it is being read. */
  function say(text, key, generic) {
    clearTimeout(t);
    mine = !!generic;                  // started by the pointer below, not by the part itself
    if (!on()) return;
    const s = clean(text);
    if (!s) return;
    const k = key || s;
    t = setTimeout(() => {
      if (k === last && wbSpeaking()) return;
      last = k;
      wbSpeak(s, { onend: () => { if (last === k) last = null; } });
    }, WAIT);
  }
  const stop = () => clearTimeout(t);
  // the pointer moving on stops only what it started itself: a part's own reading
  // (a day in Almanacka) goes on while the pointer moves over the day's parts
  const stopMine = () => { if (mine) clearTimeout(t); };

  /* ---- what the pointer is over ---- */
  const SEL = 'button, a[href], summary, label, [role="button"], [role="img"][aria-label], img[alt], select, ' +
    'input:not([type="hidden"]), h1, h2, h3, [data-speak]';
  function textOf(el) {
    const own = el.getAttribute('data-speak') || el.getAttribute('aria-label');
    if (own) return own;
    if (/^(INPUT|SELECT)$/.test(el.tagName)) {
      const lab = el.labels && el.labels[0];
      return (lab && lab.innerText) || el.placeholder || el.title || '';
    }
    if (el.tagName === 'IMG') return el.alt;
    return el.innerText || el.title || '';
  }
  let current = null;
  function over(ev) {
    if (!on() || ev.pointerType === 'touch') return;
    const el = ev.target && ev.target.closest ? ev.target.closest(SEL) : null;
    if (el === current) return;
    current = el;
    if (!el || el.closest('[data-hover-own], [aria-hidden="true"], [hidden]')) { stopMine(); return; }
    say(textOf(el), el, true);
  }
  function out(ev) {
    if (current && !(ev.relatedTarget && current.contains(ev.relatedTarget))) { current = null; stopMine(); }
  }

  /* ---- the button in the top bar ----
     2026-12-04: a square button with a standard icon (a speaker and a mouse pointer) —
     no words, no Bliss symbols. What it does shows in a tip when the pointer rests
     on it or it gets keyboard focus; its name for a screen reader is the same. */
  const ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 9.5v5h3.5L11 18.5v-13L6.5 9.5z" fill="currentColor" stroke-width="1.6"/>' +       // the speaker
    '<path d="M14.5 9a4.2 4.2 0 0 1 0 6"/><path d="M17 6.5a7.6 7.6 0 0 1 2.2 4.6"/>' +               // the sound
    '<path d="M15.5 13.5l6.5 2.4-2.8 1.1 1.7 3.2-1.6.8-1.7-3.2-2.1 2z" fill="currentColor" stroke-width="1.2"/>' + // the pointer
    '</svg>';
  const CSS = '.wbHoverBtn{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;' +
    'width:var(--target,44px);height:var(--target,44px);padding:0;border:1px solid var(--line,var(--rule,#ccc));border-radius:10px;' +
    'background:var(--panel,#fff);color:var(--ink,#111);cursor:pointer}' +
    '.wbHoverBtn svg{display:block}' +
    '.wbHoverBtn:hover{border-color:var(--accent,#28558C)}' +
    '.wbHoverBtn[aria-pressed="true"]{background:var(--accent,#28558C);border-color:var(--accent,#28558C);color:var(--on-accent,#fff)}' +
    '.wbHoverBtn:focus-visible{outline:3px solid var(--accent,#28558C);outline-offset:2px}' +
    // the tip: under the button, right-aligned (the button sits at the right end), after a short rest
    '.wbHoverBtn::after{content:attr(data-tip);position:absolute;top:calc(100% + 8px);right:0;z-index:60;white-space:nowrap;' +
    'font:600 13.5px/1.3 var(--font,system-ui,sans-serif);padding:7px 11px;border-radius:9px;background:var(--ink,#1B1B1D);color:var(--bg,#fff);' +
    'box-shadow:0 4px 14px rgba(0,0,0,.25);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .12s .35s,visibility 0s .47s}' +
    '.wbHoverBtn:hover::after,.wbHoverBtn:focus-visible::after{opacity:1;visibility:visible;transition:opacity .12s .35s,visibility 0s .35s}' +
    '@media (prefers-reduced-motion: reduce){.wbHoverBtn::after{transition:none}}' +
    '@media print{.wbHoverBtn{display:none}}';
  let btn = null;
  function sync() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on()));
    btn.dataset.tip = on() ? tr('Read on mouse-over: on — click to turn it off', 'Läs vid muspekare: på — klicka för att stänga av')
                           : tr('Read on mouse-over: off — click to read aloud what the mouse points at', 'Läs vid muspekare: av — klicka för att läsa upp det musen pekar på');
  }
  /** Turns it on or off for every part. */
  function set(v) {
    if (!can) return;
    wbStyr.save(Object.assign({}, wbStyr.settings, { hover: !!v }));
    clearTimeout(t); last = null;
    wbSpeak(v ? tr('Read on mouse-over: on', 'Läs vid muspekare: på') : tr('Read on mouse-over: off', 'Läs vid muspekare: av'));
  }
  function build() {
    if (btn || !can) return;
    const head = document.querySelector('body > header');
    if (!head || head.querySelector('.wbHoverBtn')) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'wbHoverBtn'; btn.id = 'wbHoverBtn';
    btn.innerHTML = ICON;
    btn.setAttribute('aria-label', tr('Read on mouse-over', 'Läs vid muspekare'));   // on or off: aria-pressed
    btn.onclick = () => set(!on());
    // the same place in every part: the top bar's right end, before ⚙ and Help
    const end = head.querySelector('[data-wb-end]');
    const before = [...head.children].find(el => /^(btnSettings|btnHelp|btnKeys)$/.test(el.id));
    if (end) end.appendChild(btn);
    else if (before) before.before(btn);
    else if (getComputedStyle(head).display.includes('flex')) head.appendChild(btn);
    else { const row = document.createElement('div'); row.appendChild(btn); head.appendChild(row); }
    sync();
  }

  if (can) {
    document.addEventListener('pointerover', over, { passive: true });
    document.addEventListener('pointerout', out, { passive: true });
    wbStyr.onChange(() => { sync(); if (!on()) stop(); });
    // after the part has built its top bar (and window.js its buttons)
    const later = () => setTimeout(build, 0);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
  }
  return { say, stop, on, set, clean, textOf };
})();
if (typeof window !== 'undefined') window.wbHover = wbHover;
