// Münzen, Shop, starker Tipp und Teilen-Text. Rein und testbar.
import { hint } from './ladder.js';

export const HINT_COST = 15;
export const START_COINS = 30;

export const THEMES = {
  standard: { label: 'Standard', price: 0 },
  ozean: { label: 'Ozean', price: 60 },
  wald: { label: 'Wald', price: 60 },
  beere: { label: 'Beere', price: 60 },
  gold: { label: 'Gold', price: 150 },
};

/**
 * Münzen für einen Zug: 1 Münze für jede Position, die durch diesen Zug zum
 * ersten Mal in diesem Spiel den richtigen Ziel-Buchstaben bekommt.
 * Hin- und Herschalten bringt also nichts; Rückgängig nimmt nichts weg.
 * @param {Iterable<number>} earned bereits bezahlte Positionen
 * @returns {{coins: number, positions: number[]}}
 */
export function coinsForMove(prev, next, goal, earned = []) {
  const done = new Set(earned);
  const positions = [];
  for (let i = 0; i < next.length; i++) {
    if (next[i] === goal[i] && prev[i] !== goal[i] && !done.has(i)) positions.push(i);
  }
  return { coins: positions.length, positions };
}

/**
 * Starker Tipp: nennt Position UND Buchstabe, also das komplette nächste Wort
 * auf einem kürzesten Weg, plus die verbleibende Zugzahl.
 * @returns {{index, letter, next, remaining, path} | null}
 */
export function strongHint(current, goal, primaryGraph, fallbackGraph = null) {
  const h = hint(current, goal, primaryGraph, fallbackGraph);
  if (!h) return null;
  const next = h.path[1];
  return { index: h.index, letter: next[h.index], next, remaining: h.path.length - 1, path: h.path };
}

/** Kann der Spieler einen Tipp nutzen? Freie Tipps zuerst, sonst Münzen. */
export function payForHint(wallet) {
  if (wallet.tips > 0) return { ok: true, wallet: { ...wallet, tips: wallet.tips - 1 }, paidWith: 'tip' };
  if (wallet.coins >= HINT_COST) return { ok: true, wallet: { ...wallet, coins: wallet.coins - HINT_COST }, paidWith: 'coins' };
  return { ok: false, wallet, missing: HINT_COST - wallet.coins };
}

/** Kauf im Shop. item: { kind: 'tip' } | { kind: 'theme', id } */
export function buy(wallet, item) {
  if (item.kind === 'tip') {
    if (wallet.coins < HINT_COST) return { ok: false, wallet };
    return { ok: true, wallet: { ...wallet, coins: wallet.coins - HINT_COST, tips: wallet.tips + 1 } };
  }
  if (item.kind === 'theme') {
    const t = THEMES[item.id];
    if (!t || wallet.themes.includes(item.id)) return { ok: false, wallet };
    if (wallet.coins < t.price) return { ok: false, wallet };
    return { ok: true, wallet: { ...wallet, coins: wallet.coins - t.price, themes: [...wallet.themes, item.id] } };
  }
  return { ok: false, wallet };
}

/**
 * Teilen-Text ohne Spoiler: pro Wort eine Zeile, 🟩 = Buchstabe passt schon zum Ziel.
 */
export function shareText({ title, moves, optimum, stars, ladder, goal, url, gaveUp = false }) {
  const rows = ladder.map((w) => [...w].map((c, i) => (c === goal[i] ? '🟩' : '⬜')).join(''));
  const result = gaveUp ? 'aufgegeben' : `${'⭐'.repeat(stars)} ${moves} Züge (optimal ${optimum})`;
  return [`Wortleiter ${title}`, result, ...rows, url].filter(Boolean).join('\n');
}

/** Statistik aus dem Verlauf. */
export function summarize(history) {
  const s = {
    played: history.length,
    solved: 0,
    gaveUp: 0,
    stars: { 1: 0, 2: 0, 3: 0 },
    byDifficulty: {},
    perfectRate: 0,
  };
  for (const h of history) {
    const d = (s.byDifficulty[h.difficulty] ||= { played: 0, solved: 0, three: 0, overSum: 0 });
    d.played++;
    if (h.gaveUp) { s.gaveUp++; continue; }
    s.solved++;
    s.stars[h.stars]++;
    d.solved++;
    if (h.stars === 3) d.three++;
    d.overSum += h.moves - h.optimum;
  }
  s.perfectRate = s.solved ? s.stars[3] / s.solved : 0;
  return s;
}
