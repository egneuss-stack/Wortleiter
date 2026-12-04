// Schätz-ma: reine Logik (Medaillen, Münzen, Zahlenformat).

/**
 * gold/silber: höchstens so viel relative Abweichung (gold: echt kleiner).
 * bronze: entweder relative Abweichung (bronzeDev) oder Faktor (bronzeFactor).
 */
export const SCHAETZ_STAGES = {
  leicht: { label: 'Leicht', gold: 0.1, silber: 0.2, bronzeDev: 0.5 },
  mittel: { label: 'Mittel', gold: 0.1, silber: 0.2, bronzeDev: 0.5 },
  schwer: { label: 'Schwer', gold: 0.2, silber: 0.4, bronzeFactor: 2 },
};
export const SCHAETZ_COINS = { gold: 5, silber: 3, bronze: 1 };
export const SCHAETZ_HINT_COST = 5;
export const SCHAETZ_MAX_DIGITS = 13;

/** Relative Abweichung |Tipp − Lösung| / Lösung. */
export function deviation(guess, answer) {
  return Math.abs(guess - answer) / answer;
}

/** Medaille für einen Tipp oder null (zu weit daneben). */
export function schaetzMedal(guess, answer, stage) {
  const s = SCHAETZ_STAGES[stage] || SCHAETZ_STAGES.leicht;
  const d = deviation(guess, answer);
  if (d < s.gold) return 'gold';
  if (d <= s.silber) return 'silber';
  if (s.bronzeFactor) {
    if (guess > 0 && Math.max(guess / answer, answer / guess) <= s.bronzeFactor) return 'bronze';
    return null;
  }
  return d <= s.bronzeDev ? 'bronze' : null;
}

/** Kurztext der Grenzen einer Stufe. */
export function stageRules(stage) {
  const s = SCHAETZ_STAGES[stage];
  const p = (x) => `${Math.round(x * 100)} %`;
  return {
    gold: `unter ${p(s.gold)} daneben`,
    silber: `bis ${p(s.silber)} daneben`,
    bronze: s.bronzeFactor ? `bis Faktor ${s.bronzeFactor} daneben` : `bis ${p(s.bronzeDev)} daneben`,
  };
}

const POINTS = { gold: 3, silber: 2, bronze: 1 };
export function schaetzPoints(results = {}) {
  return Object.values(results).reduce((a, r) => a + (POINTS[r.medal] || 0), 0);
}

export const formatNumber = (n) => Number(n).toLocaleString('de-DE');

/** Abweichung als Text: „4,2 %“ unter 10 %, sonst ganze Prozent. */
export function formatDeviation(d) {
  if (d === 0) return 'genau richtig';
  const pct = d * 100;
  const txt = pct < 10 ? pct.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : Math.round(pct).toLocaleString('de-DE');
  return `${txt} % daneben`;
}
