#!/usr/bin/env node
// data/4groups/*.json → public/fourgroups.json. Prüft 4×4 verschiedene Wörter und genau eine Lösung.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countSolutions } from '../public/js/logic/groups.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const stages = {};
let bad = 0;
const seenSets = new Set();
for (const s of ['leicht', 'mittel', 'schwer']) {
  const list = JSON.parse(readFileSync(join(ROOT, `data/4groups/${s}.json`), 'utf8'));
  if (list.length !== 20) { console.error(`${s}: ${list.length} statt 20 Rätsel`); bad++; }
  stages[s] = list.map((p, i) => {
    const tag = `${s} ${i + 1}`;
    const groups = p.g.map(([name, ...words]) => ({ name, words }));
    const words = groups.flatMap((g) => g.words);
    if (groups.length !== 4 || groups.some((g) => g.words.length !== 4)) { console.error(`${tag}: nicht 4×4`); bad++; }
    const dups = words.filter((w, k) => words.indexOf(w) !== k);
    if (dups.length) { console.error(`${tag}: doppelt ${dups}`); bad++; }
    for (const [w, gs] of Object.entries(p.alt || {})) {
      if (!words.includes(w)) { console.error(`${tag}: alt-Wort ${w} fehlt`); bad++; }
      if (gs.some((g) => g < 0 || g > 3)) { console.error(`${tag}: alt-Gruppe bei ${w} falsch`); bad++; }
    }
    const n = countSolutions(groups, p.alt);
    if (n !== 1) { console.error(`${tag}: ${n} mögliche Lösungen`); bad++; }
    for (const g of groups) {
      const key = [...g.words].sort().join('|');
      if (seenSets.has(key)) { console.error(`${tag}: Gruppe „${g.name}“ kommt schon vor`); bad++; }
      seenSets.add(key);
    }
    return groups;
  });
}
if (bad) process.exit(1);
writeFileSync(join(ROOT, 'public/fourgroups.json'), JSON.stringify({ stages }));
console.log('fourgroups.json:', Object.entries(stages).map(([k, v]) => `${k} ${v.length}`).join(', '));
