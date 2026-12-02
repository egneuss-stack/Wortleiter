import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WordGraph } from '../public/js/logic/ladder.js';
import {
  coinsForMove, strongHint, payForHint, buy, shareText, summarize, HINT_COST,
} from '../public/js/logic/economy.js';
import { parseWiktionary, cleanWikitext } from '../public/js/logic/meaning.js';

test('Münzen: je neu richtiger Buchstabe eine Münze, nur einmal pro Position', () => {
  assert.deepEqual(coinsForMove('kalt', 'halt', 'held'), { coins: 1, positions: [0] });
  assert.deepEqual(coinsForMove('halt', 'hall', 'held'), { coins: 0, positions: [] });
  assert.deepEqual(coinsForMove('hall', 'hell', 'held'), { coins: 1, positions: [1] });
  // schon bezahlt → nichts
  assert.equal(coinsForMove('kalt', 'halt', 'held', [0]).coins, 0);
  // Buchstabe war schon richtig → nichts
  assert.equal(coinsForMove('halt', 'hilt', 'held').coins, 0);
});

test('Starker Tipp nennt Position, Buchstabe und nächstes Wort', () => {
  const g = new WordGraph(['kalt', 'halt', 'hall', 'hell', 'held']);
  const h = strongHint('kalt', 'held', g);
  assert.deepEqual({ index: h.index, letter: h.letter, next: h.next, remaining: h.remaining },
    { index: 0, letter: 'h', next: 'halt', remaining: 4 });
  assert.equal(strongHint('held', 'held', g), null);
});

test('Tipp bezahlen: erst Vorrat, dann Münzen, sonst abgelehnt', () => {
  assert.deepEqual(payForHint({ coins: 0, tips: 2 }).wallet, { coins: 0, tips: 1 });
  assert.deepEqual(payForHint({ coins: 20, tips: 0 }).wallet, { coins: 20 - HINT_COST, tips: 0 });
  const no = payForHint({ coins: 10, tips: 0 });
  assert.equal(no.ok, false);
  assert.equal(no.missing, 5);
});

test('Shop', () => {
  const w = { coins: 70, tips: 0, themes: ['standard'] };
  assert.deepEqual(buy(w, { kind: 'tip' }).wallet, { ...w, coins: 55, tips: 1 });
  const t = buy(w, { kind: 'theme', id: 'ozean' });
  assert.equal(t.ok, true);
  assert.equal(t.wallet.coins, 10);
  assert.equal(buy(t.wallet, { kind: 'theme', id: 'ozean' }).ok, false); // schon gekauft
  assert.equal(buy(w, { kind: 'theme', id: 'gold' }).ok, false); // zu teuer
  assert.equal(buy({ ...w, coins: 5 }, { kind: 'tip' }).ok, false);
});

test('Teilen-Text verrät keine Wörter', () => {
  const t = shareText({ title: '2.12.2026', moves: 4, optimum: 4, stars: 3, ladder: ['kalt', 'halt', 'hall', 'hell', 'held'], goal: 'held', url: 'https://x' });
  assert.ok(!/kalt|held|KALT|HELD/.test(t));
  assert.ok(t.includes('⭐⭐⭐ 4 Züge (optimal 4)'));
  assert.ok(t.includes('🟩🟩🟩🟩'));
  assert.equal(t.split('\n').length, 2 + 5 + 1);
});

test('Statistik', () => {
  const s = summarize([
    { difficulty: 'leicht', moves: 3, optimum: 3, stars: 3 },
    { difficulty: 'leicht', moves: 5, optimum: 3, stars: 1 },
    { difficulty: 'mittel', gaveUp: true },
  ]);
  assert.equal(s.played, 3);
  assert.equal(s.solved, 2);
  assert.equal(s.gaveUp, 1);
  assert.deepEqual(s.stars, { 1: 1, 2: 0, 3: 1 });
  assert.equal(s.byDifficulty.leicht.overSum, 2);
  assert.equal(s.perfectRate, 0.5);
});

// Beispiel im Format des deutschen Wiktionary
const HAUS = `{{Siehe auch|[[haus]]}}
== Haus ({{Sprache|Deutsch}}) ==
=== {{Wortart|Substantiv|Deutsch}}, {{n}} ===
{{Deutsch Substantiv Übersicht
|Genus=n
|Nominativ Singular=Haus
}}
{{Worttrennung}}
:Haus, {{Pl.}} Häu·ser
{{Bedeutungen}}
:[1] [[Gebäude]], das [[Mensch]]en zum [[Wohnen]] dient<ref>Duden</ref>
:[2] {{K|übertragen}} die [[Familie|Familienmitglieder]] oder ''Bewohner'' eines Hauses
:[2a] [[Dynastie]]
{{Herkunft}}
:von althochdeutsch ''hūs''

== Haus ({{Sprache|Englisch}}) ==
{{Bedeutungen}}
:[1] falsch, englisch
`;

const SAGT = `== sagt ({{Sprache|Deutsch}}) ==
=== {{Wortart|Konjugierte Form|Deutsch}} ===
{{Worttrennung}}
:sagt
{{Grammatische Merkmale}}
* 3. Person Singular Indikativ Präsens Aktiv des Verbs '''[[sagen]]'''
{{Grundformverweis Konj|sagen}}
`;

test('Wiktionary: Bedeutungen aus deutschem Abschnitt', () => {
  const r = parseWiktionary(HAUS);
  assert.deepEqual(r.meanings, [
    'Gebäude, das Menschen zum Wohnen dient',
    '(übertragen) die Familienmitglieder oder Bewohner eines Hauses',
    'Dynastie',
  ]);
  assert.equal(r.baseForm, null);
});

test('Wiktionary: Grundformverweis bei gebeugten Formen', () => {
  const r = parseWiktionary(SAGT);
  assert.deepEqual(r.meanings, []);
  assert.equal(r.baseForm, 'sagen');
  assert.deepEqual(parseWiktionary('== x ({{Sprache|Englisch}}) =='), { meanings: [], baseForm: null });
});

test('Wikitext bereinigen', () => {
  assert.equal(cleanWikitext("[[a|b]] und [[c]] ''d''"), 'b und c d');
});
