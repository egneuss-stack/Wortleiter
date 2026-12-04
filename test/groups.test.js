import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSelection, countSolutions, nextHintGroup, shuffle, selectionKey } from '../public/js/logic/groups.js';

const G = [
  { name: 'A', words: ['a1', 'a2', 'a3', 'a4'] },
  { name: 'B', words: ['b1', 'b2', 'b3', 'b4'] },
  { name: 'C', words: ['c1', 'c2', 'c3', 'c4'] },
  { name: 'D', words: ['d1', 'd2', 'd3', 'd4'] },
];

test('Treffer, knapp daneben, daneben', () => {
  assert.deepEqual(checkSelection(['b4', 'b1', 'b3', 'b2'], G), { group: 1 });
  assert.deepEqual(checkSelection(['a1', 'a2', 'a3', 'b1'], G), { group: null, best: 3 });
  assert.deepEqual(checkSelection(['a1', 'a2', 'b1', 'b2'], G), { group: null, best: 2 });
});

test('Gelöste Gruppen zählen nicht mehr', () => {
  assert.deepEqual(checkSelection(['a1', 'a2', 'a3', 'a4'], G, [0]), { group: null, best: 0 });
});

test('Tipp: nächste offene, noch nicht verratene Gruppe', () => {
  assert.equal(nextHintGroup(G, [0], [1]), 2);
  assert.equal(nextHintGroup(G, [0, 1, 2, 3], []), null);
});

test('Mischen behält alle Wörter, Auswahl-Schlüssel ist ordnungsunabhängig', () => {
  const w = G.flatMap((g) => g.words);
  assert.deepEqual(shuffle(w).sort(), [...w].sort());
  assert.equal(selectionKey(['b', 'a']), selectionKey(['a', 'b']));
});

test('Eindeutigkeit: Fallen-Wörter zählen mit', () => {
  assert.equal(countSolutions(G), 1);
  assert.equal(countSolutions(G, { a1: [1], b1: [0] }), 2); // a1 und b1 tauschbar
  assert.equal(countSolutions(G, { a1: [1] }), 1); // B hat schon vier eigene
});

test('Rätsel-Daten: 3 × 20, je 16 verschiedene Wörter', () => {
  const { stages } = JSON.parse(readFileSync(new URL('../public/fourgroups.json', import.meta.url)));
  for (const s of ['leicht', 'mittel', 'schwer']) {
    assert.equal(stages[s].length, 20, s);
    for (const p of stages[s]) assert.equal(new Set(p.flatMap((g) => g.words)).size, 16);
  }
});
