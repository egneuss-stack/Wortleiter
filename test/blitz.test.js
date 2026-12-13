import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLITZ_STAGES, canBuild, wordPoints, scoreWord, blitzMedal, blitzCoins } from '../public/js/logic/blitz.js';

test('Wort aus Buchstaben bilden (Mehrfachbuchstaben zählen)', () => {
  assert.ok(canBuild('halt', 'hantel'));
  assert.ok(!canBuild('hall', 'hantel'));
  assert.ok(canBuild('ebbe', 'ebbeen'));
  assert.ok(!canBuild('x', 'hantel'));
});

test('Punkte und Volltreffer', () => {
  assert.deepEqual([3, 4, 5, 6, 7, 8].map((n) => wordPoints('a'.repeat(n))), [1, 2, 4, 6, 10, 10]);
  assert.equal(scoreWord('hantel', 'lhetna'), 11);
  assert.equal(scoreWord('halt', 'lhetna'), 2);
});

test('Medaille und Münzen bei Verbesserung', () => {
  const t = { bronze: 5, silber: 10, gold: 20 };
  assert.equal(blitzMedal(4, t), null);
  assert.equal(blitzMedal(5, t), 'bronze');
  assert.equal(blitzMedal(20, t), 'gold');
  assert.equal(blitzCoins('gold', null), 5);
  assert.equal(blitzCoins('gold', 'silber'), 2);
  assert.equal(blitzCoins('silber', 'gold'), 0);
});

test('Level-Daten: 30 je Stufe, Volltreffer möglich, Grenzen steigend', () => {
  const { stages } = JSON.parse(readFileSync(new URL('../public/wortblitz.json', import.meta.url)));
  for (const [s, d] of Object.entries(BLITZ_STAGES)) {
    assert.equal(stages[s].length, 30, s);
    for (const lv of stages[s]) {
      assert.equal([...lv.l].length, d.letters);
      assert.ok(lv.w.includes(lv.full), `${s}: Volltreffer ${lv.full}`);
      assert.ok(lv.w.every((w) => canBuild(w, lv.l)));
      assert.ok(lv.t.bronze < lv.t.silber && lv.t.silber < lv.t.gold, `${s}: Grenzen ${JSON.stringify(lv.t)}`);
      assert.ok(lv.c.every((i) => lv.w[i]));
    }
  }
});
