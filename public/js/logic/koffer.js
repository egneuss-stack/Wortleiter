// Kofferpacken: reine Logik. App und Spieler packen abwechselnd ein Teil ein; vorher muss der
// ganze Koffer in der richtigen Reihenfolge wiederholt werden.

// Reihenfolge zählt: Leicht nimmt die ersten 16, Mittel 20, Schwer alle (mit ähnlichen Teilen).
export const KOFFER_ITEMS = [
  { e: '👕', n: 'T-Shirt' }, { e: '🪥', n: 'Zahnbürste' }, { e: '🧦', n: 'Socken' }, { e: '🕶️', n: 'Sonnenbrille' },
  { e: '🧸', n: 'Teddy' }, { e: '📚', n: 'Buch' }, { e: '🩳', n: 'Badehose' }, { e: '🧢', n: 'Kappe' },
  { e: '📷', n: 'Kamera' }, { e: '🍎', n: 'Apfel' }, { e: '☂️', n: 'Schirm' }, { e: '🎧', n: 'Kopfhörer' },
  { e: '👖', n: 'Jeans' }, { e: '🧴', n: 'Sonnencreme' }, { e: '🔦', n: 'Taschenlampe' }, { e: '⚽', n: 'Ball' },
  { e: '🧣', n: 'Schal' }, { e: '🧤', n: 'Handschuhe' }, { e: '🗺️', n: 'Landkarte' }, { e: '🍫', n: 'Schokolade' },
  { e: '👟', n: 'Turnschuh' }, { e: '🥾', n: 'Wanderschuh' }, { e: '👞', n: 'Halbschuh' }, { e: '👓', n: 'Brille' },
  { e: '🥽', n: 'Taucherbrille' }, { e: '👗', n: 'Kleid' }, { e: '🎒', n: 'Rucksack' }, { e: '👜', n: 'Handtasche' },
  { e: '📱', n: 'Handy' }, { e: '💻', n: 'Laptop' },
];

export const KOFFER_STAGES = {
  leicht: { label: 'Leicht', items: 16, cols: 4, medals: { bronze: 5, silber: 8, gold: 12 } },
  mittel: { label: 'Mittel', items: 20, cols: 4, medals: { bronze: 6, silber: 9, gold: 13 } },
  schwer: { label: 'Schwer', items: 30, cols: 5, medals: { bronze: 5, silber: 8, gold: 11 } },
};

/** Medaille für die Anzahl Teile im Koffer. */
export function kofferMedal(score, stage) {
  const m = KOFFER_STAGES[stage].medals;
  return score >= m.gold ? 'gold' : score >= m.silber ? 'silber' : score >= m.bronze ? 'bronze' : null;
}

/** +1 🪙 je Teil über dem alten Rekord. */
export const kofferCoins = (score, best = 0) => Math.max(0, score - best);

/** Ein Teil, das noch nicht im Koffer ist (Indizes in KOFFER_ITEMS), oder null wenn alles drin ist. */
export function appPick(packed, count, rnd = Math.random) {
  const free = [];
  for (let i = 0; i < count; i++) if (!packed.includes(i)) free.push(i);
  return free.length ? free[Math.floor(rnd() * free.length)] : null;
}

/** Satz zum Vorlesen / Anzeigen für das neu eingepackte Teil. */
export const kofferSentence = (item, first) => `Ich packe meinen Koffer und nehme mit: ${first ? '' : '… und '}${item.n}`;
