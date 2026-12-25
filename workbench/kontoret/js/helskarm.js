/* Kontoret — Helskärm (Bildspel and Gravyr): the button #btnFull, just left of
   "Läs vid muspekare". While it is on, what you work on fills the screen (body.full;
   the look is in css/kt.css and in each part). A browser without full screen, as on
   iPhone, gives it the whole window. The same button, or Esc, goes back.
     ktFull({ redraw, busy })   redraw: called when the size has changed
                                busy:   true while Esc belongs to something else   */
'use strict';
const ktFull = ({ redraw = () => {}, busy = () => false } = {}) => {
  const btn = document.getElementById('btnFull'), root = document.documentElement;
  const on = () => document.body.classList.contains('full');
  function set(yes) {
    document.body.classList.toggle('full', yes);
    btn.setAttribute('aria-pressed', String(yes));
    if (yes) { scrollTo(0, 0); if (root.requestFullscreen) root.requestFullscreen().catch(() => {}); }
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    redraw();
  }
  btn.onclick = () => set(!on());
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && on()) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && on() && !busy() && !document.querySelector('dialog[open]')) { e.preventDefault(); set(false); }
  });
  return { on, set };
};
