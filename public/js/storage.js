// Lokaler Fortschritt. Jeder Zugriff ist abgesichert (privater Modus, volle Quota, Safari-Sperren).
const KEY = 'wortleiter.v1';
const REPORT_KEY = 'wortleiter.reports.v1';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const EMPTY = {
  solved: {}, // id → { moves, optimum, stars, at }
  daily: { lastSolved: null, streak: 0, bestStreak: 0 },
  best: {}, // Stufe → { solved, threeStars, bestStars, avgOver }
  next: {}, // Stufe → nächster Index im Vorrat
  game: null, // laufendes Spiel
  coins: 30, // Startguthaben (= START_COINS)
  tips: 0, // gekaufte Tipps im Vorrat
  themes: ['standard'],
  theme: 'standard',
  history: [], // { id, difficulty, daily, moves, optimum, stars, gaveUp, hints, at }
};

const HISTORY_MAX = 1000;

/** Spiel im Verlauf festhalten (für Statistik). */
export function recordHistory(p, entry) {
  p.history = [...(p.history || []), { ...entry, at: Date.now() }].slice(-HISTORY_MAX);
  return p;
}

export function loadProgress() {
  return read(KEY, EMPTY);
}

export function saveProgress(p) {
  return write(KEY, p);
}

function dayDiff(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

/** Aktuelle Serie: verfällt, wenn gestern und heute nicht gelöst wurde. */
export function currentStreak(p, today) {
  const last = p.daily.lastSolved;
  if (!last) return 0;
  return dayDiff(last, today) <= 1 ? p.daily.streak : 0;
}

/**
 * Trägt ein gelöstes Rätsel ein. Gibt das aktualisierte Objekt zurück.
 * @param {object} r { id, difficulty, moves, optimum, stars, daily?: 'YYYY-MM-DD' }
 */
export function recordSolve(p, r) {
  const prev = p.solved[r.id];
  if (!prev || r.moves < prev.moves) {
    p.solved[r.id] = { moves: r.moves, optimum: r.optimum, stars: r.stars, at: Date.now() };
  }
  const b = (p.best[r.difficulty] ||= { solved: 0, threeStars: 0, bestStars: 0, overSum: 0 });
  b.solved += 1;
  if (r.stars === 3) b.threeStars += 1;
  b.bestStars = Math.max(b.bestStars, r.stars);
  b.overSum += r.moves - r.optimum;
  if (r.daily && p.daily.lastSolved !== r.daily) {
    const diff = p.daily.lastSolved ? dayDiff(p.daily.lastSolved, r.daily) : null;
    p.daily.streak = diff === 1 ? p.daily.streak + 1 : 1;
    p.daily.lastSolved = r.daily;
    p.daily.bestStreak = Math.max(p.daily.bestStreak, p.daily.streak);
  }
  return p;
}

export function loadReports() {
  return read(REPORT_KEY, { items: [] }).items;
}

export function addReport(item) {
  const items = loadReports();
  items.push({ ...item, at: new Date().toISOString() });
  return write(REPORT_KEY, { items });
}

export function clearReports() {
  return write(REPORT_KEY, { items: [] });
}

/** Export im Format der Korrekturlisten in data/manual/. */
export function reportsAsText(items) {
  const missing = items.filter((i) => i.type === 'missing');
  const invalid = items.filter((i) => i.type === 'invalid');
  const fmt = (i) => `${i.word}${i.note ? `  # ${i.note}` : ''}  # ${i.context || ''} ${i.at.slice(0, 10)}`;
  return [
    '# whitelist.txt – gültige Wörter, die fehlen',
    ...missing.map(fmt),
    '',
    '# blacklist.txt – ungültige Wörter, die akzeptiert wurden',
    ...invalid.map(fmt),
    '',
  ].join('\n');
}
