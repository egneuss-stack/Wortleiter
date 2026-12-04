// Wortknacker: reine Spiellogik (ohne DOM).

export const KNACKER_STAGES = {
  leicht: { label: 'Leicht', length: 4, gold: 3 },
  normal: { label: 'Normal', length: 5, gold: 4 },
  schwer: { label: 'Schwer', length: 6, gold: 4 },
};

export const KNACKER_HINT_COST = 20;
export const KNACKER_COINS = { gold: 5, silber: 3, bronze: 1 };
const RANK = { bronze: 1, silber: 2, gold: 3 };

/**
 * Färbt einen Rateversuch. Erst alle Treffer an der richtigen Stelle (grün),
 * dann übrige Buchstaben gelb – aber nur so oft, wie sie im Lösungswort noch übrig sind.
 * @returns {Array<'green'|'yellow'|'grey'>}
 */
export function scoreGuess(guess, answer) {
  const g = [...guess];
  const a = [...answer];
  const res = g.map(() => 'grey');
  const left = new Map();
  g.forEach((ch, i) => {
    if (ch === a[i]) res[i] = 'green';
    else left.set(a[i], (left.get(a[i]) || 0) + 1);
  });
  g.forEach((ch, i) => {
    if (res[i] === 'green') return;
    const n = left.get(ch) || 0;
    if (n > 0) {
      res[i] = 'yellow';
      left.set(ch, n - 1);
    }
  });
  return res;
}

export const SILVER_MAX = 6;

/** Höchstzahl Versuche für Gold in einer Stufe (Leicht 3, sonst 4). */
export const goldMax = (stage) => KNACKER_STAGES[stage]?.gold ?? 4;

/** Medaille nach Zahl der Versuche; mit Tipp höchstens Silber. */
export function knackerMedal(attempts, hints = 0, stage = 'normal') {
  const m = attempts <= goldMax(stage) ? 'gold' : attempts <= SILVER_MAX ? 'silber' : 'bronze';
  return hints > 0 && m === 'gold' ? 'silber' : m;
}

export const knackerPoints = (results = {}) => Object.values(results)
  .reduce((s, r) => s + (r.medal ? RANK[r.medal] : 0), 0);

/** Bekannte Stellen: alle grünen Treffer und per Tipp aufgedeckte Buchstaben. */
export function lockedLetters(rows, answer, revealed = []) {
  const locked = new Array(answer.length).fill(null);
  for (const r of rows) r.score.forEach((s, i) => { if (s === 'green') locked[i] = r.guess[i]; });
  for (const i of revealed) locked[i] = answer[i];
  return locked;
}

/** Stelle für den nächsten Tipp: erste noch unbekannte Position. */
export function nextReveal(locked) {
  const i = locked.findIndex((x) => x === null);
  return i === -1 ? null : i;
}

/** Bester bekannter Zustand je Buchstabe für die Tastatur. */
export function keyboardState(rows) {
  const order = { grey: 1, yellow: 2, green: 3 };
  const st = {};
  for (const r of rows) {
    [...r.guess].forEach((ch, i) => {
      const s = r.score[i];
      if (!st[ch] || order[s] > order[st[ch]]) st[ch] = s;
    });
  }
  return st;
}
