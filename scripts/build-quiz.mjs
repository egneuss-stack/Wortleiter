// Baut public/quiz.json aus data/wortquiz/*.json und prüft jede Kette.
import { readFileSync, writeFileSync } from 'node:fs';
import { validateChain, QUIZ_STAGES } from '../public/js/logic/quiz.js';

const allowed = {};
const getAllowed = (n) => (allowed[n] ||= new Set(JSON.parse(readFileSync(`public/words/allowed-${n}.json`, 'utf8'))));
const out = { stages: {} };
let errors = 0;
for (const stage of Object.keys(QUIZ_STAGES)) {
  const chains = JSON.parse(readFileSync(`data/wortquiz/${stage}.json`, 'utf8'));
  out.stages[stage] = chains.map((c, i) => {
    const errs = validateChain(c, getAllowed(c[0].length));
    for (const e of errs) { console.error(`${stage} ${i + 1}: ${e}`); errors++; }
    return { s: c[0], steps: c.slice(1).map(([w, clue]) => ({ w, c: clue })) };
  });
}
if (errors) { console.error(`${errors} Fehler – quiz.json nicht geschrieben`); process.exit(1); }
writeFileSync('public/quiz.json', JSON.stringify(out));
console.log(`quiz.json: ${Object.entries(out.stages).map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
