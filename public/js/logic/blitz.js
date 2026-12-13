// Wortblitz: reine Logik. Aus festen Buchstaben in begrenzter Zeit möglichst viele Wörter bilden.

export const BLITZ_STAGES = {
  leicht: { label: 'Leicht', letters: 6, seconds: 120 },
  mittel: { label: 'Mittel', letters: 7, seconds: 90 },
  schwer: { label: 'Schwer', letters: 8, seconds: 75 },
};
export const BLITZ_COINS = { bronze: 1, silber: 3, gold: 5 };
export const BLITZ_FULL_BONUS = 5; // Wort aus allen Buchstaben
export const BLITZ_MIN = 3;

const LEN_POINTS = { 3: 1, 4: 2, 5: 4, 6: 6 };
/** Punkte für ein Wort (ohne Volltreffer-Bonus). */
export const wordPoints = (w) => LEN_POINTS[[...w].length] ?? 10;

/** Lässt sich `word` aus den Buchstaben bilden (jeder Buchstabe höchstens so oft wie vorhanden)? */
export function canBuild(word, letters) {
  const pool = [...letters];
  for (const ch of word) {
    const i = pool.indexOf(ch);
    if (i < 0) return false;
    pool.splice(i, 1);
  }
  return true;
}

/** Punkte inkl. Volltreffer-Bonus. */
export function scoreWord(word, letters) {
  return wordPoints(word) + ([...word].length === [...letters].length ? BLITZ_FULL_BONUS : 0);
}

/** Medaille nach Punkten und Grenzen { bronze, silber, gold }. */
export function blitzMedal(score, t) {
  if (score >= t.gold) return 'gold';
  if (score >= t.silber) return 'silber';
  if (score >= t.bronze) return 'bronze';
  return null;
}

const POINTS = { gold: 3, silber: 2, bronze: 1 };
export const blitzPoints = (results = {}) => Object.values(results).reduce((a, r) => a + (POINTS[r.medal] || 0), 0);

/** Münzen bei Verbesserung: Differenz zur bisher besten Medaille. */
export function blitzCoins(medal, previous) {
  return Math.max(0, (BLITZ_COINS[medal] || 0) - (BLITZ_COINS[previous] || 0));
}
