#!/usr/bin/env node
// Erzeugt public/rechnen.json: je Stufe 40 Aufgaben für Clever-Rechnen. Jede Zielzahl ist mit den
// gegebenen Zahlen exakt erreichbar (vollständige Suche); gespeichert wird ein kürzester Lösungsweg.
// Schwer: Die Zielzahl ist mit + − × ÷ allein NICHT erreichbar, x² oder √ werden also gebraucht.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECHNEN_STAGES, solveAll, formula, steps } from '../public/js/logic/rechnen.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = 40;
const MIN_STEPS = { leicht: 2, mittel: 3, schwer: 3 };
const MAX_STEPS = { leicht: 3, mittel: 4, schwer: 5 };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (a, r) => a[Math.floor(r() * a.length)];
const smalls = (k, r) => Array.from({ length: k }, () => 1 + Math.floor(r() * 10));

function numbers(stage, r) {
  if (stage === 'leicht') return smalls(6, r);
  if (stage === 'mittel') return [...smalls(5, r), pick([25, 50, 75, 100], r)];
  // Schwer: 4 kleine Zahlen + 1 Quadratzahl. Mit 6 Zahlen wäre fast jede Zielzahl auch ohne x²/√ machbar.
  return [...smalls(4, r).map((x) => (x === 1 ? 2 : x)), pick([16, 25, 36, 49, 64, 81], r)];
}

const out = { stages: {} };
for (const [stage, d] of Object.entries(RECHNEN_STAGES)) {
  const r = rng({ leicht: 11, mittel: 22, schwer: 33 }[stage]);
  const levels = [];
  const seenSets = new Set();
  let tries = 0;
  while (levels.length < LEVELS) {
    if (++tries > 5000) throw new Error(`${stage}: nur ${levels.length} Aufgaben`);
    const nums = numbers(stage, r).sort((a, b) => a - b);
    const key = nums.join(',');
    if (seenSets.has(key) || new Set(nums).size < nums.length - 1) continue; // höchstens ein Doppel
    const plain = solveAll(nums);
    let cands;
    if (d.unary) {
      const full = solveAll(nums, { unary: true, maxUnary: 1 });
      cands = [...full.entries()].filter(([v, s]) => v >= d.target[0] && v <= d.target[1] && !plain.has(v) && s.steps <= MAX_STEPS[stage]);
    } else {
      cands = [...plain.entries()].filter(([v, s]) => v >= d.target[0] && v <= d.target[1] && s.steps >= MIN_STEPS[stage] && s.steps <= MAX_STEPS[stage]);
    }
    if (!cands.length) continue;
    const [t, s] = pick(cands, r);
    seenSets.add(key);
    // Zahlen gemischt anzeigen
    const shown = [...nums].sort(() => r() - 0.5);
    levels.push({ n: shown, t, f: `${formula(s.e)} = ${t}`, s: steps(s.e) });
  }
  out.stages[stage] = levels;
  const avg = (levels.reduce((a, x) => a + x.s.length, 0) / levels.length).toFixed(1);
  console.log(`${stage}: ${levels.length} Aufgaben · Ø ${avg} Schritte · z. B. ${levels[0].n.join(' ')} → ${levels[0].f}`);
}
writeFileSync(join(ROOT, 'public/rechnen.json'), JSON.stringify(out));
