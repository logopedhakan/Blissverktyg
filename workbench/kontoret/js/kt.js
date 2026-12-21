/* Kontoret — what every part shares (2026-12-11): the language, the person's
   settings, the top bar's own buttons, a short message at the bottom, and
   saving a file. Loaded first, after js/ikoner.js.
   The settings live in this browser ('kt-installningar') and hold in every
   part at once — open tabs too (the 'storage' event). Kontoret keeps its own
   keys (kt-…): nothing is shared with the other app on the same site. */
'use strict';

/* ---- the language: Swedish, or English when chosen (or the browser is not Swedish) ---- */
function ktLang() {
  let v = null;
  try { v = localStorage.getItem('kt-lang'); } catch (_) {}
  return v || ((navigator.language || 'sv').toLowerCase().startsWith('sv') ? 'sv' : 'en');
}
function ktSetLang(l) { try { localStorage.setItem('kt-lang', l); } catch (_) {} }
const ktSv = () => ktLang() === 'sv';
/** the Swedish or the English words */
const ktT = (sv, en) => (ktSv() ? sv : en);

/* ---- the person's settings ---- */
const KT_DEFAULTS = {
  theme: 'auto',          // auto | light | dark | contrast
  hover: false,           // read on mouse-over
  dayColors: true,        // the calendar's weekday colours (Monday green …)
  voiceSv: '', voiceEn: '', rate: 0.9,
  mode: 'standard',       // standard | brytare2 | brytare1 | oga
  stepKey: 'F7', okKey: 'F8',
  scanMs: 1500, dwellMs: 1000,
};
const ktSettings = (() => {
  const KEY = 'kt-installningar';
  const listeners = [];
  const clean = (o) => {
    const s = Object.assign({}, KT_DEFAULTS);
    if (!o || typeof o !== 'object') return s;
    if (['auto', 'light', 'dark', 'contrast'].includes(o.theme)) s.theme = o.theme;
    s.hover = o.hover === true;
    s.dayColors = o.dayColors !== false;
    if (typeof o.voiceSv === 'string') s.voiceSv = o.voiceSv.slice(0, 200);
    if (typeof o.voiceEn === 'string') s.voiceEn = o.voiceEn.slice(0, 200);
    if (Number.isFinite(+o.rate)) s.rate = Math.min(1.6, Math.max(0.5, +o.rate));
    if (['standard', 'brytare2', 'brytare1', 'oga'].includes(o.mode)) s.mode = o.mode;
    for (const k of ['stepKey', 'okKey']) if (typeof o[k] === 'string' && o[k].length <= 30) s[k] = o[k];
    if (Number.isFinite(+o.scanMs)) s.scanMs = Math.min(6000, Math.max(500, Math.round(+o.scanMs)));
    if (Number.isFinite(+o.dwellMs)) s.dwellMs = Math.min(4000, Math.max(400, Math.round(+o.dwellMs)));
    return s;
  };
  let cur = clean((() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } })());
  const api = {
    get: () => cur,
    set(patch) {
      cur = clean(Object.assign({}, cur, patch));
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (_) {}
      for (const f of listeners) f(cur);
    },
    onChange(f) { listeners.push(f); },
    clean,
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    try { cur = clean(JSON.parse(e.newValue || 'null')); } catch (_) { return; }
    for (const f of listeners) f(cur);
  });
  return api;
})();

/* the colours: the person's choice wins over the system's */
function ktApplyTheme() {
  const t = ktSettings.get().theme;
  const root = document.documentElement;
  if (t === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
}

/* ---- the page in the chosen language: data-en (words), data-en-title, data-en-ph, data-en-label ---- */
function ktTranslate(root = document) {
  document.documentElement.lang = ktLang();
  if (ktSv()) return;
  for (const el of root.querySelectorAll('[data-en]')) {
    // a button with a picture keeps its picture: only the words change
    const w = el.querySelector(':scope > .w');
    (w || el).textContent = el.dataset.en;
  }
  for (const el of root.querySelectorAll('[data-en-title]')) el.title = el.dataset.enTitle;
  for (const el of root.querySelectorAll('[data-en-ph]')) el.placeholder = el.dataset.enPh;
  for (const el of root.querySelectorAll('[data-en-label]')) el.setAttribute('aria-label', el.dataset.enLabel);
  for (const el of root.querySelectorAll('[data-en-tip]')) el.dataset.tip = el.dataset.enTip;
}

/* ---- a short message at the bottom ---- */
let ktToastT = null;
function ktToast(msg, ms = 2800) {
  let el = document.getElementById('ktToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ktToast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(ktToastT);
  ktToastT = setTimeout(() => el.classList.remove('show'), ms);
}

/* ---- saving a file ---- */
function ktDownload(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** a file name from a text: letters, digits and a few signs, never empty */
function ktFileName(text, fallback) {
  const s = String(text || '').split(/\r?\n/)[0].replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
  return s || fallback;
}
/** asks for a file (accept: '.txt,.json'), answers its text and name, or null */
function ktPickFile(accept) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return resolve(null);
      f.text().then(t => resolve({ text: t, name: f.name, file: f }), () => resolve(null));
    };
    inp.click();
  });
}
const ktEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---- how thick the letters are (Skriv, Bildspel): nine steps, thin to thick. First the typeface's
   own weights (200–800), then a line around the letters as well (em) ---- */
const KT_WEIGHTS = [[200, 0], [300, 0], [400, 0], [500, 0], [600, 0], [700, 0], [800, 0], [800, 0.03], [800, 0.06]]
  .map(([weight, line]) => ({ weight, line }));
function ktWeight(el, step) {
  const w = KT_WEIGHTS[step - 1];
  el.style.fontWeight = w.weight;
  el.style.webkitTextStrokeWidth = w.line ? w.line + 'em' : '';
}

/* ---- big things kept in this browser (IndexedDB): the slideshow, the file Skriv saves into ---- */
function ktIdb(mode, fn) {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('kontoret', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('filer');
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction('filer', mode);
      const req = fn(tx.objectStore('filer'));
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = () => reject(tx.error);
    };
  });
}

/* ---- the picture folder (Inställningar): where "Välj bild" starts, in every part.
   The browser keeps the folder itself (IndexedDB 'bildmapp'); a web page never sees the
   folder's whole path, only its name. Without the folder (or in a browser that cannot
   choose one) the picker starts in the computer's Pictures folder. ---- */
const KT_CAN_DIR = typeof window !== 'undefined' && 'showDirectoryPicker' in window && 'showOpenFilePicker' in window;
const KT_IMG_TYPES = /^image\/(png|jpeg|gif|webp)$/;
async function ktImageDir() {
  if (!KT_CAN_DIR) return null;
  try { return (await ktIdb('readonly', st => st.get('bildmapp'))) || null; } catch (_) { return null; }
}
/** chooses the picture folder; answers its name, or null if the person stopped */
async function ktChooseImageDir() {
  const dir = await ktImageDir();
  let h;
  try { h = await window.showDirectoryPicker(dir ? { startIn: dir } : { startIn: 'pictures' }); } catch (_) { return null; }
  await ktIdb('readwrite', st => st.put(h, 'bildmapp'));
  return h.name;
}
/** "Spara som": a file saved where the person chooses, starting in the picture folder
    (or Pictures). Answers the file's name, or null if the person stopped. Browsers
    that cannot choose a place download the file. */
async function ktSaveImage(blob, name, description, accept) {
  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    const dir = await ktImageDir();
    const pick = (startIn) => window.showSaveFilePicker({ suggestedName: name, startIn, types: [{ description, accept }] });
    let h;
    try { h = await pick(dir || 'pictures'); }
    catch (e) {
      if (e && e.name === 'AbortError') return null;
      // the folder is gone or not allowed: start in Pictures instead
      try { h = await pick('pictures'); } catch (_) { return null; }
    }
    const w = await h.createWritable(); await w.write(blob); await w.close();
    return h.name;
  }
  ktDownload(blob, name);
  return name;
}
function ktForgetImageDir() { return ktIdb('readwrite', st => st.delete('bildmapp')).catch(() => {}); }
/** asks for pictures (png, jpg, gif, webp), starting in the picture folder; answers the files ([] if none) */
async function ktPickImages({ multiple = false } = {}) {
  if (KT_CAN_DIR) {
    const dir = await ktImageDir();
    const opts = { multiple, excludeAcceptAllOption: false,
      types: [{ description: ktT('Bilder', 'Pictures'), accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'] } }] };
    try {
      const hs = await window.showOpenFilePicker(Object.assign(opts, { startIn: dir || 'pictures' }));
      return Promise.all(hs.map(h => h.getFile()));
    } catch (e) {
      if (e && e.name === 'AbortError') return [];
      // the folder is gone or not allowed: start in Pictures instead
      try { return Promise.all((await window.showOpenFilePicker(Object.assign(opts, { startIn: 'pictures' }))).map(h => h.getFile())); } catch (_) { return []; }
    }
  }
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/gif,image/webp'; inp.multiple = multiple;
    inp.onchange = () => resolve([...(inp.files || [])]);
    inp.click();
  });
}

/* ---- text sent from one part to another (Skriv → Bildspel, Skriv → Gravyr) ----
   Kept for a moment in this browser; the receiving part takes it once. */
function ktSend(to, text) {
  try { localStorage.setItem('kt-skicka-' + to, JSON.stringify({ text: String(text), at: Date.now() })); } catch (_) {}
}
function ktReceive(to) {
  let o = null;
  try { o = JSON.parse(localStorage.getItem('kt-skicka-' + to) || 'null'); localStorage.removeItem('kt-skicka-' + to); } catch (_) {}
  // only what was sent in the last ten minutes, and only text
  return o && typeof o.text === 'string' && Date.now() - (+o.at || 0) < 600000 ? o.text : null;
}

/* ---- the page starts: colours, language, pictures ---- */
function ktStart() {
  ktApplyTheme();
  ktSettings.onChange(ktApplyTheme);
  ktTranslate();
  ktIcons.fill();
  // what Kontoret keeps (slideshow, calendar, pictures) must not be cleared when the computer needs room
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch (_) {}
}
if (typeof module === 'object' && module.exports) module.exports = { KT_WEIGHTS, ktFileName, KT_DEFAULTS, ktSettings };
