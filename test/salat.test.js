import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { neighbors, findPaths, validPath, salatMedal, salatCoins, SALAT_STAGES } from '../public/js/logic/salat.js';

test('Waben-Nachbarn (ungerade Spalten nach unten versetzt)', () => {
  // 3 Spalten × 4 Zeilen, Index = r*3 + c
  assert.deepEqual(neighbors(0, 3, 4).sort((a, b) => a - b), [1, 3]); // oben links
  assert.deepEqual(neighbors(4, 3, 4).sort((a, b) => a - b), [1, 3, 5, 6, 7, 8]); // Mitte, ungerade Spalte
  assert.deepEqual(neighbors(3, 3, 4).sort((a, b) => a - b), [0, 1, 4, 6]);
  for (let i = 0; i < 12; i++) for (const n of neighbors(i, 3, 4)) assert.ok(neighbors(n, 3, 4).includes(i), `symmetrisch ${i}-${n}`);
});

test('Wege prüfen und finden', () => {
  assert.ok(validPath([0, 1, 4], 3, 4));
  assert.ok(!validPath([0, 2], 3, 4));
  assert.ok(!validPath([0, 1, 0], 3, 4));
  const letters = [...'hundxxxxxxxx'];
  assert.equal(findPaths(letters, 'hund', 3, 4).length, 0); // n und d sind nicht benachbart (2 → 3)
  const l2 = [...'hunxxdxxxxxx']; // h0 u1 n2 d5
  assert.deepEqual(findPaths(l2, 'hund', 3, 4), [[0, 1, 2, 5]]);
  assert.equal(findPaths(l2, 'hund', 3, 4, new Set([1])).length, 0);
});

test('Medaillen und Münzen', () => {
  assert.equal(salatMedal(0), 'gold');
  assert.equal(salatMedal(1), 'silber');
  assert.equal(salatMedal(3), 'bronze');
  assert.equal(salatCoins(3, 'gold'), 6);
  assert.equal(salatCoins(2, 'silber'), 2);
});

test('Level-Daten: lückenlos aufgeteilt, jedes Wort genau ein Weg', () => {
  const { stages } = JSON.parse(readFileSync(new URL('../public/wortsalat.json', import.meta.url)));
  for (const [s, d] of Object.entries(SALAT_STAGES)) {
    assert.equal(stages[s].length, 50, s);
    const seen = new Set();
    for (const lv of stages[s]) {
      const L = [...lv.l];
      assert.equal(L.length, d.cols * d.rows);
      const cells = lv.w.flatMap((x) => x.p);
      assert.equal(new Set(cells).size, L.length, 'jede Wabe genau einmal');
      for (const x of lv.w) {
        assert.ok(validPath(x.p, d.cols, d.rows));
        assert.equal(x.p.map((i) => L[i]).join(''), x.w);
        assert.equal(findPaths(L, x.w, d.cols, d.rows).length, 1, `${s}: ${x.w} eindeutig`);
        assert.ok(!seen.has(x.w), `${s}: ${x.w} doppelt`);
        seen.add(x.w);
      }
    }
  }
});
