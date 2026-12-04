import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hammingDistance, changedIndex, validateMove, MoveError, wildcardKeys,
  WordGraph, optimalMoves, hint, medal, betterMedal, upper,
} from '../public/js/logic/ladder.js';

const ALLOWED = new Set(['haus', 'maus', 'laus', 'mais', 'mars', 'hast', 'fuß', 'muß', 'mus']);

test('Hamming-Distanz und geänderte Position', () => {
  assert.equal(hammingDistance('haus', 'maus'), 1);
  assert.equal(hammingDistance('haus', 'mais'), 2);
  assert.equal(hammingDistance('haus', 'haus'), 0);
  assert.equal(hammingDistance('haus', 'hau'), Infinity);
  assert.equal(changedIndex('haus', 'hans'), 2);
  assert.equal(changedIndex('haus', 'mais'), -1);
});

test('Umlaute und ß sind eigene Buchstaben', () => {
  assert.equal(hammingDistance('fuß', 'fus'), 1);
  assert.equal(hammingDistance('bär', 'bar'), 1);
  assert.equal(upper('floß'), 'FLOẞ');
  assert.equal(upper('bär'), 'BÄR');
});

test('Zugprüfung: genau ein Buchstabe und Wörterbuch', () => {
  assert.deepEqual(validateMove('haus', 'maus', ALLOWED), { ok: true, index: 0 });
  const multi = validateMove('haus', 'mais', ALLOWED);
  assert.equal(multi.ok, false);
  assert.equal(multi.error, MoveError.MULTIPLE);
  assert.equal(multi.message, 'Mehr als ein Buchstabe geändert');
  const notWord = validateMove('haus', 'xaus', ALLOWED);
  assert.equal(notWord.error, MoveError.NOT_A_WORD);
  assert.equal(notWord.message, 'Kein Wort im Wörterbuch');
  assert.equal(validateMove('haus', 'haus', ALLOWED).error, MoveError.UNCHANGED);
  assert.equal(validateMove('haus', 'hause', ALLOWED).error, MoveError.LENGTH);
  assert.equal(validateMove('muß', 'fuß', ALLOWED).ok, true);
});

test('Wildcard-Schlüssel', () => {
  assert.deepEqual(wildcardKeys('haus'), ['_aus', 'h_us', 'ha_s', 'hau_']);
});

// kalt – halt – hält? Kleiner Graph mit bekanntem kürzesten Weg und Sackgasse.
const G_WORDS = ['kalt', 'halt', 'hall', 'hell', 'held', 'wald', 'walt', 'geld', 'gelb', 'kelt', 'xxxx'];
const G = new WordGraph(G_WORDS);

test('Nachbarn über Wildcard-Buckets', () => {
  assert.deepEqual(G.neighbors('kalt').sort(), ['halt', 'kelt', 'walt']);
  assert.deepEqual(G.neighbors('xxxx'), []);
});

test('BFS: kürzester Weg', () => {
  const p = G.shortestPath('kalt', 'held');
  assert.deepEqual(p, ['kalt', 'halt', 'hall', 'hell', 'held']);
  assert.equal(optimalMoves(G, 'kalt', 'geld'), 5);
  assert.equal(optimalMoves(G, 'kalt', 'kalt'), 0);
  assert.equal(G.shortestPath('kalt', 'xxxx'), null);
  assert.equal(G.shortestPath('kalt', 'hallo'), null);
  // Jeder Schritt ändert genau einen Buchstaben
  for (let i = 1; i < p.length; i++) assert.equal(hammingDistance(p[i - 1], p[i]), 1);
});

test('BFS: Start außerhalb des Graphen (Spieler nutzt seltenes Wort)', () => {
  assert.deepEqual(G.shortestPath('kilt', 'held'), ['kilt', 'kalt', 'halt', 'hall', 'hell', 'held']);
});

test('BFS ist optimal gegenüber Brute Force', () => {
  const dist = G.distancesFrom('kalt');
  for (const w of G_WORDS) {
    const p = G.shortestPath('kalt', w);
    assert.equal(p ? p.length - 1 : undefined, dist.get(w));
  }
});

test('Tipp zeigt die als nächstes zu ändernde Position', () => {
  assert.deepEqual(hint('kalt', 'held', G).index, 0); // k → h
  assert.equal(hint('hall', 'held', G).index, 1); // a → e
  assert.equal(hint('held', 'held', G), null);
  assert.equal(hint('kalt', 'xxxx', G), null);
  // Fallback-Graph, wenn der Rätsel-Graph keinen Weg kennt
  const big = new WordGraph([...G_WORDS, 'xalt', 'xxlt', 'xxxt']);
  const h = hint('kalt', 'xxxx', G, big);
  assert.equal(h.index, 0);
  assert.deepEqual(h.path, ['kalt', 'xalt', 'xxlt', 'xxxt', 'xxxx']);
});

test('Medaillen', () => {
  assert.equal(medal(3, 4), 'platin');
  assert.equal(medal(4, 4), 'gold');
  assert.equal(medal(5, 4), 'silber');
  assert.equal(medal(6, 4), 'bronze');
  assert.equal(medal(12, 4), 'bronze');
  // Mit Tipp höchstens Silber
  assert.equal(medal(3, 4, 1), 'silber');
  assert.equal(medal(4, 4, 1), 'silber');
  assert.equal(medal(6, 4, 1), 'bronze');
  assert.equal(betterMedal('gold', 'silber'), true);
  assert.equal(betterMedal('silber', 'gold'), false);
  assert.equal(betterMedal('bronze', null), true);
});
