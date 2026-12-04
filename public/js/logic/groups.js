// 4 Groups: reine Logik.
export const GROUP_STAGES = {
  leicht: { label: 'Leicht' },
  mittel: { label: 'Mittel' },
  schwer: { label: 'Schwer' },
};
export const GROUP_COINS = 7;
export const GROUP_HINT_COST = 3;

/**
 * Prüft vier gewählte Wörter.
 * @param {string[]} selected vier Wörter
 * @param {{name:string, words:string[]}[]} groups
 * @param {number[]} solved bereits gelöste Gruppen-Indizes
 * @returns {{group:number}|{group:null, best:number}} best = größte Überschneidung mit einer offenen Gruppe
 */
export function checkSelection(selected, groups, solved = []) {
  let best = 0;
  for (let i = 0; i < groups.length; i++) {
    if (solved.includes(i)) continue;
    const hit = selected.filter((w) => groups[i].words.includes(w)).length;
    if (hit === 4) return { group: i };
    best = Math.max(best, hit);
  }
  return { group: null, best };
}

export const selectionKey = (words) => [...words].sort().join('|');

/** Nächste Gruppe für den Tipp: nicht gelöst, noch nicht verraten. */
export function nextHintGroup(groups, solved = [], hinted = []) {
  for (let i = 0; i < groups.length; i++) if (!solved.includes(i) && !hinted.includes(i)) return i;
  return null;
}

/** Mischt (Fisher–Yates) mit optionaler Zufallsquelle. */
export function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Zählt die Aufteilungen der 16 Wörter in 4 Gruppen à 4, wenn jedes Wort in seine
 * Gruppe und zusätzlich in die bei `alt` genannten Gruppen passen könnte.
 * Ein faires Rätsel hat genau 1 Lösung.
 */
export function countSolutions(groups, alt = {}) {
  const words = groups.flatMap((g) => g.words);
  const fits = words.map((w, k) => [Math.floor(k / 4), ...(alt[w] || [])]);
  const size = groups.map(() => 0);
  let n = 0;
  (function go(k) {
    if (k === words.length) { n++; return; }
    for (const g of new Set(fits[k])) {
      if (size[g] === 4) continue;
      size[g]++;
      go(k + 1);
      size[g]--;
    }
  })(0);
  return n;
}
