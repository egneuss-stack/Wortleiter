import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KOFFER_ITEMS, KOFFER_STAGES, kofferMedal, kofferCoins, appPick, kofferSentence } from '../public/js/logic/koffer.js';

test('Gegenstände: genug und eindeutig', () => {
  assert.equal(KOFFER_ITEMS.length, KOFFER_STAGES.schwer.items);
  assert.equal(new Set(KOFFER_ITEMS.map((x) => x.n)).size, KOFFER_ITEMS.length);
  assert.equal(new Set(KOFFER_ITEMS.map((x) => x.e)).size, KOFFER_ITEMS.length);
  for (const d of Object.values(KOFFER_STAGES)) assert.ok(d.items <= KOFFER_ITEMS.length && d.medals.gold < d.items);
});

test('appPick wählt nur freie Teile', () => {
  const packed = [0, 1, 2];
  for (let k = 0; k < 100; k++) {
    const p = appPick(packed, 4);
    assert.equal(p, 3);
  }
  assert.equal(appPick([0, 1, 2, 3], 4), null);
});

test('Medaillen, Münzen, Satz', () => {
  assert.equal(kofferMedal(4, 'leicht'), null);
  assert.equal(kofferMedal(5, 'leicht'), 'bronze');
  assert.equal(kofferMedal(12, 'leicht'), 'gold');
  assert.equal(kofferMedal(11, 'leicht'), 'silber');
  assert.equal(kofferCoins(9, 6), 3);
  assert.equal(kofferCoins(3, 6), 0);
  assert.equal(kofferSentence({ n: 'Teddy' }, true), 'Ich packe meinen Koffer und nehme mit: Teddy');
  assert.equal(kofferSentence({ n: 'Ball' }, false), 'Ich packe meinen Koffer und nehme mit: … und Ball');
});
