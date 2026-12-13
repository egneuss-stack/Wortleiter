#!/usr/bin/env node
// Erzeugt public/wortblitz.json: je Stufe 30 Level. Jedes Level besteht aus den Buchstaben eines
// geläufigen Nomens (handverlesen, data/wortsalat/nomen.txt) – ein Volltreffer ist also immer möglich.
// Gültig ist jedes Wort aus public/words/allowed-3…8.json; die Medaillengrenzen richten sich nach den
// erreichbaren Punkten mit häufigen Wörtern (Grundformen-Listen).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLITZ_STAGES, BLITZ_MIN, canBuild, scoreWord } from '../public/js/logic/blitz.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = 30;
const L = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));

// Ziel: übliche Spanne der Punkte mit häufigen Wörtern, Anteile und Obergrenzen der Medaillen
const RANGE = { leicht: [22, 70], mittel: [32, 100], schwer: [42, 130] };
const SHARE = { bronze: 0.2, silber: 0.4, gold: 0.6 };
const CAP = { leicht: { bronze: 10, silber: 20, gold: 30 }, mittel: { bronze: 12, silber: 25, gold: 40 }, schwer: { bronze: 15, silber: 30, gold: 50 } };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const nouns = [...new Set(readFileSync(join(ROOT, 'data/wortsalat/nomen.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean))];
const full = new Set(nouns.filter((w) => [...w].length <= 8));
const base = new Set(nouns);
for (let n = BLITZ_MIN; n <= 8; n++) {
  L(`public/words/allowed-${n}.json`).forEach((w) => full.add(w));
  L(`public/words/base-${n}.json`).forEach((w) => base.add(w));
}
const fullList = [...full];

const out = { stages: {} };
for (const [stage, d] of Object.entries(BLITZ_STAGES)) {
  const r = rng({ leicht: 7, mittel: 77, schwer: 777 }[stage]);
  const seen = new Set();
  const levels = [];
  for (const w of shuffle(nouns.filter((x) => [...x].length === d.letters), r)) {
    if (levels.length === LEVELS) break;
    const key = [...w].sort().join('');
    if (seen.has(key)) continue;
    const words = fullList.filter((x) => [...x].length <= d.letters && canBuild(x, w));
    const common = words.filter((x) => base.has(x));
    const ref = common.reduce((a, x) => a + scoreWord(x, w), 0);
    if (ref < RANGE[stage][0] || ref > RANGE[stage][1]) continue;
    seen.add(key);
    const t = {};
    for (const m of ['bronze', 'silber', 'gold']) t[m] = Math.max(m === 'bronze' ? 4 : 0, Math.min(CAP[stage][m], Math.round(ref * SHARE[m])));
    // Buchstaben mischen, aber nicht als Lösungswort anzeigen
    let letters;
    do letters = shuffle([...w], r).join(''); while (letters === w);
    levels.push({ l: letters, full: w, t, w: words.sort(), c: common.sort() });
  }
  if (levels.length < LEVELS) throw new Error(`${stage}: nur ${levels.length} passende Level`);
  out.stages[stage] = levels;
  const avg = (f) => (levels.reduce((a, x) => a + f(x), 0) / levels.length).toFixed(1);
  console.log(`${stage}: ${levels.length} Level · Ø ${avg((x) => x.w.length)} gültige / ${avg((x) => x.c.length)} häufige Wörter · Gold Ø ${avg((x) => x.t.gold)} Punkte`);
}
// c (häufige Wörter) ist Teilmenge von w: als Indizes speichern spart Platz
for (const levels of Object.values(out.stages)) for (const lv of levels) lv.c = lv.c.map((x) => lv.w.indexOf(x));
writeFileSync(join(ROOT, 'public/wortblitz.json'), JSON.stringify(out));
