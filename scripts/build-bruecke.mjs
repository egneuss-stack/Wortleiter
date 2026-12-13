#!/usr/bin/env node
// Prüft die handgeschriebenen Brückenwort-Rätsel (data/brueckenwort/*.txt) und erzeugt public/brueckenwort.json.
// Zeilenformat: links | Lösung | rechts | Alternativen   ·   (x) = Fugen-Buchstabe(n)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRUECKE_STAGES } from '../public/js/logic/bruecke.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const part = (t) => { const m = t.trim().match(/^([a-zäöüß]+)(?:\(([a-zäöüß]+)\))?$/); if (!m) throw new Error(`Ungültig: "${t}"`); return [m[1], m[2] || '']; };
const out = { stages: {} };
const seen = new Map();
for (const [stage, d] of Object.entries(BRUECKE_STAGES)) {
  const lines = readFileSync(join(ROOT, `data/brueckenwort/${stage}.txt`), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  out.stages[stage] = lines.map((line, i) => {
    const [l, s, r, alt = ''] = line.split('|').map((x) => x.trim());
    const [a, af] = part(l);
    const [sol, sf] = part(s);
    const [b] = part(r);
    const n = [...sol].length;
    if (n < d.lengths[0] || n > d.lengths[1]) throw new Error(`${stage} ${i + 1}: „${sol}“ hat ${n} Buchstaben (erlaubt ${d.lengths.join('–')})`);
    if (seen.has(sol)) throw new Error(`${stage} ${i + 1}: Lösung „${sol}“ schon in ${seen.get(sol)}`);
    seen.set(sol, `${stage} ${i + 1}`);
    const alts = alt.split(',').map((x) => x.trim()).filter(Boolean);
    for (const x of alts) if ([...x].length !== n) throw new Error(`${stage} ${i + 1}: Alternative „${x}“ hat nicht ${n} Buchstaben (Kästchen geben die Länge vor)`);
    return { a, af, s: sol, sf, b, ...(alts.length ? { alt: alts } : {}) };
  });
  if (out.stages[stage].length !== 40) throw new Error(`${stage}: ${out.stages[stage].length} statt 40 Rätsel`);
  console.log(`${stage}: ${out.stages[stage].length} Rätsel`);
}
writeFileSync(join(ROOT, 'public/brueckenwort.json'), JSON.stringify(out));
