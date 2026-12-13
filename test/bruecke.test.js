import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRUECKE_STAGES, checkAnswer, compounds, brueckeMedal, brueckeCoins, nextReveal } from '../public/js/logic/bruecke.js';

const p = { a: 'sonne', af: 'n', s: 'blume', sf: 'n', b: 'topf', alt: ['rose'] };

test('Antwort prüfen', () => {
  assert.equal(checkAnswer('blume', p), 'main');
  assert.equal(checkAnswer('rose', p), 'alt');
  assert.equal(checkAnswer('baum', p), null);
});

test('Zusammengesetzte Wörter mit Fuge', () => {
  assert.deepEqual(compounds(p), ['Sonne(n)blume', 'Blume(n)topf']);
  assert.deepEqual(compounds({ a: 'haus', af: '', s: 'tür', sf: '', b: 'schloss' }), ['Haustür', 'Türschloss']);
});

test('Medaillen, Münzen, Aufdecken', () => {
  assert.equal(brueckeMedal(0, false), 'gold');
  assert.equal(brueckeMedal(1, false), 'silber');
  assert.equal(brueckeMedal(2, false), 'bronze');
  assert.equal(brueckeMedal(0, true), 'bronze');
  assert.equal(brueckeCoins('gold', false), 5);
  assert.equal(brueckeCoins('silber', false), 3);
  assert.equal(brueckeCoins('bronze', true), 0);
  assert.equal(nextReveal(3, [0]), 1);
  assert.equal(nextReveal(2, [0, 1]), null);
});

test('Rätsel-Daten: 40 je Stufe, Längen passen, Lösungen eindeutig', () => {
  const { stages } = JSON.parse(readFileSync(new URL('../public/brueckenwort.json', import.meta.url)));
  const seen = new Set();
  for (const [s, d] of Object.entries(BRUECKE_STAGES)) {
    assert.equal(stages[s].length, 40, s);
    for (const x of stages[s]) {
      const n = [...x.s].length;
      assert.ok(n >= d.lengths[0] && n <= d.lengths[1], `${s}: ${x.s}`);
      assert.ok(!seen.has(x.s), `${x.s} doppelt`);
      seen.add(x.s);
      assert.ok(x.a && x.b);
    }
  }
});
