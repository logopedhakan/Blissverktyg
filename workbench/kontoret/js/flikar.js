/* Kontoret — tabs for a panel that would otherwise be one long scroll (2026-12-11).
   The ARIA tabs pattern: role="tablist" with role="tab" buttons, each with
   aria-controls naming its role="tabpanel". ← → (↑ ↓ for tabs down the side),
   Home and End move between the tabs; the chosen tab is remembered (key).
     ktTabs(listEl, { key: 'kt-gravyr-flik', onShow: (tabId) => {} }) → { show(tabId, focus) }
   Styling: .tabs in css/kt.css. */
'use strict';
function ktTabs(list, { key, onShow } = {}) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panelOf = (t) => document.getElementById(t.getAttribute('aria-controls'));
  function show(id, focus) {
    const tab = tabs.find(t => t.id === id) || tabs[0];
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const p = panelOf(t);
      if (p) p.hidden = !on;
    }
    const p = panelOf(tab);
    // a new tab starts at its top
    for (let el = p && p.parentElement; el; el = el.parentElement) { if (el.scrollTop) { el.scrollTop = 0; break; } }
    if (focus) tab.focus();
    if (key) try { localStorage.setItem(key, tab.id); } catch (_) {}
    if (onShow) onShow(tab.id);
  }
  for (const t of tabs) {
    t.type = 'button';
    t.addEventListener('click', () => show(t.id));
  }
  list.addEventListener('keydown', (ev) => {
    const i = tabs.indexOf(ev.target);
    if (i < 0) return;
    const vert = list.getAttribute('aria-orientation') === 'vertical';
    const to = (vert ? { ArrowUp: i - 1, ArrowDown: i + 1 } : { ArrowLeft: i - 1, ArrowRight: i + 1 })[ev.key] ??
      { Home: 0, End: tabs.length - 1 }[ev.key];
    if (to == null) return;
    ev.preventDefault();
    show(tabs[(to + tabs.length) % tabs.length].id, true);
  });
  let start = null;
  if (key) try { start = localStorage.getItem(key); } catch (_) {}
  show(start && tabs.some(t => t.id === start) ? start : (tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]).id);
  return { show };
}
