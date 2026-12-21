/* Kontoret — dictation: speak, and the words are written where the cursor is (2026-12-11).
   Uses the browser's own speech recognition (Chrome, Edge and Safari; not Firefox).
   Chrome and Edge send the sound to Google or Microsoft to make it text, so it
   needs the internet; Kontoret itself keeps nothing.
     ktDiktText(before, heard, sv)   what to insert: spacing, capitals and spoken
                                     punctuation ("punkt", "frågetecken", "ny rad") — pure, tested in node
     ktDikt.button(btn, getField)    a "Diktera" button: press to listen, press again to stop
     ktDikt.stop()                   stop listening
   While it listens a bar at the bottom shows what it hears, with a Stop button.
   Needs js/kt.js and js/ikoner.js; stops reading aloud (js/tal.js) while it listens. */
'use strict';

/* spoken punctuation. Only words that are seldom meant as words: "komma" is
   also a verb, so a comma is "kommatecken". */
const KT_DIKT_SAY = {
  sv: [['nytt stycke', '\n\n'], ['ny rad', '\n'], ['frågetecken', '?'], ['utropstecken', '!'], ['kommatecken', ','], ['punkt', '.'], ['kolon', ':']],
  en: [['new paragraph', '\n\n'], ['new line', '\n'], ['question mark', '?'], ['exclamation mark', '!'], ['exclamation point', '!'], ['full stop', '.'], ['period', '.'], ['comma', ','], ['colon', ':']],
};
/* The browser puts in . , ? ! on its own. They are taken away, so only the signs
   you say are written: you decide. A sign between two digits (3,5) stays.
   A capital the browser put after its own full stop becomes small again. */
function ktDiktPlain(heard) {
  return String(heard || '')
    .replace(/[.!?…]+\s+(\p{Lu})(?=\p{Ll})/gu, (m, a) => ' ' + a.toLocaleLowerCase())
    .replace(/(?<!\p{N})[.,!?;:…]+|[.,!?;:…]+(?!\p{N})/gu, ' ');
}
function ktDiktText(before, heard, sv = true) {
  let s = ' ' + ktDiktPlain(heard).replace(/\s+/g, ' ').trim() + ' ';
  for (const [w, p] of KT_DIKT_SAY[sv ? 'sv' : 'en']) {
    s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${w}(?![\\p{L}\\p{N}])`, 'giu'), ` \u0001${p === '\n' ? 'N' : p === '\n\n' ? 'P' : p} `);
  }
  // build the text: a word gets a space before it, a sign sits on the word before it
  let out = '';
  for (const t of s.split(' ').filter(Boolean)) {
    if (t[0] === '\u0001') {
      const p = t.slice(1) === 'N' ? '\n' : t.slice(1) === 'P' ? '\n\n' : t.slice(1);
      out = out.replace(/ +$/, '') + p;
    } else {
      if (out && !/\s$/.test(out)) out += ' ';
      out += t;
    }
  }
  if (!out) return '';
  // a word after text that does not end in a space or a new line gets a space first
  if (before && !/\s$/.test(before) && /^[\p{L}\p{N}]/u.test(out)) out = ' ' + out;
  // a capital at the start, and after . ! ? or a new line
  let cap = /(^\s*|[.!?]\s*|\n\s*)$/.test(before || '');
  let r = '';
  for (const c of out) {
    if (/\p{L}/u.test(c)) { r += cap ? c.toLocaleUpperCase() : c; cap = false; }
    else { if (/[.!?\n]/.test(c)) cap = true; else if (/\p{N}/u.test(c)) cap = false; r += c; }
  }
  return r;
}

const ktDikt = (() => {
  const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  let rec = null, field = null, btn = null, want = false, restarts = 0, bar = null, word = '';

  function ui(on) {
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ktDikt'; bar.hidden = true;
      bar.setAttribute('role', 'status');
      bar.innerHTML = `<span class="dot" aria-hidden="true"></span><b class="lbl"></b><span class="int"></span>` +
        `<button type="button" class="kr danger"><span class="ic">${ktIcon('stop')}</span><span class="w"></span></button>`;
      bar.querySelector('button').onclick = stop;
      document.body.appendChild(bar);
    }
    // inside an open dialog the bar must be in it, or it is hidden behind
    const home = (field && field.closest('dialog[open]')) || document.body;
    if (bar.parentNode !== home) home.appendChild(bar);
    bar.querySelector('.lbl').textContent = ktT('Jag lyssnar…', 'Listening…');
    bar.querySelector('.w').textContent = ktT('Sluta diktera', 'Stop dictating');
    bar.querySelector('.int').textContent = '';
    bar.hidden = !on;
    if (btn) {
      btn.classList.toggle('listening', on);
      btn.setAttribute('aria-pressed', String(on));
      const w = btn.querySelector('.w');
      if (w) { if (on) { word = w.textContent; w.textContent = ktT('Sluta', 'Stop'); } else if (word) w.textContent = word; }
    }
  }
  function insert(text) {
    const f = field;
    if (!f || !text.trim()) return;
    const s = f.selectionStart ?? f.value.length, e = f.selectionEnd ?? s;
    let add = ktDiktText(f.value.slice(0, s), text, ktSv());
    if (f.tagName === 'INPUT') add = add.replace(/\n+/g, ' ');
    if (f.maxLength > 0) add = add.slice(0, Math.max(0, f.maxLength - (f.value.length - (e - s))));
    if (!add) return;
    f.setRangeText(add, s, e, 'end');
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function start(f, b) {
    if (!SR) { ktToast(ktT('Diktering finns inte i den här webbläsaren. Prova Chrome, Edge eller Safari.', 'Dictation is not in this browser. Try Chrome, Edge or Safari.'), 5000); return; }
    if (!f) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { ktToast(ktT('Diktering behöver internet.', 'Dictation needs the internet.')); return; }
    if (want) stop();
    if (typeof ktTal !== 'undefined') ktTal.stop();
    field = f; btn = b; want = true; restarts = 0;
    field.focus();
    rec = new SR();
    rec.lang = ktSv() ? 'sv-SE' : 'en-GB';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) insert(r[0].transcript); else interim += r[0].transcript;
      }
      restarts = 0;
      if (bar) bar.querySelector('.int').textContent = interim;
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      want = false;
      const msg = {
        'not-allowed': ktT('Mikrofonen är inte tillåten. Tillåt den för den här sidan i webbläsaren.', 'The microphone is not allowed. Allow it for this page in the browser.'),
        'service-not-allowed': ktT('Diktering är avstängd i den här webbläsaren.', 'Dictation is turned off in this browser.'),
        'audio-capture': ktT('Ingen mikrofon hittades.', 'No microphone was found.'),
        network: ktT('Diktering behöver internet.', 'Dictation needs the internet.'),
        'language-not-supported': ktT('Webbläsaren kan inte diktera på svenska.', 'The browser cannot dictate in this language.'),
      }[e.error] || ktT('Dikteringen stannade.', 'Dictation stopped.');
      ktToast(msg, 5000);
    };
    // the browser stops after a silence; go on while the person wants it (a few times in a row at most)
    rec.onend = () => {
      if (want && restarts++ < 5) { try { rec.start(); return; } catch (_) {} }
      want = false; ui(false); btn = null; rec = null;
    };
    try { rec.start(); } catch (_) { want = false; return; }
    ui(true);
  }
  function stop() {
    want = false;
    if (rec) { try { rec.stop(); } catch (_) {} }
    ui(false); btn = null;
  }
  /* a Diktera button: getField() says where the words go */
  function button(b, getField) {
    b.addEventListener('click', () => { if (want && btn === b) stop(); else start(getField(), b); });
    if (!SR) b.title = ktT('Diktering finns inte i den här webbläsaren', 'Dictation is not in this browser');
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && want) { e.preventDefault(); stop(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && want) stop(); });
  }
  return { supported: !!SR, button, stop, listening: () => want };
})();

if (typeof module === 'object' && module.exports) module.exports = { ktDiktText };
