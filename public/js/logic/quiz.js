// Wortquiz: reine Spiellogik (ohne DOM).
import { hammingDistance, changedIndex } from './ladder.js';

export const QUIZ_STAGES = {
  einfach: { label: 'Einfach', markPosition: true },
  mittel: { label: 'Mittel', markPosition: false },
  schwer: { label: 'Schwer', markPosition: false },
};

export const QUIZ_HINT_POSITION = 10;
export const QUIZ_HINT_WORD = 25;
export const QUIZ_BONUS_CLEAN = 3;

export const QuizError = {
  SAME: 'same', DISTANCE: 'distance', NOT_A_WORD: 'not-a-word', WRONG: 'wrong',
};

const MESSAGES = {
  same: 'Ändere einen Buchstaben.',
  distance: 'Ändere genau einen Buchstaben.',
  'not-a-word': 'Das ist kein gültiges Wort.',
  wrong: 'Gültiges Wort – passt aber nicht zum Hinweis.',
};

/** Prüft einen Rateversuch für den aktuellen Schritt. */
export function checkGuess(prev, guess, answer, allowed) {
  if (guess === answer) return { ok: true };
  let error;
  if (guess === prev) error = QuizError.SAME;
  else if (guess.length !== prev.length || hammingDistance(prev, guess) !== 1) error = QuizError.DISTANCE;
  else if (!allowed.has(guess)) error = QuizError.NOT_A_WORD;
  else error = QuizError.WRONG;
  return { ok: false, error, message: MESSAGES[error] };
}

/** Stelle (0-basiert), die sich in diesem Schritt ändert. */
export const stepPosition = (prev, answer) => changedIndex(prev, answer);

/** Preis für das Aufdecken des Worts: wer die Stelle schon gekauft hat, zahlt nur die Differenz. */
export function wordHintCost(positionBought) {
  return positionBought ? QUIZ_HINT_WORD - QUIZ_HINT_POSITION : QUIZ_HINT_WORD;
}

/** Münzen für ein gelöstes Wort bzw. Level – nur beim ersten echten Lösen. */
export function quizCoins({ firstTime, levelDone, hintsUsed }) {
  if (!firstTime) return 0;
  return 1 + (levelDone && hintsUsed === 0 ? QUIZ_BONUS_CLEAN : 0);
}

/** Validiert eine Kette [start, [wort, hinweis], …]; liefert Fehlerliste. */
export function validateChain(chain, allowed) {
  const [start, ...steps] = chain;
  const errs = [];
  const seen = new Set([start]);
  let prev = start;
  steps.forEach(([w, clue], i) => {
    if (!clue) errs.push(`Schritt ${i + 1}: Hinweis fehlt`);
    if (w.length !== start.length) errs.push(`${w}: falsche Länge`);
    if (hammingDistance(prev, w) !== 1) errs.push(`${prev}→${w}: nicht genau ein Buchstabe`);
    if (allowed && !allowed.has(w)) errs.push(`${w}: nicht in der Wortliste`);
    if (seen.has(w)) errs.push(`${w}: doppelt`);
    seen.add(w);
    prev = w;
  });
  return errs;
}
