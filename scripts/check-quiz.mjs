// Prüft Wortquiz-Ketten und listet verwechselbare Nachbarwörter.
import { readFileSync } from 'node:fs';
import { hammingDistance, changedIndex } from '../public/js/logic/ladder.js';
const file = process.argv[2];
const chains = JSON.parse(readFileSync(file, 'utf8'));
const load = (k, n) => new Set(JSON.parse(readFileSync(`public/words/${k}-${n}.json`, 'utf8')));
const out = []; let errors = 0;
chains.forEach((c, li) => {
  const [start, ...steps] = c; const n = start.length;
  const allowed = load('allowed', n), base = load('base', n);
  out.push(`\n### Level ${li + 1}: ${start.toUpperCase()}`);
  const seen = new Set([start]); let prev = start;
  for (const [w, clue] of steps) {
    const errs = []; let note = '';
    if (w.length !== n) errs.push('Länge');
    if (hammingDistance(prev, w) !== 1) errs.push('nicht genau 1 Buchstabe');
    if (!allowed.has(w)) errs.push('nicht in Wortliste');
    else if (!base.has(w)) note = ' (selten)';
    if (seen.has(w)) errs.push('doppelt');
    seen.add(w);
    const i = changedIndex(prev, w);
    const alt = [...base].filter((x) => x !== w && hammingDistance(prev, x) === 1 && changedIndex(prev, x) === i);
    if (errs.length) errors++;
    out.push(`${prev.toUpperCase()} → **${w.toUpperCase()}** (Stelle ${i + 1})${note} · „${clue}“${errs.length ? `  ⚠️ ${errs.join(', ')}` : ''}\n   gleiche Stelle möglich: ${alt.map((x) => x.toUpperCase()).join(' ') || '–'}`);
    prev = w;
  }
});
console.log(out.join('\n'));
console.error(`${errors} Fehler`);
