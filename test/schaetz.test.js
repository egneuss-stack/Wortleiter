import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schaetzMedal, deviation, formatDeviation, schaetzPoints, SCHAETZ_COINS } from '../public/js/logic/schaetz.js';

test('Leicht/Mittel: Gold unter 10 %, Silber bis 20 %, Bronze bis 50 %, sonst nichts', () => {
  assert.equal(schaetzMedal(330, 330, 'leicht'), 'gold');
  assert.equal(schaetzMedal(300, 330, 'leicht'), 'gold'); // 9,1 %
  assert.equal(schaetzMedal(90, 100, 'mittel'), 'silber'); // genau 10 % → nicht mehr „unter 10 %“
  assert.equal(schaetzMedal(120, 100, 'mittel'), 'silber');
  assert.equal(schaetzMedal(121, 100, 'mittel'), 'bronze');
  assert.equal(schaetzMedal(150, 100, 'leicht'), 'bronze');
  assert.equal(schaetzMedal(151, 100, 'leicht'), null);
  assert.equal(schaetzMedal(49, 100, 'leicht'), null);
});

test('Schwer: Gold unter 20 %, Silber bis 40 %, Bronze bis Faktor 2', () => {
  assert.equal(schaetzMedal(85, 100, 'schwer'), 'gold');
  assert.equal(schaetzMedal(140, 100, 'schwer'), 'silber');
  assert.equal(schaetzMedal(200, 100, 'schwer'), 'bronze');
  assert.equal(schaetzMedal(50, 100, 'schwer'), 'bronze');
  assert.equal(schaetzMedal(201, 100, 'schwer'), null);
  assert.equal(schaetzMedal(49, 100, 'schwer'), null);
  assert.equal(schaetzMedal(3, 2, 'schwer'), 'bronze');
});

test('Abweichung und Text', () => {
  assert.equal(deviation(300, 330).toFixed(3), '0.091');
  assert.equal(formatDeviation(0), 'genau richtig');
  assert.equal(formatDeviation(0.0909), '9,1 % daneben');
  assert.equal(formatDeviation(0.456), '46 % daneben');
});

test('Punkte und Münzen', () => {
  assert.equal(schaetzPoints({ 1: { medal: 'gold' }, 2: { medal: 'bronze' }, 3: { medal: null } }), 4);
  assert.deepEqual(SCHAETZ_COINS, { gold: 5, silber: 3, bronze: 1 });
});

test('Fragen-Daten: je 40, positive ganze Zahlen', () => {
  const { stages } = JSON.parse(readFileSync(new URL('../public/schaetzma.json', import.meta.url)));
  for (const s of ['leicht', 'mittel', 'schwer']) {
    assert.equal(stages[s].length, 40, s);
    for (const x of stages[s]) assert.ok(Number.isInteger(x.a) && x.a > 0 && x.q && x.u && x.hint && x.fact, x.q);
  }
});
