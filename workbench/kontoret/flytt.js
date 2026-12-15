/* Kontoret moved to https://johbom.github.io/kontoret/ (2026-12-15).
   That is another site, so what was saved here (localStorage kt-…, and the
   slideshow in IndexedDB 'kontoret' → 'filer') does not follow by itself.
   With nothing saved here, this page goes on at once. With something saved, it
   asks: bring it along (the new Kontoret opens flytta.html, says it is ready,
   and gets it by postMessage, only from and to that site), go without it, or
   save a move file to open there. Once moved, later visits go on at once. */
'use strict';
(() => {
  const NEW_ORIGIN = 'https://johbom.github.io';
  const NEW = NEW_ORIGIN + '/kontoret/';
  const page = location.pathname.split('/').pop();
  const target = NEW + (page && page !== 'index.html' ? page : '') + location.search + location.hash;
  const go = (url) => location.replace(url || target);
  const sv = !(document.documentElement.lang === 'en' || ((() => { try { return localStorage.getItem('kt-lang'); } catch (_) { return null; } })() === 'en'));
  const T = (a, b) => sv ? a : b;
  const $ = (id) => document.getElementById(id);

  let ls = {}, moved = null;
  try {
    moved = localStorage.getItem('kt-flyttat');
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/^kt-[a-z0-9-]{1,40}$/.test(k) && !k.startsWith('kt-skicka-') && k !== 'kt-flyttat') ls[k] = localStorage.getItem(k);
    }
  } catch (_) {}

  // the slideshow, without making the database if there is none
  function readShow() {
    return new Promise((resolve) => {
      const done = (v) => resolve(v ? { bildspel: v } : {});
      setTimeout(() => done(null), 3000);
      try {
        const r = indexedDB.open('kontoret');
        r.onupgradeneeded = () => r.transaction.abort();
        r.onerror = () => done(null);
        r.onsuccess = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('filer')) { db.close(); return done(null); }
          const g = db.transaction('filer').objectStore('filer').get('bildspel');
          g.onsuccess = () => { db.close(); done(typeof g.result === 'string' ? g.result : null); };
          g.onerror = () => { db.close(); done(null); };
        };
      } catch (_) { done(null); }
    });
  }

  const json = (s) => { try { return JSON.parse(s); } catch (_) { return null; } };
  function words(idb) {
    const out = [], alm = json(ls['kt-almanacka']), show = json(idb.bildspel);
    if (alm && Array.isArray(alm.bookings) && alm.bookings.length) out.push(T(`Almanackan: ${alm.bookings.length} ${alm.bookings.length === 1 ? 'bokning' : 'bokningar'}`, `The calendar: ${alm.bookings.length} booking${alm.bookings.length === 1 ? '' : 's'}`));
    if (show && Array.isArray(show.slides)) out.push(T(`Bildspelet: ${show.slides.length} ${show.slides.length === 1 ? 'sida' : 'sidor'}`, `The slideshow: ${show.slides.length} slide${show.slides.length === 1 ? '' : 's'}`));
    if (ls['kt-skriv']) out.push(T('Texten i Skriv', 'The text in Write'));
    if (ls['kt-gravyr']) out.push(T('Gravyrkortet', 'The engraving tag'));
    if (ls['kt-kalkylator']) out.push(T('Kalkylatorns historik', "The calculator's history"));
    if (ls['kt-installningar']) out.push(T('Inställningarna', 'The settings'));
    return out;
  }

  readShow().then((idb) => {
    const list = words(idb);
    // nothing worth bringing, or already brought: go on
    if (moved || !list.length) return go();
    const payload = { kontoret: 'flytt', v: 1, ls, idb };
    const box = $('flytt');
    box.innerHTML =
      `<p>${T('Du har sparat det här på den gamla adressen:', 'You saved this at the old address:')}</p>` +
      `<ul>${list.map(t => `<li>${t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</li>`).join('')}</ul>` +
      `<p>${T('Ta med det till nya Kontoret?', 'Bring it along to the new Kontoret?')}</p>` +
      `<div class="btns"><button id="fMove" type="button" class="primary">${T('Ta med det', 'Bring it along')}</button>` +
      `<button id="fGo" type="button">${T('Gå utan att ta med', 'Go without it')}</button></div>` +
      `<p id="fStatus" role="status" aria-live="polite"></p>` +
      `<p class="small">${T('Fungerar det inte?', 'Does it not work?')} <button id="fFile" type="button" class="link">${T('Spara en flyttfil', 'Save a move file')}</button> ` +
      `${T('och öppna den på', 'and open it at')} <a href="${NEW}flytta.html">johbom.github.io/kontoret/flytta.html</a>.</p>`;
    box.hidden = false;
    document.querySelectorAll('.moved').forEach(e => { e.hidden = true; });
    const status = (t) => { $('fStatus').textContent = t; };
    $('fMove').focus();
    $('fGo').onclick = () => go();
    $('fFile').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
      a.download = 'kontoret-flytt.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      status(T('Flyttfilen är sparad. Öppna den på den nya adressen.', 'The move file is saved. Open it at the new address.'));
    };
    let win = null;
    addEventListener('message', (e) => {
      if (e.origin !== NEW_ORIGIN || !win || e.source !== win) return;
      const t = e.data && e.data.type;
      if (t === 'kontoret-flytt-redo') win.postMessage(payload, NEW_ORIGIN);
      else if (t === 'kontoret-flytt-klar') {
        try { localStorage.setItem('kt-flyttat', new Date().toISOString()); } catch (_) {}
        status(T('Klart! Du kommer nu till nya Kontoret.', 'Done! You are going to the new Kontoret.'));
        setTimeout(() => go(NEW + '?flyttat=1'), 800);
      } else if (t === 'kontoret-flytt-avbruten') status(T('Inget flyttades. Det som fanns på nya Kontoret är kvar.', 'Nothing was moved. What was in the new Kontoret is still there.'));
      else if (t === 'kontoret-flytt-fel' || t === 'kontoret-flytt-tom') status(T('Det gick inte att flytta. Spara en flyttfil i stället.', 'The move did not work. Save a move file instead.'));
    });
    $('fMove').onclick = () => {
      win = window.open(NEW + 'flytta.html', 'kontoret-flytt');
      if (!win) { status(T('Fönstret kunde inte öppnas. Spara en flyttfil i stället.', 'The window could not open. Save a move file instead.')); return; }
      status(T('Flyttar…', 'Moving…'));
    };
  });
})();
