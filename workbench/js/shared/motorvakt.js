/* WinBliss² — the guard of the Bliss engine (2026-12-04).
   The drawing engine (js/engine/bliss-shapes.js, bliss-engine.js) and the BCI-AV
   symbols (js/data/bliss-data.js) are the approved originals, byte for byte, and
   must stay so: js/engine/bliss-motor.lock.json holds their checksums, every page
   loads them with integrity="…" (the browser refuses a changed file), and the
   site is not published when they differ (tools/motorlas.js).
   This file, loaded right after the engine, is outside the engine:
     · it keeps what the engine has drawn: the same symbol at the same size and
       colour is drawn once (a list redrawn, a word typed costs nothing). The
       picture is the engine's own, unchanged. Letters are drawn each time,
       since their size changes when the typeface has loaded;
     · it locks the engine while the app runs: its shapes and its drawing can
       no longer be replaced or changed by other code on the page. */
'use strict';
(() => {
  if (typeof blissSVG !== 'function' || typeof BlissCanvas !== 'function' || typeof BLISS_SHAPES !== 'object') {
    // the browser refused an engine that is not the original (integrity): no symbols are drawn — say so
    if (typeof document === 'undefined') return;
    const show = () => {
      const sv = !/^en/.test(document.documentElement.lang || '');
      const d = document.createElement('div');
      d.setAttribute('role', 'alert');
      d.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,640px);' +
        'padding:12px 18px;border-radius:12px;background:#8a1c1c;color:#fff;font:600 16px/1.35 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)';
      d.textContent = sv ? 'Blissymbolerna kan inte visas: ritmotorn stämmer inte med originalet och har stoppats. Ladda om sidan. Hjälper det inte, kontakta den som ansvarar för Blissverktyget.'
                         : 'The Bliss symbols cannot be shown: the drawing engine is not the original and was stopped. Reload the page. If that does not help, contact whoever looks after Blissverktyget.';
      document.body.appendChild(d);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
    return;
  }
  const draw = blissSVG;                       // the engine's own drawing, untouched
  const kept = new Map();
  const keepingBlissSVG = function blissSVG(sym, opts = {}) {
    const e = sym && sym.e;
    if (!Array.isArray(e) || e.some(x => Array.isArray(x) && x[0] === 'Z')) return draw(sym, opts);
    const key = JSON.stringify(e) + '|' + JSON.stringify(opts);
    let svg = kept.get(key);
    if (svg === undefined) {
      svg = draw(sym, opts);
      if (kept.size > 20000) kept.clear();
      kept.set(key, svg);
    }
    return svg;
  };
  const g = typeof globalThis !== 'undefined' ? globalThis : window;
  try {
    g.blissSVG = keepingBlissSVG;
    // nothing on the page can put another drawing in their place
    for (const name of ['blissSVG', 'renderBliss']) Object.defineProperty(g, name, { value: g[name], writable: false });
    Object.freeze(BLISS_SHAPES);
    Object.freeze(BlissCanvas.prototype);
    Object.freeze(BlissCanvas);
  } catch (_) {}
})();
