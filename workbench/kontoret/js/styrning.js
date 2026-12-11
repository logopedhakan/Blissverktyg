/* Kontoret — steering with switches or the eyes, in every part (2026-12-11).
   The way is chosen on the settings page (ktSettings 'mode'):
     standard  mouse, touch and keyboard
     brytare2  two switches: Step moves to the next button, Confirm presses it
     brytare1  one switch: the buttons are stepped through by themselves, a
               while on each (scanMs), and the switch presses the one in focus;
               after three rounds without a press it rests until the next press
     oga       eye control: rest the eyes (the pointer) on a button for dwellMs
               and it is pressed; a ring fills while waiting
   A switch box sends a key (F7/F8, Space/Enter, 1/2 …): which key is Step and
   which is Confirm is taught on the settings page (stepKey, okKey).
   The button in focus gets a thick yellow-and-black ring (.ktFocus).
   A page may say what to step between: ktStyr.scope = () => [elements]. */
'use strict';
/** the name of a key press as kept in the settings: 'F7', 'Space', 'Enter', '1', 'a' */
function ktKeyName(e) {
  if (e.key === ' ' || e.code === 'Space') return 'Space';
  return e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
}
/** what a key is called for a person */
function ktKeyLabel(k) {
  const sv = typeof ktSv === 'function' ? ktSv() : true;
  return { Space: sv ? 'Mellanslag' : 'Space', Enter: 'Enter', ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓' }[k] || (k && k.length === 1 ? k.toUpperCase() : k) || '–';
}
const ktStyr = (() => {
  const S = () => ktSettings.get();
  const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="tab"], [tabindex="0"]';
  const visible = (el) => {
    if (el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none';
  };
  // tabs: only the chosen one is a stop (as with Tab); the others are reached with the arrows
  const stop = (el) => el.getAttribute('role') !== 'tab' || el.getAttribute('aria-selected') === 'true';
  function targets() {
    if (api.scope) { const own = api.scope(); if (own) return own.filter(visible); }
    const dlg = document.querySelector('dialog[open]');
    return [...(dlg || document).querySelectorAll(FOCUSABLE)].filter(el => visible(el) && stop(el) && (!dlg || dlg.contains(el)));
  }
  let at = null;
  function mark(el) {
    if (at) at.classList.remove('ktFocus');
    at = el || null;
    if (!at) return;
    at.classList.add('ktFocus');
    try { at.focus({ preventScroll: false }); } catch (_) {}
    at.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (typeof ktHover !== 'undefined' && ktHover.on()) ktHover.say(ktHover.textOf(at), at);
  }
  function step(dir = 1) {
    const list = targets();
    if (!list.length) return;
    const i = list.indexOf(at && document.contains(at) ? at : document.activeElement);
    mark(list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length]);
  }
  function press() {
    const el = at && document.contains(at) ? at : document.activeElement;
    if (!el || el === document.body) { step(1); return; }
    if (/^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|color|file)$/.test(el.type))) { el.focus(); return; }
    el.click();
  }

  /* ---- one switch: stepping by itself ---- */
  let scanT = null, rounds = 0, lastIndex = -1;
  function scanTick() {
    const list = targets();
    if (!list.length) return;
    const i = list.indexOf(at);
    if (i >= list.length - 1 || i < lastIndex) rounds++;
    lastIndex = i;
    if (rounds >= 3) { stopScan(); return; }       // rests until the next press
    step(1);
  }
  function startScan() { stopScan(); rounds = 0; lastIndex = -1; scanT = setInterval(scanTick, S().scanMs); }
  function stopScan() { clearInterval(scanT); scanT = null; }

  /* ---- the switches' keys ---- */
  function onKey(e) {
    const m = S().mode;
    if (m !== 'brytare2' && m !== 'brytare1') return;
    if (api.learning) return;                     // the settings page is learning a key
    const k = ktKeyName(e);
    const isStep = k === S().stepKey, isOk = k === S().okKey;
    if (!isStep && !isOk) return;
    // a key that types (a letter, Space) is left to a text field
    const typing = e.target && (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && /^(text|search|url|number|date|)$/.test(e.target.type)) || e.target.isContentEditable);
    if (typing && (k.length === 1 || k === 'Space') && !at) return;
    e.preventDefault(); e.stopPropagation();
    if (m === 'brytare1') {
      if (!scanT) { startScan(); if (!at) step(1); return; }   // the first press wakes it
      rounds = 0; press(); return;
    }
    if (isStep) step(e.shiftKey ? -1 : 1); else press();
  }

  /* ---- the eyes: rest on a button ---- */
  let dwellEl = null, dwellT = null, dwellStart = 0, raf = 0, doneEl = null, ring = null;
  const CLICKABLE = 'button:not([disabled]), a[href], [role="tab"], [role="button"], label, select, input[type="checkbox"], input[type="radio"], summary, .book, [data-dwell]';
  function ringEl() {
    if (ring) return ring;
    ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ring.id = 'ktDwell'; ring.setAttribute('viewBox', '0 0 52 52'); ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML = '<circle class="bg" cx="26" cy="26" r="20"/><circle class="fg" cx="26" cy="26" r="20" stroke-dasharray="125.7" stroke-dashoffset="125.7"/>';
    ring.style.display = 'none';
    document.body.appendChild(ring);
    return ring;
  }
  function cancelDwell() {
    clearTimeout(dwellT); cancelAnimationFrame(raf); dwellEl = null;
    if (ring) ring.style.display = 'none';
  }
  function onMove(e) {
    if (S().mode !== 'oga' || e.pointerType === 'touch') return;
    const el = e.target && e.target.closest ? e.target.closest(CLICKABLE) : null;
    if (el && el.closest('[hidden], [inert]')) return;
    if (el !== doneEl) doneEl = null;            // pressed once: look away before it can be pressed again
    if (!el || el === doneEl) { cancelDwell(); return; }
    const r = ringEl();
    r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    if (el === dwellEl) return;
    cancelDwell();
    dwellEl = el; dwellStart = performance.now();
    r.style.display = '';
    const fg = r.querySelector('.fg');
    const ms = S().dwellMs;
    const anim = () => {
      const k = Math.min(1, (performance.now() - dwellStart) / ms);
      fg.setAttribute('stroke-dashoffset', String(125.7 * (1 - k)));
      if (k < 1) raf = requestAnimationFrame(anim);
    };
    anim();
    dwellT = setTimeout(() => {
      const target = dwellEl;
      cancelDwell();
      doneEl = target;
      if (!target || !document.contains(target)) return;
      mark(target);
      if (target.tagName === 'SELECT') { target.focus(); return; }
      target.click();
    }, ms);
  }

  function apply() {
    stopScan(); cancelDwell();
    if (at && S().mode === 'standard') { at.classList.remove('ktFocus'); at = null; }
    if (S().mode === 'brytare1') startScan();
  }
  const api = { scope: null, learning: false, step, press, apply, targets };
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', cancelDwell);
    ktSettings.onChange(apply);
    // a mouse click or Tab moves the strong ring away
    document.addEventListener('focusin', (e) => { if (at && e.target !== at) { at.classList.remove('ktFocus'); at = null; } });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  }
  return api;
})();
if (typeof module === 'object' && module.exports) module.exports = { ktKeyName };
