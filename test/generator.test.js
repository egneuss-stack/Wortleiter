import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WordGraph, hammingDistance } from '../public/js/logic/ladder.js';
import {
  generatePuzzle, mulberry32, matchesDifficulty, dailyIndex, DIFFICULTIES, hasDetour, pairKey, difficultyScore,
} from '../public/js/logic/generator.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'));
const graphs = { 4: new WordGraph(load('words/puzzle-4.json')), 5: new WordGraph(load('words/puzzle-5.json')) };
const bases = { 4: load('words/base-4.json'), 5: load('words/base-5.json') };
const allowed = { 4: new Set(load('words/allowed-4.json')), 5: new Set(load('words/allowed-5.json')) };
const levels = load('levels.json');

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

test('Stufen-Zuordnung', () => {
  assert.equal(matchesDifficulty('leicht', 'kalt', 'held', 3), true);
  assert.equal(matchesDifficulty('mittel', 'kalt', 'held', 6), true);
  assert.equal(matchesDifficulty('schwer', 'kalt', 'held', 8), true);
  assert.equal(matchesDifficulty('schwer', 'kalte', 'helle', 5), true);
  assert.equal(matchesDifficulty('schwer', 'kalte', 'helle', 3), false);
  // Normal braucht einen Umweg: sitz→saat unterscheidet sich an 3 Stellen
  assert.equal(matchesDifficulty('normal', 'sitz', 'saat', 4), true);
  assert.equal(matchesDifficulty('normal', 'kalt', 'hemd', 4), false); // 4 Unterschiede, 4 Züge = kein Umweg
  assert.equal(hasDetour('kalt', 'held', 5), true);
  assert.equal(hasDetour('sitz', 'saat', 3), false);
});

test('Zufällig generierte Rätsel sind lösbar, Optimum stimmt', () => {
  const rng = mulberry32(99);
  for (const diff of Object.keys(DIFFICULTIES)) {
    for (let i = 0; i < 20; i++) {
      const p = generatePuzzle({ graphs, bases, difficulty: diff, rng });
      assert.ok(p, `kein Rätsel für ${diff}`);
      assert.ok(matchesDifficulty(diff, p.start, p.goal, p.optimum), `${p.start}→${p.goal} passt nicht zu ${diff}`);
      assertValidPuzzle(p.start, p.goal, p.optimum, p.solution);
    }
  }
});

test('Generator beachtet ausgeschlossene Wörter und Paare', () => {
  const rng = mulberry32(3);
  const ex = new Set(bases[4].slice(0, 300));
  for (let i = 0; i < 10; i++) {
    const p = generatePuzzle({ graphs, bases, difficulty: 'leicht', rng, excludeWords: ex, maxTries: 2000 });
    assert.ok(!ex.has(p.start) && !ex.has(p.goal));
  }
});

test('Level: 4 Stufen × 100, alle gültig, Optimum stimmt', () => {
  assert.deepEqual(Object.keys(levels.stages), ['leicht', 'normal', 'mittel', 'schwer']);
  for (const [key, list] of Object.entries(levels.stages)) {
    assert.equal(list.length, 100, key);
    for (const p of list) {
      assert.ok(matchesDifficulty(key, p.s, p.g, p.o), `${key}: ${p.s}→${p.g}`);
      assertValidPuzzle(p.s, p.g, p.o, p.p);
    }
  }
});

test('Level: jedes Start-/Zielwort höchstens einmal pro Stufe', () => {
  for (const [key, list] of Object.entries(levels.stages)) {
    const words = list.flatMap((p) => [p.s, p.g]);
    assert.equal(new Set(words).size, words.length, `Wiederholung in ${key}`);
  }
});

test('Level: jedes Wortpaar höchstens einmal insgesamt, Tagesrätsel getrennt', () => {
  const all = [...Object.values(levels.stages).flat(), ...levels.daily].map((p) => pairKey(p.s, p.g));
  assert.equal(new Set(all).size, all.length);
});

test('Level: steigend nach Schwierigkeit sortiert', () => {
  for (const [key, list] of Object.entries(levels.stages)) {
    for (let i = 1; i < list.length; i++) {
      assert.ok(difficultyScore(list[i - 1]) <= difficultyScore(list[i]), `${key} Level ${i}→${i + 1}`);
    }
  }
});

test('Tagesrätsel-Vorrat: 365, Schwierigkeit wie Mittel, gültig', () => {
  assert.equal(levels.daily.length, 365);
  for (const p of levels.daily) {
    assert.ok(matchesDifficulty('mittel', p.s, p.g, p.o));
    assertValidPuzzle(p.s, p.g, p.o, p.p);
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
