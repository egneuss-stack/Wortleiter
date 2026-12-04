// Reine Wortlogik: keine DOM-, Netz- oder Speicherzugriffe. Vollständig testbar.

/** Anzahl der Positionen, an denen sich zwei gleich lange Wörter unterscheiden. */
export function hammingDistance(a, b) {
  if (a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/** Position des einzigen geänderten Buchstabens oder -1. */
export function changedIndex(a, b) {
  if (hammingDistance(a, b) !== 1) return -1;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i;
  return -1;
}

export const MoveError = Object.freeze({
  LENGTH: 'length',
  UNCHANGED: 'unchanged',
  MULTIPLE: 'multiple',
  NOT_A_WORD: 'not_a_word',
});

export const MOVE_MESSAGES = {
  [MoveError.LENGTH]: 'Die Wortlänge muss gleich bleiben',
  [MoveError.UNCHANGED]: 'Kein Buchstabe geändert',
  [MoveError.MULTIPLE]: 'Mehr als ein Buchstabe geändert',
  [MoveError.NOT_A_WORD]: 'Kein Wort im Wörterbuch',
};

/**
 * Prüft einen Zug. `allowed` ist ein Set gültiger Wörter.
 * @returns {{ok: true, index: number} | {ok: false, error: string, message: string}}
 */
export function validateMove(current, next, allowed) {
  const fail = (error) => ({ ok: false, error, message: MOVE_MESSAGES[error] });
  if (next.length !== current.length) return fail(MoveError.LENGTH);
  const d = hammingDistance(current, next);
  if (d === 0) return fail(MoveError.UNCHANGED);
  if (d > 1) return fail(MoveError.MULTIPLE);
  if (!allowed.has(next)) return fail(MoveError.NOT_A_WORD);
  return { ok: true, index: changedIndex(current, next) };
}

/** Wildcard-Schlüssel eines Worts, z. B. "haus" → ["_aus", "h_us", "ha_s", "hau_"]. */
export function wildcardKeys(word) {
  const keys = [];
  for (let i = 0; i < word.length; i++) keys.push(word.slice(0, i) + '_' + word.slice(i + 1));
  return keys;
}

/** Graph über einer Wortliste mit Wildcard-Buckets. Kanten = Hamming-Distanz 1. */
export class WordGraph {
  constructor(words) {
    this.words = new Set(words);
    this.buckets = new Map();
    for (const w of this.words) this.#index(w);
  }

  #index(w) {
    for (const k of wildcardKeys(w)) {
      let b = this.buckets.get(k);
      if (!b) this.buckets.set(k, (b = []));
      b.push(w);
    }
  }

  has(word) {
    return this.words.has(word);
  }

  /** Nachbarn eines Worts – das Wort selbst muss nicht im Graphen sein. */
  neighbors(word) {
    const out = [];
    for (const k of wildcardKeys(word)) {
      const b = this.buckets.get(k);
      if (!b) continue;
      for (const v of b) if (v !== word) out.push(v);
    }
    return out;
  }

  /**
   * Kürzester Weg von `start` nach `goal` (inkl. beider Enden) per BFS oder null.
   * `start` und `goal` dürfen außerhalb des Graphen liegen; Zwischenwörter nicht.
   * Nachbarn werden sortiert besucht → Ergebnis ist deterministisch.
   */
  shortestPath(start, goal) {
    if (start.length !== goal.length) return null;
    if (start === goal) return [start];
    const prev = new Map([[start, null]]);
    let frontier = [start];
    while (frontier.length) {
      const next = [];
      for (const u of frontier) {
        const nbs = this.neighbors(u);
        if (hammingDistance(u, goal) === 1) nbs.push(goal);
        nbs.sort();
        for (const v of nbs) {
          if (prev.has(v)) continue;
          prev.set(v, u);
          if (v === goal) {
            const path = [];
            for (let x = goal; x !== null; x = prev.get(x)) path.push(x);
            return path.reverse();
          }
          next.push(v);
        }
      }
      frontier = next;
    }
    return null;
  }

  /** BFS-Distanzen von `start` zu allen erreichbaren Wörtern. */
  distancesFrom(start) {
    const dist = new Map([[start, 0]]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const u = queue[i];
      for (const v of this.neighbors(u)) {
        if (dist.has(v)) continue;
        dist.set(v, dist.get(u) + 1);
        queue.push(v);
      }
    }
    return dist;
  }
}

/** Optimale Zugzahl (Kanten) oder null, wenn unlösbar. */
export function optimalMoves(graph, start, goal) {
  const p = graph.shortestPath(start, goal);
  return p ? p.length - 1 : null;
}

/**
 * Tipp: Position, die als nächstes geändert werden sollte, plus der Weg.
 * Bevorzugt den Rätsel-Graphen (häufige Wörter); fällt auf den großen
 * Erlaubt-Graphen zurück, falls der Spieler sich in seltene Wörter manövriert hat.
 * @returns {{index: number, path: string[]} | null}
 */
export function hint(current, goal, primaryGraph, fallbackGraph = null) {
  if (current === goal) return null;
  let path = primaryGraph.shortestPath(current, goal);
  if (!path && fallbackGraph) path = fallbackGraph.shortestPath(current, goal);
  if (!path || path.length < 2) return null;
  return { index: changedIndex(path[0], path[1]), path };
}

/** Medaillen, von schlecht nach gut. points = Sterne-Punkte für die Stufen-Summe. */
export const MEDALS = {
  bronze: { label: 'Bronze', points: 1, rank: 1, icon: '🥉' },
  silber: { label: 'Silber', points: 2, rank: 2, icon: '🥈' },
  gold: { label: 'Gold', points: 3, rank: 3, icon: '🥇' },
  platin: { label: 'Platin', points: 4, rank: 4, icon: '💠' },
};

/**
 * Bewertung: weniger als Optimum = Platin, Optimum = Gold, +1 = Silber, sonst Bronze.
 * Mit Tipp höchstens Silber.
 */
export function medal(moves, optimum, hintsUsed = 0) {
  let m = moves < optimum ? 'platin' : moves === optimum ? 'gold' : moves === optimum + 1 ? 'silber' : 'bronze';
  if (hintsUsed > 0 && MEDALS[m].rank > MEDALS.silber.rank) m = 'silber';
  return m;
}

/** Ist Medaille a besser als b? (b darf fehlen) */
export function betterMedal(a, b) {
  return !b || MEDALS[a].rank > MEDALS[b].rank;
}

/** Großschreibung, die ß als ẞ erhält (String#toUpperCase macht daraus "SS"). */
export function upper(word) {
  return [...word].map((c) => (c === 'ß' ? 'ẞ' : c.toUpperCase())).join('');
}
