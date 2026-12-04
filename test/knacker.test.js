import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreGuess, knackerMedal, knackerPoints, lockedLetters, nextReveal, keyboardState, KNACKER_STAGES } from '../public/js/logic/knacker.js';


test('Färbung: grün, gelb, grau', () => {
  assert.deepEqual(scoreGuess('hund', 'hand'), ['green', 'grey', 'green', 'green']);
  assert.deepEqual(scoreGuess('dahn', 'hand'), ['yellow', 'green', 'yellow', 'yellow']);
});

test('Doppelte Buchstaben: nur so oft markiert, wie sie vorkommen', () => {
  // WAND hat ein N: N an Stelle 3 grün, zweites N grau
  assert.deepEqual(scoreGuess('wann', 'wand'), ['green', 'green', 'green', 'grey']);
  // NASE hat ein N: erstes N gelb, zweites grau
  assert.deepEqual(scoreGuess('wann', 'nase'), ['grey', 'green', 'yellow', 'grey']);
  // Grün hat Vorrang: TELLER hat zwei L
  assert.deepEqual(scoreGuess('llllll', 'teller'), ['grey', 'grey', 'green', 'green', 'grey', 'grey']);
  // Zwei vorhandene Buchstaben, beide falsch platziert → beide gelb
  assert.deepEqual(scoreGuess('nnaaxx', 'xannax'), ['yellow', 'yellow', 'yellow', 'yellow', 'yellow', 'green']);
  // Lösung HAND, geraten NANN: nur ein N vorhanden → genau eines markiert
  assert.deepEqual(scoreGuess('nann', 'hand'), ['grey', 'green', 'green', 'grey']);
});

test('Medaillen nach Versuchen, Tipp höchstens Silber', () => {
  assert.equal(knackerMedal(1), 'gold');
  assert.equal(knackerMedal(4), 'gold');
  assert.equal(knackerMedal(5), 'silber');
  assert.equal(knackerMedal(6), 'silber');
  assert.equal(knackerMedal(7), 'bronze');
  assert.equal(knackerMedal(20), 'bronze');
  assert.equal(knackerMedal(3, 1), 'silber');
  assert.equal(knackerMedal(8, 1), 'bronze');
  // Leicht: Gold nur bis 3 Versuche
  assert.equal(knackerMedal(3, 0, 'leicht'), 'gold');
  assert.equal(knackerMedal(4, 0, 'leicht'), 'silber');
  assert.equal(knackerMedal(4, 0, 'schwer'), 'gold');
  assert.equal(knackerMedal(6, 0, 'leicht'), 'silber');
  assert.equal(knackerMedal(7, 0, 'leicht'), 'bronze');
  assert.equal(knackerPoints({ 1: { medal: 'gold' }, 2: { medal: 'bronze' }, 3: { gaveUp: true, medal: null } }), 4);
});

test('Gefundene Buchstaben bleiben stehen, Tipp deckt nächste Stelle auf', () => {
  const rows = [{ guess: 'hund', score: scoreGuess('hund', 'hand') }];
  assert.deepEqual(lockedLetters(rows, 'hand'), ['h', null, 'n', 'd']);
  assert.equal(nextReveal(lockedLetters(rows, 'hand')), 1);
  assert.deepEqual(lockedLetters(rows, 'hand', [1]), ['h', 'a', 'n', 'd']);
  assert.equal(nextReveal(['h', 'a', 'n', 'd']), null);
  const kb = keyboardState([{ guess: 'nase', score: scoreGuess('nase', 'hand') }, { guess: 'hand', score: scoreGuess('hand', 'hand') }]);
  assert.equal(kb.n, 'green');
  assert.equal(kb.s, 'grey');
});

test('Wortknacker-Daten: 3 × 40 gültige, eindeutige Wörter', () => {
  const d = JSON.parse(readFileSync('public/knacker.json', 'utf8'));
  const all = new Set();
  for (const [k, st] of Object.entries(KNACKER_STAGES)) {
    const allowed = new Set(JSON.parse(readFileSync(`public/words/allowed-${st.length}.json`, 'utf8')));
    assert.equal(d.stages[k].length, 40, k);
    for (const w of d.stages[k]) {
      assert.equal(w.length, st.length, w);
      assert.ok(allowed.has(w), w);
      assert.ok(!all.has(w), `doppelt: ${w}`);
      all.add(w);
    }
  }
});
