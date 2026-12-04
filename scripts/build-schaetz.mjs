#!/usr/bin/env node
// data/schaetzma/*.json → public/schaetzma.json (mit Prüfung)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const stages = {};
let bad = 0;
for (const s of ['leicht', 'mittel', 'schwer']) {
  const list = JSON.parse(readFileSync(join(ROOT, `data/schaetzma/${s}.json`), 'utf8'));
  if (list.length !== 40) { console.error(`${s}: ${list.length} statt 40 Fragen`); bad++; }
  list.forEach((x, i) => {
    for (const k of ['q', 'u', 'hint', 'fact']) if (!x[k]) { console.error(`${s} ${i + 1}: ${k} fehlt`); bad++; }
    if (!Number.isInteger(x.a) || x.a <= 0) { console.error(`${s} ${i + 1}: Antwort ${x.a} ist keine positive ganze Zahl`); bad++; }
  });
  const dup = list.map((x) => x.q).filter((q, i, a) => a.indexOf(q) !== i);
  if (dup.length) { console.error(`${s}: doppelte Fragen`, dup); bad++; }
  stages[s] = list;
}
if (bad) process.exit(1);
writeFileSync(join(ROOT, 'public/schaetzma.json'), JSON.stringify({ stages }));
console.log('schaetzma.json:', Object.entries(stages).map(([k, v]) => `${k} ${v.length}`).join(', '));
