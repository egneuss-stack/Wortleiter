// Wortsalat: reine Logik. Wabenraster mit flachen Waben in Spalten,
// ungerade Spalten sind um eine halbe Wabe nach unten versetzt. Index = r * cols + c.
// Gesuchte Wörter überkreuzen sich; Buchstaben bleiben nach dem Finden frei.

export const SALAT_STAGES = {
  leicht: { label: 'Leicht', cols: 3, rows: 4, lengths: [3, 5], words: 4, slots: true },
  mittel: { label: 'Mittel', cols: 4, rows: 5, lengths: [4, 6], words: 6, slots: true },
  schwer: { label: 'Schwer', cols: 5, rows: 6, lengths: [5, 8], words: 8, slots: false },
  // Mega: nicht schwerer, aber deutlich größer
  mega: { label: 'Mega', cols: 6, rows: 9, lengths: [4, 7], words: 12, slots: false, tall: true },
};
export const SALAT_HINT_FIRST = 10; // erster Buchstabe leuchtet
export const SALAT_HINT_WORD = 25; // ganzes Wort aufdecken
export const SALAT_BONUS_GOLD = 3;
export const SALAT_BONUS_MAX = 5; // höchstens so viele Münzen für Bonuswörter pro Level

/** Nachbarn einer Wabe (bis zu 6). */
export function neighbors(i, cols, rows) {
  const r = Math.floor(i / cols);
  const c = i % cols;
  const odd = c % 2 === 1;
  const cand = [[c, r - 1], [c, r + 1], [c - 1, odd ? r : r - 1], [c - 1, odd ? r + 1 : r], [c + 1, odd ? r : r - 1], [c + 1, odd ? r + 1 : r]];
  return cand.filter(([x, y]) => x >= 0 && x < cols && y >= 0 && y < rows).map(([x, y]) => y * cols + x);
}

export const isAdjacent = (a, b, cols, rows) => neighbors(a, cols, rows).includes(b);

/** Alle Wege, die `word` im Raster buchstabieren (ohne gesperrte Waben). */
export function findPaths(letters, word, cols, rows, blocked = new Set(), limit = 10) {
  const w = [...word];
  const found = [];
  const path = [];
  const used = new Set();
  function go(i, k) {
    if (found.length >= limit) return;
    if (blocked.has(i) || used.has(i) || letters[i] !== w[k]) return;
    path.push(i); used.add(i);
    if (k === w.length - 1) found.push([...path]);
    else for (const n of neighbors(i, cols, rows)) go(n, k + 1);
    path.pop(); used.delete(i);
  }
  for (let i = 0; i < letters.length; i++) go(i, 0);
  return found;
}

/** Ist der Weg zusammenhängend und ohne doppelte Waben? */
export function validPath(path, cols, rows) {
  if (new Set(path).size !== path.length) return false;
  for (let k = 1; k < path.length; k++) if (!isAdjacent(path[k - 1], path[k], cols, rows)) return false;
  return true;
}

/** Medaille nach Anzahl Tipps: 0 → Gold, 1 → Silber, mehr → Bronze. */
export const salatMedal = (hints) => (hints === 0 ? 'gold' : hints === 1 ? 'silber' : 'bronze');

const POINTS = { gold: 3, silber: 2, bronze: 1 };
export const salatPoints = (results = {}) => Object.values(results).reduce((a, r) => a + (POINTS[r.medal] || 0), 0);

/** Münzen beim ersten Lösen: +1 je selbst gefundenem Wort, +Bonus bei Gold. */
export function salatCoins(selfFound, medal) {
  return selfFound + (medal === 'gold' ? SALAT_BONUS_GOLD : 0);
}
