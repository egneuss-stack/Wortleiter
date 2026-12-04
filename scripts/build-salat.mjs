#!/usr/bin/env node
// Erzeugt public/wortsalat.json: je Stufe 50 Level. Das Raster wird lückenlos in die gesuchten
// Wörter zerlegt; jedes gesuchte Wort hat genau einen Weg. Bonuswörter (alle anderen gültigen
// Wörter, die sich im Raster wischen lassen) werden vorberechnet.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALAT_STAGES, neighbors, findPaths } from '../public/js/logic/salat.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = 50;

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
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Wortpool
const pool = {};
for (const w of new Set(readFileSync(join(ROOT, 'data/wortsalat/nomen.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean))) {
  (pool[[...w].length] ||= []).push(w);
}
// Wörterbuch für Bonuswörter (3–8)
const allowed = new Set();
for (let n = 3; n <= 8; n++) for (const w of JSON.parse(readFileSync(join(ROOT, `public/words/allowed-${n}.json`), 'utf8'))) allowed.add(w);
const prefixes = new Set();
for (const w of allowed) for (let k = 1; k <= w.length; k++) prefixes.add(w.slice(0, k));
for (const list of Object.values(pool)) for (const w of list) { allowed.add(w); for (let k = 1; k <= w.length; k++) prefixes.add(w.slice(0, k)); }

/** Mögliche Längen-Kombinationen für eine Stufe. */
function combos(d) {
  const total = d.cols * d.rows;
  const out = [];
  const [lo, hi] = d.lengths;
  (function go(rest, min, acc) {
    if (acc.length > d.words[1]) return;
    if (rest === 0) { if (acc.length >= d.words[0]) out.push(acc); return; }
    for (let l = min; l <= Math.min(hi, rest); l++) go(rest - l, l, [...acc, l]);
  })(total, lo, []);
  return out;
}

/** Zerlegt das Raster zufällig in Wege der gegebenen Längen. */
function partition(cols, rows, lengths, r) {
  const n = cols * rows;
  const owner = new Array(n).fill(-1);
  const paths = [];
  const free = (i) => owner[i] === -1;
  function componentsOk(minLen) {
    const seen = new Set();
    for (let i = 0; i < n; i++) {
      if (!free(i) || seen.has(i)) continue;
      let size = 0;
      const stack = [i]; seen.add(i);
      while (stack.length) { const x = stack.pop(); size++; for (const y of neighbors(x, cols, rows)) if (free(y) && !seen.has(y)) { seen.add(y); stack.push(y); } }
      if (size < minLen) return false;
    }
    return true;
  }
  let budget = 4000;
  function place(rest) {
    if (!rest.length) return true;
    if (--budget < 0) return false;
    // Startwabe: die freie Wabe mit den wenigsten freien Nachbarn
    let start = -1; let best = 9;
    for (let i = 0; i < n; i++) if (free(i)) { const d = neighbors(i, cols, rows).filter(free).length; if (d < best) { best = d; start = i; } }
    for (const L of shuffle([...new Set(rest)], r)) {
      const restAfter = [...rest]; restAfter.splice(restAfter.indexOf(L), 1);
      const path = [start];
      owner[start] = paths.length;
      const ok = (function grow() {
        if (path.length === L) {
          if (!componentsOk(restAfter.length ? Math.min(...restAfter) : 1)) return false;
          paths.push([...path]);
          if (place(restAfter)) return true;
          paths.pop();
          return false;
        }
        for (const nb of shuffle(neighbors(path[path.length - 1], cols, rows).filter(free), r)) {
          owner[nb] = paths.length; path.push(nb);
          if (grow()) return true;
          path.pop(); owner[nb] = -1;
          if (budget < 0) return false;
        }
        return false;
      })();
      if (ok) return true;
      owner[start] = -1;
    }
    return false;
  }
  return place(lengths) ? paths : null;
}

/** Alle gültigen Wörter (3–8), die sich im Raster wischen lassen. */
function allWords(letters, cols, rows) {
  const found = new Set();
  const used = new Set();
  function go(i, s) {
    const t = s + letters[i];
    if (!prefixes.has(t)) return;
    used.add(i);
    if (t.length >= 3 && allowed.has(t)) found.add(t);
    if (t.length < 8) for (const n of neighbors(i, cols, rows)) if (!used.has(n)) go(n, t);
    used.delete(i);
  }
  for (let i = 0; i < letters.length; i++) go(i, '');
  return found;
}

const out = { stages: {} };
for (const [stage, d] of Object.entries(SALAT_STAGES)) {
  const r = rng({ leicht: 11, mittel: 22, schwer: 33 }[stage]);
  const options = combos(d);
  const usedWords = new Set();
  const levels = [];
  let tries = 0;
  while (levels.length < LEVELS) {
    if (++tries > 20000) throw new Error(`${stage}: zu wenige passende Level`);
    const lengths = shuffle(options[Math.floor(r() * options.length)], r);
    const paths = partition(d.cols, d.rows, lengths, r);
    if (!paths) continue;
    const words = [];
    for (const p of paths) {
      const cand = shuffle((pool[p.length] || []).filter((w) => !usedWords.has(w) && !words.includes(w)), r);
      if (!cand.length) break;
      words.push(cand[0]);
    }
    if (words.length !== paths.length) continue;
    const letters = new Array(d.cols * d.rows);
    paths.forEach((p, k) => {
      const w = [...words[k]];
      const seq = r() < 0.5 ? p : [...p].reverse();
      seq.forEach((cell, j) => { letters[cell] = w[j]; });
      paths[k] = seq;
    });
    // Jedes gesuchte Wort genau einmal im Raster
    if (words.some((w) => findPaths(letters, w, d.cols, d.rows).length !== 1)) continue;
    const targets = new Set(words);
    const bonus = [...allWords(letters, d.cols, d.rows)].filter((w) => !targets.has(w)).sort();
    words.forEach((w) => usedWords.add(w));
    levels.push({ l: letters.join(''), w: words.map((w, k) => ({ w, p: paths[k] })), b: bonus });
  }
  out.stages[stage] = levels;
  const avgBonus = (levels.reduce((a, x) => a + x.b.length, 0) / levels.length).toFixed(1);
  console.log(`${stage}: ${levels.length} Level, ${usedWords.size} Wörter, Ø ${avgBonus} Bonuswörter, ${tries} Versuche`);
}
writeFileSync(join(ROOT, 'public/wortsalat.json'), JSON.stringify(out));
