import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WordGraph, hammingDistance } from '../public/js/logic/ladder.js';
import {
  generatePuzzle, mulberry32, classifyDifficulty, dailyIndex, DIFFICULTIES, hasDetour,
} from '../public/js/logic/generator.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'));
const graphs = { 4: new WordGraph(load('words/puzzle-4.json')), 5: new WordGraph(load('words/puzzle-5.json')) };
const bases = { 4: load('words/base-4.json'), 5: load('words/base-5.json') };
const allowed = { 4: new Set(load('words/allowed-4.json')), 5: new Set(load('words/allowed-5.json')) };
const puzzles = load('puzzles.json');

function assertValidPuzzle(s, g, o, path) {
  const n = s.length;
  assert.equal(g.length, n);
  assert.ok(bases[n].includes(s), `Start ${s} ist keine Grundform`);
  assert.ok(bases[n].includes(g), `Ziel ${g} ist keine Grundform`);
  assert.equal(path[0], s);
  assert.equal(path.at(-1), g);
  assert.equal(path.length - 1, o, 'Musterlösung passt nicht zum Optimum');
  for (let i = 1; i < path.length; i++) {
    assert.equal(hammingDistance(path[i - 1], path[i]), 1, `${path[i - 1]}→${path[i]}`);
    assert.ok(graphs[n].has(path[i]), `${path[i]} nicht in Rätsel-Liste`);
    assert.ok(allowed[n].has(path[i]), `${path[i]} nicht erlaubt`);
  }
  // Gespeichertes Optimum = unabhängig berechnete BFS-Distanz
  assert.equal(graphs[n].distancesFrom(s).get(g), o, `Optimum falsch für ${s}→${g}`);
}

test('PRNG ist deterministisch', () => {
  const a = mulberry32(5), b = mulberry32(5);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});

test('Schwierigkeits-Einstufung', () => {
  assert.equal(classifyDifficulty(4, 3), 'leicht');
  assert.equal(classifyDifficulty(4, 6), 'mittel');
  assert.equal(classifyDifficulty(4, 8), 'schwer');
  assert.equal(classifyDifficulty(5, 5), 'schwer');
  assert.equal(classifyDifficulty(5, 3), null);
  assert.equal(hasDetour('kalt', 'held', 4), true);
  assert.equal(hasDetour('sitz', 'saat', 3), false);
});

test('Zufällig generierte Rätsel sind lösbar, Optimum stimmt', () => {
  const rng = mulberry32(99);
  for (const diff of Object.keys(DIFFICULTIES)) {
    for (let i = 0; i < 30; i++) {
      const p = generatePuzzle({ graphs, bases, difficulty: diff, rng });
      assert.ok(p, `kein Rätsel für ${diff}`);
      assert.equal(classifyDifficulty(p.length, p.optimum), diff);
      assertValidPuzzle(p.start, p.goal, p.optimum, p.solution);
    }
  }
});

test('Alle vorgenerierten Rätsel sind lösbar, Optimum stimmt', () => {
  for (const diff of Object.keys(DIFFICULTIES)) {
    assert.ok(puzzles[diff].length >= 100);
    for (const p of puzzles[diff]) {
      assert.equal(classifyDifficulty(p.s.length, p.o), diff, p.id);
      assertValidPuzzle(p.s, p.g, p.o, p.p);
    }
  }
});

test('Tagesrätsel ist deterministisch und im Bereich', () => {
  assert.equal(dailyIndex('2026-12-01', 365), dailyIndex('2026-12-01', 365));
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const i = dailyIndex(`2026-02-${String(d).padStart(2, '0')}`, 365);
    assert.ok(i >= 0 && i < 365);
    seen.add(i);
  }
  assert.ok(seen.size > 20, 'Tagesrätsel wiederholen sich zu oft');
});
