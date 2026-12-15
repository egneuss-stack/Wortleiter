import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apply, formula, steps, leaf, node, rechnenMedal, rechnenCoins, solveAll, RECHNEN_STAGES } from '../public/js/logic/rechnen.js';

const data = JSON.parse(readFileSync(new URL('../public/rechnen.json', import.meta.url), 'utf8'));

test('apply: nur natürliche Zahlen', () => {
  assert.deepEqual(apply(7, '+', 3), { v: 10 });
  assert.ok(apply(3, '−', 3).error);
  assert.ok(apply(3, '−', 7).error);
  assert.ok(apply(7, '÷', 2).error);
  assert.deepEqual(apply(8, '÷', 2), { v: 4 });
  assert.deepEqual(apply(36, '√'), { v: 6 });
  assert.ok(apply(35, '√').error);
  assert.deepEqual(apply(12, '²'), { v: 144 });
  assert.ok(apply(200, '×', 200).error);
});

test('formula: Punkt vor Strich, minimale Klammern', () => {
  const a = node(175, '×', leaf(7), leaf(25));
  assert.equal(formula(node(178, '+', a, leaf(3))), '7 × 25 + 3');
  assert.equal(formula(node(250, '×', node(10, '+', leaf(7), leaf(3)), leaf(25))), '(7 + 3) × 25');
  assert.equal(formula(node(4, '−', leaf(9), node(5, '−', leaf(8), leaf(3)))), '9 − (8 − 3)');
  assert.equal(formula(node(12, '+', leaf(9), node(3, '−', leaf(8), leaf(5)))), '9 + 8 − 5');
  assert.equal(formula(node(9, '²', node(3, '÷', leaf(6), leaf(2)))), '(6 ÷ 2)²');
  assert.equal(formula(node(6, '√', leaf(36))), '√36');
  assert.deepEqual(steps(node(178, '+', a, leaf(3))), ['7 × 25 = 175', '175 + 3 = 178']);
});

test('Medaillen und Münzen', () => {
  assert.equal(rechnenMedal(0), 'gold');
  assert.equal(rechnenMedal(0, 1), 'silber');
  assert.equal(rechnenMedal(5), 'silber');
  assert.equal(rechnenMedal(10), 'bronze');
  assert.equal(rechnenMedal(11), null);
  assert.equal(rechnenCoins('gold', 'silber'), 2);
  assert.equal(rechnenCoins('bronze', 'gold'), 0);
});

// Formel ohne Unicode-Zeichen nachrechnen
const evalFormula = (f) => Function(`return ${f.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
  .replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/√\(/g, 'Math.sqrt(').replace(/(\d+|\))²/g, '$1**2')}`)();

test('Daten: 3 × 40 Aufgaben, Lösung stimmt und nutzt nur gegebene Zahlen', () => {
  for (const [stage, d] of Object.entries(RECHNEN_STAGES)) {
    const levels = data.stages[stage];
    assert.equal(levels.length, 40, stage);
    for (const lv of levels) {
      assert.ok(lv.t >= d.target[0] && lv.t <= d.target[1], `${stage} ${lv.t}`);
      const [expr, t] = lv.f.split(' = ');
      assert.equal(Number(t), lv.t);
      assert.equal(evalFormula(expr), lv.t, lv.f);
      const used = expr.match(/\d+/g).map(Number);
      const pool = [...lv.n];
      for (const x of used) {
        const i = pool.indexOf(x);
        assert.ok(i >= 0, `${lv.f} nutzt ${x} nicht aus ${lv.n}`);
        pool.splice(i, 1);
      }
      if (d.unary) assert.match(lv.f, /[²√]/);
    }
  }
});

test('Schwer: Zielzahl ohne x²/√ nicht erreichbar', () => {
  for (const lv of data.stages.schwer.slice(0, 10)) assert.ok(!solveAll(lv.n).has(lv.t), `${lv.n} → ${lv.t}`);
});
