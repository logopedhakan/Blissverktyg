#!/usr/bin/env node
/* The lock on the Bliss engine (2026-12-04): the drawing engine and the BCI-AV
   symbols must stay the approved originals, unchanged and undistorted.

     node tools/motorlas.js            puts integrity="…" on the pages' engine tags
     node tools/motorlas.js --check    only checks (the tests and the publishing do)

   It checks that
     1. js/engine/bliss-shapes.js, js/engine/bliss-engine.js and js/data/bliss-data.js
        are byte for byte the files js/engine/bliss-motor.lock.json approves
        (the same checksums as Bliss-glosor's scripts/bliss-motor.lock.json);
     2. every page that draws Bliss loads them, and the guard js/shared/motorvakt.js
        right after the engine, each with the integrity="sha384-…" of the file —
        the browser then refuses a file that has been changed on the way or in a
        cache, and the engine does not run at all.
   A file that differs from the lock is never given a new integrity: changing the
   engine needs a new approval in the lock first (a code-owner file). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const WB = path.join(__dirname, '..', 'workbench');
const LOCK = 'js/engine/bliss-motor.lock.json';
const GUARD = 'js/shared/motorvakt.js';

function run(write) {
  const problems = [];
  const lock = JSON.parse(fs.readFileSync(path.join(WB, LOCK), 'utf8'));
  const bytes = (f) => fs.readFileSync(path.join(WB, f));
  // 1. the originals
  for (const [f, want] of Object.entries(lock.files)) {
    let have = '';
    try { have = crypto.createHash('sha256').update(bytes(f)).digest('hex'); } catch (_) { problems.push(`${f}: missing`); continue; }
    if (have !== want) problems.push(`${f}: is NOT the approved original (sha256 ${have.slice(0, 12)}…, the lock says ${want.slice(0, 12)}…)`);
  }
  if (problems.length) return { problems, pages: [] };
  // 2. the pages
  const guarded = [...Object.keys(lock.files), GUARD];
  const sri = Object.fromEntries(guarded.map(f => [f, 'sha384-' + crypto.createHash('sha384').update(bytes(f)).digest('base64')]));
  const pages = fs.readdirSync(WB).filter(f => f.endsWith('.html'));
  const changed = [];
  for (const page of pages) {
    const file = path.join(WB, page);
    let html = fs.readFileSync(file, 'utf8');
    if (!html.includes('src="js/engine/bliss-engine.js"')) continue;
    for (const f of guarded) {
      const re = new RegExp(`<script src="${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*></script>`, 'g');
      const tags = html.match(re) || [];
      if (tags.length !== 1) { problems.push(`${page}: loads ${f} ${tags.length} times (should be once)`); continue; }
      const want = `<script src="${f}" integrity="${sri[f]}"></script>`;
      if (tags[0] !== want) {
        if (write) html = html.replace(tags[0], want);
        else problems.push(`${page}: ${f} without the right integrity`);
      }
    }
    // the guard comes right after the engine
    const at = (f) => html.indexOf(`<script src="${f}"`);
    const after = html.slice(at('js/engine/bliss-engine.js')).split('\n')[1] || '';
    if (at(GUARD) >= 0 && !after.startsWith(`<script src="${GUARD}"`)) {
      if (write) {
        const g = html.match(new RegExp(`<script src="${GUARD.replace(/\./g, '\\.')}"[^>]*></script>\\n`))[0];
        html = html.replace(g, '');
        const eng = html.match(/<script src="js\/engine\/bliss-engine\.js"[^>]*><\/script>\n/)[0];
        html = html.replace(eng, eng + g);
      } else problems.push(`${page}: ${GUARD} is not right after the engine`);
    }
    if (write && html !== fs.readFileSync(file, 'utf8')) { fs.writeFileSync(file, html); changed.push(page); }
  }
  return { problems, pages: changed };
}

if (require.main === module) {
  const write = !process.argv.includes('--check');
  const { problems, pages } = run(write);
  if (problems.length) {
    console.error('The Bliss engine lock does not hold:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log(write ? `engine lock: holds; integrity written to ${pages.length ? pages.join(', ') : 'no page (all were right)'}` : 'engine lock: holds');
}
module.exports = { run };
