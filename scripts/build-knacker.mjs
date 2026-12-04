// Baut public/knacker.json aus data/wortknacker/woerter.json und prüft die Wörter.
import { readFileSync, writeFileSync } from 'node:fs';
import { KNACKER_STAGES } from '../public/js/logic/knacker.js';

const src = JSON.parse(readFileSync('data/wortknacker/woerter.json', 'utf8'));
const seen = new Set();
let errors = 0;
for (const [k, st] of Object.entries(KNACKER_STAGES)) {
  const allowed = new Set(JSON.parse(readFileSync(`public/words/allowed-${st.length}.json`, 'utf8')));
  for (const w of src[k] || []) {
    if (w.length !== st.length) { console.error(`${k}: ${w} hat nicht ${st.length} Buchstaben`); errors++; }
    if (!allowed.has(w)) { console.error(`${k}: ${w} nicht in der Wortliste`); errors++; }
    if (seen.has(w)) { console.error(`${k}: ${w} doppelt`); errors++; }
    seen.add(w);
  }
}
if (errors) { console.error(`${errors} Fehler – knacker.json nicht geschrieben`); process.exit(1); }
writeFileSync('public/knacker.json', JSON.stringify({ stages: src }));
console.log(`knacker.json: ${Object.entries(src).map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
