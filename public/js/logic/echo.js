// Farbecho: reine Logik. Felder leuchten in einer Folge auf, die Folge wird jede Runde um eins länger.

export const ECHO_STAGES = {
  leicht: { label: 'Leicht', fields: 4, cols: 2, medals: { bronze: 5, silber: 8, gold: 12 } },
  mittel: { label: 'Mittel', fields: 6, cols: 3, medals: { bronze: 4, silber: 7, gold: 10 } },
  schwer: { label: 'Schwer', fields: 9, cols: 3, medals: { bronze: 4, silber: 6, gold: 9 } },
};

export const ECHO_FIELDS = [
  { color: '#ef4444', sym: '●', tone: 261.63 },
  { color: '#3b82f6', sym: '▲', tone: 329.63 },
  { color: '#22c55e', sym: '■', tone: 392.0 },
  { color: '#facc15', sym: '◆', tone: 523.25 },
  { color: '#a855f7', sym: '★', tone: 293.66 },
  { color: '#f97316', sym: '♥', tone: 440.0 },
  { color: '#06b6d4', sym: '✚', tone: 587.33 },
  { color: '#ec4899', sym: '☾', tone: 659.25 },
  { color: '#84cc16', sym: '♣', tone: 783.99 },
];

/** Medaille für eine Punktzahl (längste richtig nachgespielte Folge). */
export function echoMedal(score, stage) {
  const m = ECHO_STAGES[stage].medals;
  return score >= m.gold ? 'gold' : score >= m.silber ? 'silber' : score >= m.bronze ? 'bronze' : null;
}

/** Münzen: +1 pro Feld über dem alten Rekord. */
export const echoCoins = (score, best = 0) => Math.max(0, score - best);

/** Leuchtdauer und Pause (ms) für eine Folge dieser Länge: wird langsam schneller. */
export function echoTiming(length) {
  const on = Math.max(260, 620 - (length - 1) * 30);
  return { on, gap: Math.max(110, Math.round(on * 0.4)) };
}

/** Folge um ein zufälliges Feld verlängern. */
export const extend = (seq, fields, rnd = Math.random) => [...seq, Math.floor(rnd() * fields)];
