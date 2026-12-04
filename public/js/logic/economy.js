// Münzen, Bonus, starker Tipp und Teilen-Text. Rein und testbar.
import { hint, MEDALS } from './ladder.js';

export const HINT_COST = 15;
export const START_COINS = 30;
export const BONUS_PERFECT = 3; // für Gold oder Platin
export const BONUS_DAILY = 5; // für das erste Lösen des Tagesrätsels

const isPerfect = (m) => m === 'gold' || m === 'platin';

/**
 * Bonus-Münzen beim Lösen.
 * @param {string} medal  erreichte Medaille
 * @param {object} o
 * @param {boolean} [o.firstDaily]  Tagesrätsel heute zum ersten Mal gelöst
 * @param {string|null} [o.previous]  bisher beste Medaille in diesem Level (null = erstes Lösen)
 */
export function solveBonus(medal, { firstDaily = false, previous = null } = {}) {
  const items = [];
  if (isPerfect(medal) && !isPerfect(previous)) items.push({ label: medal === 'platin' ? 'Platin' : 'Perfekt gelöst', coins: BONUS_PERFECT });
  if (firstDaily) items.push({ label: 'Tagesrätsel', coins: BONUS_DAILY });
  return { coins: items.reduce((a, b) => a + b.coins, 0), items };
}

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

/**
 * Teilen-Text ohne Spoiler: pro Wort eine Zeile, 🟩 = Buchstabe passt schon zum Ziel.
 */
export function shareText({ title, moves, optimum, medal, ladder, goal, url, gaveUp = false }) {
  const rows = ladder.map((w) => [...w].map((c, i) => (c === goal[i] ? '🟩' : '⬜')).join(''));
  const result = gaveUp ? 'aufgegeben' : `${MEDALS[medal].icon} ${MEDALS[medal].label} · ${moves} Züge (optimal ${optimum})`;
  return [title, result, ...rows, url].filter(Boolean).join('\n');
}

/** Statistik aus dem Verlauf. Einträge haben { difficulty, medal, moves, optimum, gaveUp }. */
export function summarize(history) {
  const s = {
    played: history.length,
    solved: 0,
    gaveUp: 0,
    medals: { platin: 0, gold: 0, silber: 0, bronze: 0 },
    byDifficulty: {},
    perfectRate: 0,
  };
  for (const h of history) {
    if (!h.medal && !h.gaveUp) continue; // alte Einträge aus dem Sterne-System
    const d = (s.byDifficulty[h.difficulty] ||= { played: 0, solved: 0, perfect: 0, overSum: 0 });
    d.played++;
    if (h.gaveUp) { s.gaveUp++; continue; }
    s.solved++;
    s.medals[h.medal]++;
    d.solved++;
    if (isPerfect(h.medal)) d.perfect++;
    d.overSum += h.moves - h.optimum;
  }
  s.perfectRate = s.solved ? (s.medals.gold + s.medals.platin) / s.solved : 0;
  return s;
}

/** Punkte einer Stufe: Summe der besten Medaillen, z. B. 147 von 300. */
export function stagePoints(levelResults) {
  return Object.values(levelResults || {}).reduce((a, r) => a + (r?.medal ? MEDALS[r.medal].points : 0), 0);
}
