#!/usr/bin/env node
// Erzeugt bzw. pflegt die festen Level → public/levels.json
//
// Level sind DAUERHAFT: Existiert levels.json schon, bleibt jedes gültige Level
// an seinem Platz. Nur Level, die nicht mehr gültig sind (z. B. weil ein Wort
// gesperrt wurde), werden einzeln ersetzt. Neue Level werden hinten angehängt.
//
// Regeln:
//  - pro Stufe LEVELS_PER_STAGE Level, beim ersten Erzeugen steigend nach Schwierigkeit sortiert
//  - jedes Start-/Zielwort höchstens einmal pro Stufe
//  - jedes Wortpaar höchstens einmal insgesamt (Stufen + Tagesrätsel)
//  - Tagesrätsel: eigener Vorrat (Schwierigkeit wie Mittel), nie identisch mit einem Level
//
// Aufruf: node scripts/generate-levels.mjs [--sample 20]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WordGraph, upper, hammingDistance } from '../public/js/logic/ladder.js';
import {
  generatePuzzle, mulberry32, DIFFICULTIES, matchesDifficulty, pairKey, difficultyScore, hasDetour,
} from '../public/js/logic/generator.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORDS = join(ROOT, 'public/words');
const OUT = join(ROOT, 'public/levels.json');
export const LEVELS_PER_STAGE = 100;
export const DAILY_POOL = 365;
export const DAILY_DIFFICULTY = 'mittel';
const SEED = 20261204;

export function loadData(lengths = [4, 5]) {
  const graphs = {};
  const bases = {};
  for (const n of lengths) {
    graphs[n] = new WordGraph(JSON.parse(readFileSync(join(WORDS, `puzzle-${n}.json`), 'utf8')));
    bases[n] = JSON.parse(readFileSync(join(WORDS, `base-${n}.json`), 'utf8'));
  }
  return { graphs, bases };
}

/** Ist ein gespeichertes Level mit den aktuellen Wortlisten noch gültig? */
export function isValidLevel(p, difficulty, { graphs, bases }) {
  const n = p.s.length;
  const g = graphs[n];
  if (!g || p.g.length !== n) return false;
  if (!bases[n].includes(p.s) || !bases[n].includes(p.g)) return false;
  if (p.p[0] !== p.s || p.p.at(-1) !== p.g || p.p.length - 1 !== p.o) return false;
  for (let i = 1; i < p.p.length; i++) {
    if (!g.has(p.p[i]) || hammingDistance(p.p[i - 1], p.p[i]) !== 1) return false;
  }
  if (g.distancesFrom(p.s).get(p.g) !== p.o) return false;
  return matchesDifficulty(difficulty, p.s, p.g, p.o);
}

const toEntry = (x) => ({ s: x.start, g: x.goal, o: x.optimum, p: x.solution });

function fill(list, difficulty, count, data, rng, usedPairs, uniqueWords) {
  const report = { kept: 0, replaced: 0, added: 0 };
  const words = new Set();
  const out = [];
  // 1) gültige Level behalten
  for (const p of list) {
    const ok = p && isValidLevel(p, difficulty, data)
      && !(uniqueWords && (words.has(p.s) || words.has(p.g)));
    if (ok) {
      out.push(p);
      if (uniqueWords) { words.add(p.s); words.add(p.g); }
      usedPairs.add(pairKey(p.s, p.g));
      report.kept++;
    } else {
      out.push(null);
    }
  }
  // 2) Lücken füllen und bis count auffüllen
  const make = () => {
    const x = generatePuzzle({
      ...data, difficulty, rng, maxTries: 2000,
      excludeWords: uniqueWords ? words : new Set(), excludePairs: usedPairs,
    });
    if (!x) throw new Error(`Kein weiteres Rätsel für ${difficulty} möglich (${out.filter(Boolean).length} vorhanden)`);
    if (uniqueWords) { words.add(x.start); words.add(x.goal); }
    usedPairs.add(pairKey(x.start, x.goal));
    return toEntry(x);
  };
  for (let i = 0; i < out.length; i++) if (!out[i]) { out[i] = make(); report.replaced++; }
  const fresh = [];
  while (out.length + fresh.length < count) { fresh.push(make()); report.added++; }
  // Beim ersten Erzeugen: alles steigend sortieren. Später nur die neuen hinten, sortiert.
  fresh.sort((a, b) => difficultyScore(a) - difficultyScore(b));
  return { list: [...out, ...fresh], report };
}

function main() {
  const data = loadData();
  const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { stages: {}, daily: [] };
  const rng = mulberry32(SEED + (old.revision || 0));
  const usedPairs = new Set();
  const out = { revision: (old.revision || 0) + 1, generated: new Date().toISOString(), stages: {}, daily: [] };

  for (const key of Object.keys(DIFFICULTIES)) {
    const { list, report } = fill(old.stages?.[key] || [], key, LEVELS_PER_STAGE, data, rng, usedPairs, true);
    out.stages[key] = list;
    console.log(`${key}: ${list.length} Level (behalten ${report.kept}, ersetzt ${report.replaced}, neu ${report.added})`);
  }
  const daily = fill(old.daily || [], DAILY_DIFFICULTY, DAILY_POOL, data, rng, usedPairs, false);
  out.daily = daily.list;
  console.log(`Tagesrätsel: ${daily.list.length} (behalten ${daily.report.kept}, ersetzt ${daily.report.replaced}, neu ${daily.report.added})`);

  const changed = JSON.stringify(old.stages) !== JSON.stringify(out.stages) || JSON.stringify(old.daily) !== JSON.stringify(out.daily);
  if (changed || !existsSync(OUT)) writeFileSync(OUT, JSON.stringify(out));
  else console.log('Keine Änderung – levels.json bleibt unverändert.');

  const si = process.argv.indexOf('--sample');
  if (si !== -1) {
    const n = Number(process.argv[si + 1] || 20);
    const lines = ['# Stichprobe: Level mit Musterlösung', ''];
    const srng = mulberry32(7);
    const keys = Object.keys(DIFFICULTIES);
    for (let i = 0; i < n; i++) {
      const key = keys[i % keys.length];
      const idx = Math.floor(srng() * out.stages[key].length);
      const p = out.stages[key][idx];
      lines.push(`${String(i + 1).padStart(2)}. [${DIFFICULTIES[key].label} ${idx + 1}] ${upper(p.s)} → ${upper(p.g)} (${p.o} Züge${hasDetour(p.s, p.g, p.o) ? ', Umweg' : ''}): ${p.p.join(' → ')}`);
    }
    const text = lines.join('\n') + '\n';
    writeFileSync(join(ROOT, 'data/stichprobe-raetsel.md'), text);
    console.log('\n' + text);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
