// Rätsel-Generator: rein, deterministisch bei gleichem Zufallsgenerator.
import { hammingDistance } from './ladder.js';

/** Deterministischer 32-Bit-PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a-Hash eines Strings → 32-Bit-Seed. */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Schwierigkeitsstufen.
 * Bei 4 Buchstaben ist jeder Weg ab 5 Zügen zwangsläufig ein Umweg
 * (max. 4 Positionen unterscheiden sich). Daher zählt bei 4 Buchstaben erst
 * ein starker Umweg (≥ 7 Züge) als „schwer“.
 */
export const DIFFICULTIES = {
  leicht: { label: 'Leicht', length: 4, ranges: [{ length: 4, min: 3, max: 4 }] },
  mittel: { label: 'Mittel', length: 4, ranges: [{ length: 4, min: 5, max: 6 }] },
  schwer: {
    label: 'Schwer',
    length: 5,
    ranges: [
      { length: 5, min: 5, max: 8 },
      { length: 4, min: 7, max: 10 },
    ],
  },
};

/** Stufe zu Wortlänge und optimaler Zugzahl, oder null. */
export function classifyDifficulty(length, optimum) {
  for (const [key, d] of Object.entries(DIFFICULTIES)) {
    if (d.ranges.some((r) => r.length === length && optimum >= r.min && optimum <= r.max)) return key;
  }
  return null;
}

/** Hat der Weg einen Umweg (mehr Züge als unterschiedliche Positionen)? */
export function hasDetour(start, goal, optimum) {
  return optimum > hammingDistance(start, goal);
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/**
 * Erzeugt ein Rätsel.
 * @param {object} o
 * @param {Record<number, import('./ladder.js').WordGraph>} o.graphs  Rätsel-Graph je Länge
 * @param {Record<number, string[]>} o.bases  Grundformen je Länge (Start/Ziel)
 * @param {string} o.difficulty  'leicht' | 'mittel' | 'schwer'
 * @param {() => number} o.rng
 * @returns {{start, goal, optimum, solution, difficulty, length} | null}
 */
export function generatePuzzle({ graphs, bases, difficulty, rng, maxTries = 200 }) {
  const d = DIFFICULTIES[difficulty];
  if (!d) throw new Error(`Unbekannte Schwierigkeit: ${difficulty}`);
  for (let t = 0; t < maxTries; t++) {
    const range = pick(d.ranges, rng);
    const graph = graphs[range.length];
    const base = bases[range.length];
    if (!graph || !base?.length) continue;
    const start = pick(base, rng);
    const dist = graph.distancesFrom(start);
    const goals = base.filter((w) => {
      const x = dist.get(w);
      return x !== undefined && x >= range.min && x <= range.max;
    });
    if (!goals.length) continue;
    const goal = pick(goals, rng);
    const solution = graph.shortestPath(start, goal);
    return {
      start,
      goal,
      optimum: solution.length - 1,
      solution,
      difficulty,
      length: range.length,
    };
  }
  return null;
}

/** Index des Tagesrätsels für ein Datum "YYYY-MM-DD" in einem Pool der Größe n. */
export function dailyIndex(dateStr, n) {
  return mulberry32(hashString(`wortleiter:${dateStr}`))() * n | 0;
}

/** Lokales Datum als "YYYY-MM-DD". */
export function localDateString(date = new Date()) {
  const p = (x) => String(x).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}
