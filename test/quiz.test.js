import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkGuess, QuizError, wordHintCost, quizCoins, validateChain, QUIZ_STAGES, stepPosition } from '../public/js/logic/quiz.js';

const allowed = new Set(['gern', 'kern', 'korn', 'dorn', 'garn', 'gerd']);

test('Wortquiz: Rateversuch prüfen', () => {
  assert.deepEqual(checkGuess('gerd', 'gern', 'gern', allowed), { ok: true });
  assert.equal(checkGuess('gern', 'garn', 'kern', allowed).error, QuizError.WRONG);
  assert.equal(checkGuess('gern', 'gerx', 'kern', allowed).error, QuizError.NOT_A_WORD);
  assert.equal(checkGuess('gern', 'korn', 'kern', allowed).error, QuizError.DISTANCE);
  assert.equal(checkGuess('gern', 'gern', 'kern', allowed).error, QuizError.SAME);
  assert.equal(stepPosition('gern', 'kern'), 0);
});

test('Wortquiz: Tipp-Preise und Münzen', () => {
  assert.equal(wordHintCost(false), 25);
  assert.equal(wordHintCost(true), 15);
  assert.equal(quizCoins({ firstTime: true, levelDone: false, hintsUsed: 0 }), 1);
  assert.equal(quizCoins({ firstTime: true, levelDone: true, hintsUsed: 0 }), 4);
  assert.equal(quizCoins({ firstTime: true, levelDone: true, hintsUsed: 1 }), 1);
  assert.equal(quizCoins({ firstTime: false, levelDone: true, hintsUsed: 0 }), 0);
});

test('Wortquiz: Kettenprüfung findet Fehler', () => {
  assert.deepEqual(validateChain(['gerd', ['gern', 'x'], ['kern', 'y']], allowed), []);
  assert.ok(validateChain(['gerd', ['gern', 'x'], ['korn', 'y']], allowed).length);
  assert.ok(validateChain(['gerd', ['gern', ''], ['gern', 'y']], allowed).length >= 2);
});

test('Wortquiz: alle Rätsel gültig (3 Stufen × 20)', () => {
  const quiz = JSON.parse(readFileSync('public/quiz.json', 'utf8'));
  const sets = {};
  const words = (n) => (sets[n] ||= new Set(JSON.parse(readFileSync(`public/words/allowed-${n}.json`, 'utf8'))));
  const expect = { einfach: [4, 4], mittel: [4, 6], schwer: [5, 6] };
  for (const stage of Object.keys(QUIZ_STAGES)) {
    const list = quiz.stages[stage];
    assert.equal(list.length, 20, stage);
    const starts = new Set();
    for (const p of list) {
      assert.equal(p.s.length, expect[stage][0], `${stage} ${p.s}`);
      assert.equal(p.steps.length, expect[stage][1], `${stage} ${p.s}`);
      assert.deepEqual(validateChain([p.s, ...p.steps.map((x) => [x.w, x.c])], words(p.s.length)), [], `${stage} ${p.s}`);
      starts.add(p.s);
    }
    assert.equal(starts.size, 20, `${stage}: Startwörter eindeutig`);
  }
});
