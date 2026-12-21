/* Kontoret — the app's own pictures (2026-12-11).
   Simple line pictures on a 24×24 grid, drawn for Kontoret and under the same
   licence as the code (CC BY 4.0). They are drawn in the text colour
   (currentColor), so they follow light, dark and high contrast.
   Two kinds:
     · KT_ICON    the pictures on buttons, tabs and settings
     · KT_PICTOS  pictures for content: a booking in Almanacka, a tag in Gravyr
   ktIcon('speak') → '<svg …>…</svg>'
   ktIcons.fill(root) puts the picture into every [data-ic="name"] element:
   an element with class "ic" gets the picture inside it, any other element
   (a button) gets a <span class="ic"> first. The picture is hidden from
   screen readers; the button's own words name it. */
'use strict';
const KT_ICON = (() => {
  const f = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
  const p = (...ds) => ds.map(d => `<path d="${d}"/>`).join('');
  const r1 = (n) => Math.round(n * 100) / 100;
  // a gear: eight flat teeth around a ring, a hole in the middle
  const gear = (() => {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const c = i * 45;
      for (const [deg, r] of [[c - 17, 7], [c - 9, 9.6], [c + 9, 9.6], [c + 17, 7]]) {
        const a = deg * Math.PI / 180;
        pts.push(`${r1(12 + r * Math.sin(a))} ${r1(12 - r * Math.cos(a))}`);
      }
    }
    return `<path d="M${pts.join('L')}z"/><circle cx="12" cy="12" r="3"/>`;
  })();
  // a sun: a disc and eight rays
  const sun = (() => {
    let d = '';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      d += `M${r1(12 + 6.8 * Math.sin(a))} ${r1(12 - 6.8 * Math.cos(a))}L${r1(12 + 9.4 * Math.sin(a))} ${r1(12 - 9.4 * Math.cos(a))}`;
    }
    return `<circle cx="12" cy="12" r="4.2"/><path d="${d}"/>`;
  })();
  // a five-pointed star
  const star = (() => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, r = i % 2 ? 4.2 : 9.5;
      pts.push(`${r1(12 + r * Math.sin(a))} ${r1(12.8 - r * Math.cos(a))}`);
    }
    return `<path d="M${pts.join('L')}z"/>`;
  })();
  const page = 'M14 2.5H6.5A1.5 1.5 0 0 0 5 4v16a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 20V7.5z';
  const word = (t) => `<text x="12" y="18.2" font-size="${t.length > 1 ? 6.3 : 8.5}" font-weight="700" text-anchor="middle" ` +
    `font-family="Arial,sans-serif" fill="currentColor" stroke="none">${t}</text>`;
  const moon = 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z';
  const clock = '<circle cx="12" cy="12" r="8.5"/>' + p('M12 7.5V12l3 2');
  const cal = '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/>' + p('M3.5 10h17M8 3v4M16 3v4');
  return {
    /* ---- the app and its parts ---- */
    kontoret: '<rect x="3" y="7.5" width="18" height="12.5" rx="2"/>' + p('M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2', 'M3 12.5h18') + '<rect x="10.5" y="11" width="3" height="3" rx=".6" fill="currentColor"/>',
    write: p('M13 3.5H6.5A1.5 1.5 0 0 0 5 5v14a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6', 'M17.5 3.2a1.8 1.8 0 0 1 2.6 2.6l-7.6 7.6-3.3.8.8-3.3z'),
    show: '<rect x="2.5" y="4" width="19" height="13" rx="1.5"/>' + f('M10 7.8v5.4l4.5-2.7z') + p('M8 21h8M12 17v4'),
    calendar: cal,
    tag: p('M3.5 12.5V5A1.5 1.5 0 0 1 5 3.5h7.5l8 8a1.5 1.5 0 0 1 0 2.1l-7.4 7.4a1.5 1.5 0 0 1-2.1 0z') + '<circle cx="8" cy="8" r="1.6"/>',
    gear,
    home: p('M3 11.5 12 4l9 7.5', 'M5.5 9.5V20h13V9.5', 'M10 20v-5.5h4V20'),
    calc: '<rect x="4.5" y="2.5" width="15" height="19" rx="2"/><rect x="7.5" y="5.5" width="9" height="4" rx=".8"/>' +
      '<g fill="currentColor" stroke="none"><circle cx="8.5" cy="13" r="1.1"/><circle cx="12" cy="13" r="1.1"/><circle cx="15.5" cy="13" r="1.1"/>' +
      '<circle cx="8.5" cy="17" r="1.1"/><circle cx="12" cy="17" r="1.1"/><circle cx="15.5" cy="17" r="1.1"/></g>',

    /* ---- reading aloud ---- */
    speak: f('M3 9.5v5h3.5L11 18.5v-13L6.5 9.5z') + p('M14.5 9a4 4 0 0 1 0 6', 'M17 6.5a7.5 7.5 0 0 1 0 11'),
    hover: f('M2 9.5v5h3.5L10 18.5v-13L5.5 9.5z') + p('M13 9.5a3.5 3.5 0 0 1 0 5', 'M15.5 7a7 7 0 0 1 1.6 4.5') +
      '<path d="M16 14.5l6 2.2-2.6 1 1.5 3-1.5.8-1.5-3-2 1.8z" fill="currentColor" stroke-width="1.2"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    play: f('M7 4.5v15l12.5-7.5z'),
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
    words: '<rect x="8" y="4.5" width="8" height="7" rx="1.5" fill="currentColor" fill-opacity=".28"/>' + p('M3 8h3M10 8h4M18 8h3M3 16h7M13 16h8'),
    voice: p('M6 21v-3.5L4 16l2-1.5V12a6 6 0 0 1 6-6h1a5 5 0 0 1 5 5c0 2-1 3.5-2.5 4.5V21', 'M19.5 6a4.5 4.5 0 0 1 0 6.5'),
    rate: p('M4 17a8 8 0 1 1 16 0', 'M12 17l4-5'),
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/>' + p('M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7'),

    /* ---- files and sharing ---- */
    newdoc: p(page, 'M14 2.5v5h5', 'M12 11.5v7M8.5 15h7'),
    folder: p('M3 18V6.5a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'),
    camera: '<path d="M4 8a1 1 0 0 1 1-1h3l1.5-2h5L16 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><circle cx="12" cy="12.5" r="3.5"/>',
    open: p('M3 18.5V6.5a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1V11') + '<path d="M3 18.5 6 11h16l-3 7.5z" fill="currentColor" fill-opacity=".18"/>',
    save: p('M5 3.5h11.5L20.5 7.5v11.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z', 'M7.5 3.5v5h8v-5', 'M7 20.5v-6.5h10v6.5'),
    saveas: p('M11.5 20.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5h11.5L20.5 7.5V10', 'M7.5 3.5v5h8v-5', 'M7 20.5v-6.5h5', 'M13.5 21.5l.8-3.3 5.2-5.2 2.5 2.5-5.2 5.2z'),
    print: p('M7 9V3.5h10V9') + '<rect x="3.5" y="9" width="17" height="8" rx="1.5"/>' + p('M7 14h10v6.5H7z'),
    pdf: p(page, 'M14 2.5v5h5') + word('PDF'),
    word: p(page, 'M14 2.5v5h5') + word('W'),
    powerpoint: p(page, 'M14 2.5v5h5') + word('P'),
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/>' + p('M15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3'),
    paste: p('M9 4.5H6.5A1.5 1.5 0 0 0 5 6v13a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V6a1.5 1.5 0 0 0-1.5-1.5H15') +
      '<rect x="9" y="3" width="6" height="3" rx="1"/>' + p('M8.5 11h7M8.5 14.5h7M8.5 18h4'),
    download: p('M12 3.5v11M7 10l5 5 5-5M4.5 19.5h15'),
    send: p('M3.5 12h13M11.5 6.5 17 12l-5.5 5.5', 'M20.5 5v14'),
    install: p('M12 3v10M7.5 8.5 12 13l4.5-4.5') + '<rect x="4" y="15.5" width="16" height="5.5" rx="1.5"/>',

    /* ---- editing ---- */
    plus: '<path d="M12 4.5v15M4.5 12h15" stroke-width="2.8"/>',
    minus: '<path d="M4.5 12h15" stroke-width="2.8"/>',
    delete: p('M4 6.5h16', 'M9 6.5v-2h6v2', 'M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13', 'M10 10.5v6.5M14 10.5v6.5'),
    clear: p(page, 'M14 2.5v5h5', 'M9 12l6 6M15 12l-6 6'),
    undo: p('M9 14 4.5 9.5 9 5', 'M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3'),
    menu: p('M4 6.5h16', 'M4 12h16', 'M4 17.5h16'),
    backspace: p('M21 5H8.5L2.5 12l6 7H21a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z', 'M17.5 9.5l-5 5M12.5 9.5l5 5'),
    history: p('M3.5 12a8.5 8.5 0 1 0 2.5-6', 'M3.5 4v4.5H8', 'M12 7.5V12l3 2'),
    up: p('M12 19V5M5.5 11.5 12 5l6.5 6.5'),
    toStart: p('M5 4.5h14', 'M12 20V9', 'M6.5 14.5 12 9l5.5 5.5'),
    toEnd: p('M5 19.5h14', 'M12 4v11', 'M6.5 9.5 12 15l5.5-5.5'),
    down: p('M12 5v14M5.5 12.5 12 19l6.5-6.5'),
    left: p('M15 5l-7 7 7 7'),
    right: p('M9 5l7 7-7 7'),
    close: p('M6 6l12 12M18 6 6 18'),
    check: p('M4.5 12.5l5 5 10-11'),
    text: p('M5 6.5V4.5h14v2', 'M12 4.5v15', 'M9 19.5h6'),
    picture: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/>' + p('M3.5 17.5l5-5 4 4 3-3 5 5'),
    colors: p('M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2.1-.5-1.3.4-2.4 1.8-2.4H18a2.5 2.5 0 0 0 2.5-2.5C20.5 7.3 16.7 3.5 12 3.5z') +
      '<circle cx="7.5" cy="11.5" r="1.3" fill="currentColor"/><circle cx="9.8" cy="7.6" r="1.3" fill="currentColor"/><circle cx="14.3" cy="7.3" r="1.3" fill="currentColor"/><circle cx="17" cy="10.6" r="1.3" fill="currentColor"/>',
    layout: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/>' + p('M3.5 13.5h17', 'M7 17h10') + '<circle cx="9" cy="8.5" r="1.6"/>',
    bigger: p('M2.5 19 7.5 5h1l5 14M4.5 14h7', 'M18 6v6M15 9h6'),
    smaller: p('M2.5 19 7.5 5h1l5 14M4.5 14h7', 'M15 9h6'),
    font: p('M2.5 19 7.5 5h1l5 14M4.5 14h7', 'M20.8 12v7') + '<circle cx="17.5" cy="15.5" r="3.3"/>',
    thinner: '<path d="M4.5 20 12 4l7.5 16M7.5 14h9" stroke-width="1.1"/>',
    thicker: '<path d="M4.5 19.5 12 5l7.5 14.5M8 14.5h8" stroke-width="4.4"/>',
    lines: p('M10 6h10M10 12h10M10 18h10', 'M5 4v16M3 6.5 5 4l2 2.5M3 17.5 5 20l2-2.5'),
    fullscreen: p('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'),
    position: p('M12 3v18M8 6.5 12 3l4 3.5M8 17.5l4 3.5 4-3.5', 'M5 12h14'),
    size: p('M4 20 20 4M14 4h6v6M10 20H4v-6'),
    corner: p('M4 20V11a7 7 0 0 1 7-7h9'),
    frame: '<rect x="3.5" y="5" width="17" height="14" rx="3" stroke-dasharray="3 2.6"/>',
    pen: p('M4 20l4-1 11-11-3-3L5 16z', 'M14 7l3 3'),
    holes: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><circle cx="7.5" cy="12" r="1.8"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/>' + p('M7 10h10M8.5 14h7'),
    center: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>' + p('M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3'),

    /* ---- time and links ---- */
    today: cal + '<rect x="10" y="13" width="4" height="4" rx=".8" fill="currentColor"/>',
    clock,
    flag: p('M5.5 21V4', 'M5.5 4.5h11l-2.5 4 2.5 4h-11'),
    link: p('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
    video: '<rect x="2.5" y="6.5" width="13" height="11" rx="2"/>' + p('M15.5 10.5l6-3.5v10l-6-3.5z'),

    /* ---- settings and steering ---- */
    sun, star, moon: p(moon),
    contrast: '<circle cx="12" cy="12" r="8.5"/>' + f('M12 3.5v17a8.5 8.5 0 0 0 0-17z'),
    auto: '<circle cx="12" cy="12" r="8.5"/>' + p('M12 3.5v17') + f('M12 3.5a8.5 8.5 0 0 0 0 17z'),
    eye: p('M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z') + '<circle cx="12" cy="12" r="3"/>',
    switch: '<ellipse cx="12" cy="16" rx="9" ry="3.5"/>' + p('M3 16v-2.5c0-1.9 4-3.5 9-3.5s9 1.6 9 3.5V16'),
    mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/>' + p('M12 3v6'),
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/>' + p('M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14.5h10'),
    help: '<circle cx="12" cy="12" r="9"/>' + p('M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.5', 'M12 17h.01'),
    info: '<circle cx="12" cy="12" r="9"/>' + p('M12 11v6', 'M12 7.5h.01'),
    language: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/>' + p('M3 12h18'),
  };
})();

/* pictures for content, with their words (a booking, a tag) */
const KT_PICTOS = (() => {
  const p = (...ds) => ds.map(d => `<path d="${d}"/>`).join('');
  const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
  const list = [
    ['doctor', 'Läkare', 'Doctor', '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 7.5v9M7.5 12h9" stroke-width="3"/>'],
    ['tooth', 'Tandläkare', 'Dentist', p('M7 3.5c-2.5 0-4 2-4 4.5 0 3 1.5 4.5 2 7 .6 3 1 5.5 2.5 5.5 1.7 0 1.8-5 4.5-5s2.8 5 4.5 5c1.5 0 1.9-2.5 2.5-5.5.5-2.5 2-4 2-7 0-2.5-1.5-4.5-4-4.5-2 0-3 1.2-5 1.2S9 3.5 7 3.5z')],
    ['medicine', 'Medicin', 'Medicine', '<rect x="2.6" y="8.3" width="18.8" height="7.4" rx="3.7" transform="rotate(-45 12 12)"/>' + p('M9.4 9.4l5.2 5.2')],
    ['school', 'Skola', 'School', p('M2.5 9.5 12 4.5l9.5 5-9.5 5z', 'M6.5 11.6V16c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.4', 'M21.5 9.5V15')],
    ['work', 'Arbete', 'Work', KT_ICON.kontoret.replace(/<rect x="10.5"[^>]*>/, '')],
    ['meeting', 'Möte', 'Meeting', '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="8.5" r="2.6"/>' + p('M2.5 19.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5', 'M14.5 14.2c.6-.2 1.3-.3 2-.3 2.8 0 5 2 5 5')],
    ['phone', 'Ringa', 'Phone call', p('M5 3.5h3.5l1.5 4.5-2.2 1.4a11 11 0 0 0 6.8 6.8l1.4-2.2 4.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5A16.5 16.5 0 0 1 3.5 5 1.5 1.5 0 0 1 5 3.5z')],
    ['video', 'Videosamtal', 'Video call', KT_ICON.video],
    ['computer', 'Dator', 'Computer', '<rect x="3.5" y="4" width="17" height="12" rx="1.5"/>' + p('M2 20h20')],
    ['letter', 'Brev', 'Letter', '<rect x="3" y="5.5" width="18" height="13" rx="2"/>' + p('M3.5 6.5 12 13l8.5-6.5')],
    ['food', 'Mat', 'Food', p('M6 3v5a2.5 2.5 0 0 0 5 0V3M8.5 3v18', 'M17.5 21V3c-2 1.5-3 4.5-3 8h3')],
    ['coffee', 'Fika', 'Coffee', p('M4 9h13v5.5a5.5 5.5 0 0 1-5.5 5.5h-2A5.5 5.5 0 0 1 4 14.5z', 'M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17', 'M8 3.5c-1 1 1 2 0 3M12 3.5c-1 1 1 2 0 3')],
    ['shop', 'Handla', 'Shopping', p('M2.5 4h3l2.4 10.5h10.6l2-7.5H6.6') + '<circle cx="9.5" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>'],
    ['bus', 'Buss', 'Bus', '<rect x="4.5" y="3" width="15" height="15.5" rx="3"/>' + p('M4.5 11.5h15M4.5 7h15', 'M7 18.5V21M17 18.5V21', 'M8 15h.01M16 15h.01')],
    ['car', 'Bil', 'Car', p('M3.5 16.5v-4l2-5a2 2 0 0 1 1.9-1.3h9.2a2 2 0 0 1 1.9 1.3l2 5v4z', 'M3.5 12.5h17') + '<circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>'],
    ['train', 'Tåg', 'Train', '<rect x="5" y="3" width="14" height="14" rx="3"/>' + p('M5 10h14', 'M8.5 13.5h.01M15.5 13.5h.01', 'M8 17l-2.5 4M16 17l2.5 4')],
    ['sport', 'Träning', 'Exercise', '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" stroke-width="2.6"/>'],
    ['swim', 'Simma', 'Swimming', '<circle cx="16" cy="6.5" r="2"/>' + p('M5 13l4-4.5 3 2.5 3.5-2', 'M2.5 17c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1', 'M2.5 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1')],
    ['walk', 'Promenad', 'Walk', p('M12 21v-6', 'M12 3 6 11h3l-4 5h14l-4-5h3z')],
    ['music', 'Musik', 'Music', p('M9 18V5.5l11-2V16') + '<circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
    ['book', 'Läsa', 'Reading', p('M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14c-3.5 0-6.5.5-8.5 2z', 'M12 6.5v14')],
    ['tv', 'Tv och film', 'TV and film', '<rect x="2.5" y="6" width="19" height="13" rx="2"/>' + p('M8 2.5l4 3.5 4-3.5')],
    ['cake', 'Födelsedag', 'Birthday', p('M4 20.5h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z', 'M4 15.5c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0 2.7-1 4 0', 'M8 11.5V8M12 11.5V8M16 11.5V8') + dot(8, 5.5, 1.2) + dot(12, 5.5, 1.2) + dot(16, 5.5, 1.2)],
    ['party', 'Fest', 'Party', p('M12 3a5.5 6.5 0 0 0-5.5 6.5c0 3.6 2.5 6.5 5.5 6.5s5.5-2.9 5.5-6.5A5.5 6.5 0 0 0 12 3z', 'M11 16h2l-1 1.5z', 'M12 17.5c-1.5 1.5 1.5 2.5 0 4')],
    ['home', 'Hemma', 'At home', KT_ICON.home],
    ['sleep', 'Sova', 'Sleep', p('M17 15.5A7 7 0 1 1 8.5 6a5.6 5.6 0 0 0 8.5 9.5z', 'M15 3.5h5l-5 5h5')],
    ['shower', 'Duscha', 'Shower', p('M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z')],
    ['laundry', 'Tvätta', 'Laundry', p('M8.5 3.5 3.5 6.5l2 4 2-1v11h9v-11l2 1 2-4-5-3c0 1.5-1.5 2.5-3.5 2.5S8.5 5 8.5 3.5z')],
    ['clean', 'Städa', 'Cleaning', p('M19.5 3.5l-7 7', 'M12.5 10.5c-2-1-4.5-.5-6 1l-3 3 6.5 6.5 3-3c1.5-1.5 2-4 1-6z', 'M6 14.5l3.5 3.5')],
    ['hair', 'Frisör', 'Hairdresser', '<circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/>' + p('M8.6 15.4 19 4M15.4 15.4 5 4')],
    ['pet', 'Djur', 'Pet', '<ellipse cx="12" cy="15.5" rx="4.2" ry="3.8" fill="currentColor" stroke="none"/>' + dot(6.2, 10.2, 1.9) + dot(9.4, 6.2, 1.9) + dot(14.6, 6.2, 1.9) + dot(17.8, 10.2, 1.9)],
    ['person', 'Person', 'Person', '<circle cx="12" cy="7.5" r="3.5"/>' + p('M5 20.5c0-4 3.1-7 7-7s7 3 7 7')],
    ['family', 'Familj', 'Family', '<circle cx="6.5" cy="7" r="2.5"/><circle cx="17.5" cy="7" r="2.5"/><circle cx="12" cy="12.5" r="2"/>' + p('M2.5 20v-3.5a4 4 0 0 1 7-2.6M21.5 20v-3.5a4 4 0 0 0-7-2.6M8.5 20.5a3.5 3.5 0 0 1 7 0')],
    ['heart', 'Viktigt', 'Important', p('M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 6.8a4.5 4.5 0 0 1 8 2.7C20 15.2 12 20 12 20z')],
    ['star', 'Roligt', 'Fun', KT_ICON.star],
    ['sun', 'Ute', 'Outdoors', KT_ICON.sun],
  ];
  return list.map(([id, sv, en, body]) => ({ id, sv, en, body }));
})();
/** the inner drawing of a picture (a button picture or a content picture), '' when unknown */
function ktIconBody(name) {
  if (Object.prototype.hasOwnProperty.call(KT_ICON, name)) return KT_ICON[name];
  const pic = KT_PICTOS.find(x => x.id === name);
  return pic ? pic.body : '';
}
/** a picture as an <svg>, in the text colour */
function ktIcon(name, size = 24) {
  const body = ktIconBody(name);
  if (!body) return '';
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" ` +
    `stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
const ktIcons = {
  fill(root) {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope) return;
    for (const el of scope.querySelectorAll('[data-ic]')) {
      const svg = ktIcon(el.dataset.ic);
      if (!svg) continue;
      if (el.classList.contains('ic')) { el.innerHTML = svg; continue; }
      const old = el.querySelector(':scope > .ic[data-made]');
      if (old) old.remove();
      const s = document.createElement('span');
      s.className = 'ic'; s.dataset.made = ''; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = svg;
      el.prepend(s);
    }
  },
};
if (typeof module === 'object' && module.exports) module.exports = { KT_ICON, KT_PICTOS, ktIcon, ktIconBody };
