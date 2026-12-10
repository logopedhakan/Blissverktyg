/* WinBliss² — a Bliss symbol beside every setting and button (2026-11-20).
   wbIcons.put({ '#optGap': '25996', '#btnHint': '25278', … }) puts the symbol
   (BCI-AV ids, drawn by the engine in the text colour) first in the setting's
   label — after a checkbox that comes first — or first in the button. Call it
   at the end of the page's script, when the page has its words in place.
   When the page changes a button's words later (Stop while reading, a file
   name), the symbol is put back. The symbol holds no text of its own, so a
   button's textContent is still only its words. */
'use strict';
const wbIcons = (() => {
  const cache = new Map();
  let byId = null;
  /* standard icons for the file actions (2026-12-04): open, save and save as look as
     in every other program — a folder and a floppy disk — next to their words.
     Drawn here (24×24, the text colour), used as 'std:open' where a Bliss id would go. */
  const STD = {
    open: '<path d="M3 18.5V6.5a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1V11"/><path d="M3 18.5 6 11h16l-3 7.5z" fill="currentColor" fill-opacity=".18"/>',
    save: '<path d="M5 3.5h11.5L20.5 7.5v11.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h8v-5"/><path d="M7 20.5v-6.5h10v6.5"/>',
    saveas: '<path d="M11 19.5H4.5A1.5 1.5 0 0 1 3 18V5a1.5 1.5 0 0 1 1.5-1.5h9l3 3V11"/><path d="M6.5 3.5v4h6v-4"/><path d="M6 19.5V14h5"/>' +
      '<path d="M13.5 20.5l.6-2.8 5.2-5.2a1.5 1.5 0 0 1 2.2 2.2L16.3 19.9z" fill="currentColor" fill-opacity=".18"/>',
  };
  // 2026-12-07: add (a plus), copy (two sheets) and delete (a waste bin)
  // 2026-12-10: paste (a clipboard with a sheet on it)
  Object.assign(STD, {
    paste: '<path d="M9 4.5H6.5A1.5 1.5 0 0 0 5 6v13a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V6a1.5 1.5 0 0 0-1.5-1.5H15"/>' +
      '<rect x="9" y="3" width="6" height="3" rx="1"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
    plus: '<path d="M12 4.5v15M4.5 12h15" stroke-width="2.8"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
    delete: '<path d="M4 6.5h16"/><path d="M9 6.5v-2h6v2"/><path d="M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13"/><path d="M10 10.5v6.5M14 10.5v6.5"/>',
  });
  const std = (name) => STD[name] ? '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" focusable="false">' + STD[name] + '</svg>' : '';
  function svg(ids) {
    if (String(ids).startsWith('std:')) return std(String(ids).slice(4));
    if (cache.has(ids)) return cache.get(ids);
    if (!byId && typeof BLISS_DATA !== 'undefined') byId = new Map(BLISS_DATA.map(s => [s.id, s]));
    let out = '';
    for (const id of String(ids).split(',')) {
      const sy = byId && byId.get(+id);
      // the engine's <style> would be text in the button: the colour comes from the CSS below instead
      if (sy) try { out += blissSVG(sy, { unit: 3, strokeUnits: 0.75, color: 'currentColor' }).replace(/<style>[\s\S]*?<\/style>/g, '').replace(/>\s+</g, '><').trim(); } catch (_) {}
    }
    cache.set(ids, out);
    return out;
  }
  function css() {
    if (document.getElementById('wbIconsCss')) return;
    const st = document.createElement('style');
    st.id = 'wbIconsCss';
    st.textContent = '.wbi{display:inline-flex;align-items:center;gap:2px;line-height:0;flex:none;vertical-align:middle;margin-right:.6em}' +
      '.wbi svg{height:1.5em;width:auto;display:block}.wbi .bfill{fill:currentColor}' +
      '.wbiw{display:inline-flex;align-items:center;gap:.6em}.wbiw > .wbi{margin-right:0}label > input + .wbi{margin-left:.3em}';
    (document.head || document.documentElement).appendChild(st);
  }
  function make(ids, cls) {
    const s = document.createElement('span');
    s.className = 'wbi' + (cls ? ' ' + cls : '');
    s.dataset.ids = ids;
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = svg(ids);
    return s;
  }
  const CONTROL = /^(INPUT|SELECT|TEXTAREA)$/;
  function place(target, ids, cls) {
    if (target.querySelector(':scope > .wbi, :scope > .wbiw > .wbi')) return;
    const icon = make(ids, cls);
    // a checkbox or radio that comes first keeps its place: [x] symbol words
    const first = [...target.childNodes].find(n => n.nodeType === 1 || n.textContent.trim());
    if (first && first.nodeType === 1 && CONTROL.test(first.tagName) && /^(checkbox|radio)$/.test(first.type)) { first.after(icon); return; }
    // a label's words go with their symbol, so a row laid out as "words … setting" stays two parts
    if (!/^(BUTTON|SUMMARY|H[1-6])$/.test(target.tagName) && first && (first.nodeType === 3 || /^(SPAN|B|STRONG)$/.test(first.tagName)) &&
        !(first.querySelector && first.querySelector('input,select,textarea,button'))) {
      const w = document.createElement('span');
      w.className = 'wbiw';
      first.before(w);
      w.append(icon, first);
      return;
    }
    target.prepend(icon);
  }
  /** { selector: 'BCI-AV ids' } — a setting (its label gets the symbol) or a button, summary, heading.
      opts.cls: a class of the page's own for the symbol (Editera: 'bIcon', which its translation keeps). */
  function put(map, opts = {}) {
    if (typeof document === 'undefined') return;
    css();
    for (const [sel, ids] of Object.entries(map)) {
      for (const el of document.querySelectorAll(sel)) {
        const target = CONTROL.test(el.tagName) ? (el.closest('label') || null) : el;
        if (!target) continue;
        place(target, ids, opts.cls);
        // the page rewrites the button's words: the symbol comes back
        new MutationObserver(() => place(target, ids, opts.cls)).observe(target, { childList: true });
      }
    }
  }
  return { put, svg, std };
})();
if (typeof window !== 'undefined') window.wbIcons = wbIcons;
