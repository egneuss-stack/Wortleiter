// Brückenwort: reine Logik. Gesucht ist das Wort, das mit links und rechts je ein zusammengesetztes Wort bildet.

export const BRUECKE_STAGES = {
  leicht: { label: 'Leicht', lengths: [3, 5] },
  mittel: { label: 'Mittel', lengths: [4, 6] },
  schwer: { label: 'Schwer', lengths: [3, 8] },
};
export const BRUECKE_HINT_LETTER = 5;
export const BRUECKE_HINT_SOLVE = 20;
export const BRUECKE_COINS = 3;
export const BRUECKE_GOLD_BONUS = 2;

const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : w);

/** Prüft eine Antwort: 'main' (gedachte Lösung), 'alt' (auch richtig) oder null. */
export function checkAnswer(guess, p) {
  if (guess === p.s) return 'main';
  if (p.alt?.includes(guess)) return 'alt';
  return null;
}

/** Die beiden zusammengesetzten Wörter, Fuge in Klammern: ["Sonne(n)blume", "Blume(n)topf"]. */
export function compounds(p, s = p.s, sf = p.sf) {
  const fuge = (f) => (f ? `(${f})` : '');
  return [`${cap(p.a)}${fuge(p.af)}${s}`, `${cap(s)}${s === p.s ? fuge(sf) : ''}${p.b}`];
}

/** Medaille: ohne Tipp Gold, 1 Tipp Silber, sonst (oder mit Lösung zeigen) Bronze. */
export function brueckeMedal(hints, solved) {
  if (solved) return 'bronze';
  return hints === 0 ? 'gold' : hints === 1 ? 'silber' : 'bronze';
}

/** Münzen beim ersten Lösen. */
export function brueckeCoins(medal, solved) {
  if (solved) return 0;
  return BRUECKE_COINS + (medal === 'gold' ? BRUECKE_GOLD_BONUS : 0);
}

const POINTS = { gold: 3, silber: 2, bronze: 1 };
export const brueckePoints = (results = {}) => Object.values(results).reduce((a, r) => a + (POINTS[r.medal] || 0), 0);

/** Nächste noch nicht aufgedeckte Stelle (von links), sonst null. */
export function nextReveal(len, revealed) {
  for (let i = 0; i < len; i++) if (!revealed.includes(i)) return i;
  return null;
}
