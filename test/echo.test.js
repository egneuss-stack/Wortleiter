import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ECHO_STAGES, ECHO_FIELDS, echoMedal, echoCoins, echoTiming, extend } from '../public/js/logic/echo.js';

test('Stufen haben genug Felder mit Farbe, Symbol und Ton', () => {
  for (const d of Object.values(ECHO_STAGES)) assert.ok(d.fields <= ECHO_FIELDS.length);
  assert.equal(new Set(ECHO_FIELDS.map((f) => f.sym)).size, ECHO_FIELDS.length);
});

test('Medaillen und Münzen', () => {
  assert.equal(echoMedal(4, 'leicht'), null);
  assert.equal(echoMedal(5, 'leicht'), 'bronze');
  assert.equal(echoMedal(12, 'leicht'), 'gold');
  assert.equal(echoMedal(9, 'schwer'), 'gold');
  assert.equal(echoCoins(8, 5), 3);
  assert.equal(echoCoins(4, 5), 0);
});

test('Tempo wird schneller, aber nicht beliebig', () => {
  assert.ok(echoTiming(10).on < echoTiming(1).on);
  assert.equal(echoTiming(100).on, 260);
});

test('extend hängt ein gültiges Feld an', () => {
  let s = [];
  for (let i = 0; i < 50; i++) s = extend(s, 6);
  assert.equal(s.length, 50);
  assert.ok(s.every((x) => x >= 0 && x < 6));
});
