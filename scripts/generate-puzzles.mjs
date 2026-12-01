#!/usr/bin/env node
// Generiert die vorgefertigten Rätsel → public/puzzles.json
// Aufruf: node scripts/generate-puzzles.mjs [--sample 20]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WordGraph, upper } from '../public/js/logic/ladder.js';
import { generatePuzzle, mulberry32, DIFFICULTIES, hasDetour } from '../public/js/logic/generator.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORDS = join(ROOT, 'public/words');
const PER_DIFFICULTY = 365;
const SEED = 20261201;

export function loadData(lengths = [4, 5]) {
  const graphs = {};
  const bases = {};
  for (const n of lengths) {
    graphs[n] = new WordGraph(JSON.parse(readFileSync(join(WORDS, `puzzle-${n}.json`), 'utf8')));
    bases[n] = JSON.parse(readFileSync(join(WORDS, `base-${n}.json`), 'utf8'));
  }
  return { graphs, bases };
}

function main() {
  const { graphs, bases } = loadData();
  const rng = mulberry32(SEED);
  const out = { version: SEED, generated: new Date().toISOString() };
  for (const diff of Object.keys(DIFFICULTIES)) {
    const seen = new Set();
    const list = [];
    let guard = 0;
    while (list.length < PER_DIFFICULTY && guard++ < PER_DIFFICULTY * 20) {
      const p = generatePuzzle({ graphs, bases, difficulty: diff, rng });
      if (!p) break;
      const key = [p.start, p.goal].sort().join('>');
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ id: `${diff}-${list.length + 1}`, s: p.start, g: p.goal, o: p.optimum, p: p.solution });
    }
    out[diff] = list;
    console.log(`${diff}: ${list.length} Rätsel`);
  }
  writeFileSync(join(ROOT, 'public/puzzles.json'), JSON.stringify(out));

  const si = process.argv.indexOf('--sample');
  if (si !== -1) {
    const n = Number(process.argv[si + 1] || 20);
    const all = Object.keys(DIFFICULTIES).flatMap((d) => out[d]);
    const srng = mulberry32(7);
    const lines = ['# Stichprobe: generierte Rätsel mit Musterlösung', ''];
    for (let i = 0; i < n; i++) {
      const p = all[Math.floor(srng() * all.length)];
      const d = p.id.split('-')[0];
      lines.push(`${String(i + 1).padStart(2)}. [${DIFFICULTIES[d].label}] ${upper(p.s)} → ${upper(p.g)} (${p.o} Züge${hasDetour(p.s, p.g, p.o) ? ', Umweg' : ''}): ${p.p.join(' → ')}`);
    }
    const text = lines.join('\n') + '\n';
    writeFileSync(join(ROOT, 'data/stichprobe-raetsel.md'), text);
    console.log('\n' + text);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
