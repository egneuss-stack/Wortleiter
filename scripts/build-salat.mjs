#!/usr/bin/env node
// Erzeugt public/wortsalat.json: je Stufe 50 Level. Die gesuchten Wörter überkreuzen sich
// (teilen sich Waben mit gleichem Buchstaben); übrige Waben bekommen Füllbuchstaben.
// Bonuswörter = häufige Wörter (Grundformen-Listen), die sich im Raster wischen lassen.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALAT_STAGES, neighbors } from '../public/js/logic/salat.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = 50;
const MIN_COVER = 0.7; // mindestens so viele Waben gehören zu gesuchten Wörtern
const MAX_BONUS = { leicht: 8, mittel: 14, schwer: 26, mega: Infinity };
const FILLER = 'eeeeennnnriisssattdhulgcmobkfwz';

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

// Gesuchte Wörter: handverlesene Nomen
const nouns = [...new Set(readFileSync(join(ROOT, 'data/wortsalat/nomen.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean))];
// Häufige Wörter (Grundformen + Nomen): steuern nur die Level-Auswahl (zu viele → Level verworfen),
// damit die bisherigen Level unverändert bleiben.
const dict = new Set(nouns.filter((w) => [...w].length <= 8));
for (let n = 3; n <= 8; n++) for (const w of JSON.parse(readFileSync(join(ROOT, `public/words/base-${n}.json`), 'utf8'))) dict.add(w);
// Als Bonuswort zählt jedes gültige Wort (auch gebeugte Formen wie Mehrzahl oder Verbformen).
const full = new Set(dict);
for (let n = 3; n <= 8; n++) for (const w of JSON.parse(readFileSync(join(ROOT, `public/words/allowed-${n}.json`), 'utf8'))) full.add(w);
const prefixesOf = (set) => { const s = new Set(); for (const w of set) for (let k = 1; k <= w.length; k++) s.add(w.slice(0, k)); return s; };
const DICTS = { base: { words: dict, prefixes: prefixesOf(dict) }, full: { words: full, prefixes: prefixesOf(full) } };

/** Weg für `word` suchen, der vorhandene Buchstaben nur bei Gleichheit kreuzt. */
function placeWord(grid, word, cols, rows, r, mustCross) {
  const w = [...word];
  const n = grid.length;
  let budget = 3000;
  const path = [];
  const used = new Set();
  function go(i, k) {
    if (--budget < 0) return false;
    if (used.has(i)) return false;
    if (grid[i] !== null && grid[i] !== w[k]) return false;
    path.push(i); used.add(i);
    if (k === w.length - 1) {
      const cross = path.filter((c) => grid[c] !== null).length;
      const fresh = path.length - cross;
      if (fresh >= 1 && (!mustCross || cross >= 1)) return true;
    } else {
      for (const nb of shuffle(neighbors(i, cols, rows), r)) if (go(nb, k + 1)) return true;
    }
    path.pop(); used.delete(i);
    return false;
  }
  for (const s of shuffle([...Array(n).keys()], r)) if (go(s, 0)) return [...path];
  return null;
}

/** Alle Wörterbuch-Wörter (3–8), die sich im Raster wischen lassen. */
function allWords(letters, cols, rows, { words: dictWords, prefixes } = DICTS.base) {
  const found = new Set();
  const used = new Set();
  function go(i, s) {
    const t = s + letters[i];
    if (!prefixes.has(t)) return;
    used.add(i);
    if (t.length >= 3 && dictWords.has(t)) found.add(t);
    if (t.length < 8) for (const nb of neighbors(i, cols, rows)) if (!used.has(nb)) go(nb, t);
    used.delete(i);
  }
  for (let i = 0; i < letters.length; i++) go(i, '');
  return found;
}

/** Wie oft lässt sich `word` im Raster wischen (nur ob 0 / >0 interessiert). */
function occurs(letters, word, cols, rows) {
  const w = [...word];
  const used = new Set();
  function go(i, k) {
    if (used.has(i) || letters[i] !== w[k]) return false;
    if (k === w.length - 1) return true;
    used.add(i);
    for (const nb of neighbors(i, cols, rows)) if (go(nb, k + 1)) { used.delete(i); return true; }
    used.delete(i);
    return false;
  }
  return letters.some((_, i) => go(i, 0));
}

const out = { stages: {} };
for (const [stage, d] of Object.entries(SALAT_STAGES)) {
  const r = rng({ leicht: 101, mittel: 202, schwer: 303, mega: 404 }[stage]);
  const n = d.cols * d.rows;
  const cand = nouns.filter((w) => { const l = [...w].length; return l >= d.lengths[0] && l <= d.lengths[1]; });
  const usedCount = new Map();
  const levels = [];
  let tries = 0;
  while (levels.length < LEVELS) {
    if (++tries > 50000) throw new Error(`${stage}: zu wenige passende Level`);
    const grid = new Array(n).fill(null);
    const words = [];
    // Bisher unbenutzte Wörter zuerst
    const order = shuffle(cand, r).sort((a, b) => (usedCount.get(a) || 0) - (usedCount.get(b) || 0));
    for (const w of order) {
      if (words.length === d.words) break;
      if (words.some((x) => x.w === w || x.w.includes(w) || w.includes(x.w))) continue;
      const p = placeWord(grid, w, d.cols, d.rows, r, words.length > 0);
      if (!p) continue;
      const ch = [...w];
      p.forEach((c, j) => { grid[c] = ch[j]; });
      words.push({ w, p });
    }
    if (words.length < d.words) continue;
    const covered = grid.filter((x) => x !== null).length;
    if (covered < n * MIN_COVER) continue;
    const letters = grid.map((x) => x ?? FILLER[Math.floor(r() * FILLER.length)]);
    const targets = new Set(words.map((x) => x.w));
    // Kein gesuchtes Wort darf im anderen stecken; alle müssen wischbar sein (sind sie per Bau)
    if (words.some((x) => !occurs(letters, x.w, d.cols, d.rows))) continue;
    if (MAX_BONUS[stage] !== Infinity && [...allWords(letters, d.cols, d.rows)].filter((w) => !targets.has(w)).length > MAX_BONUS[stage]) continue;
    const bonus = [...allWords(letters, d.cols, d.rows, DICTS.full)].filter((w) => !targets.has(w)).sort();
    words.forEach((x) => usedCount.set(x.w, (usedCount.get(x.w) || 0) + 1));
    levels.push({ l: letters.join(''), w: words, b: bonus });
  }
  out.stages[stage] = levels;
  const avg = (f) => (levels.reduce((a, x) => a + f(x), 0) / levels.length).toFixed(1);
  const repeats = [...usedCount.values()].filter((v) => v > 1).length;
  console.log(`${stage}: ${levels.length} Level, ${usedCount.size} Wörter (${repeats} mehrfach), Ø ${avg((x) => x.b.length)} Bonus, Ø ${avg((x) => [...new Set(x.w.flatMap((y) => y.p))].length)}/${n} Waben belegt, ${tries} Versuche`);
}
writeFileSync(join(ROOT, 'public/wortsalat.json'), JSON.stringify(out));
