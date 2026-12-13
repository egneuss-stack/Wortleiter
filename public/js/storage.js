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
  daily: { lastSolved: null, streak: 0, bestStreak: 0 },
  game: null, // laufendes Spiel
  coins: 30, // Startguthaben (= START_COINS)
  tips: 0, // gekaufte Tipps im Vorrat
  themes: ['standard'],
  theme: 'standard',
  history: [], // { id, difficulty, daily, moves, optimum, medal, gaveUp, hints, at }
  levels: {}, // Stufe → Levelnummer → { medal, moves }
  dailyResults: {}, // Datum → { medal, moves }
};

const HISTORY_MAX = 1000;

/** Spiel im Verlauf festhalten (für Statistik). */
export function recordHistory(p, entry) {
  p.history = [...(p.history || []), { ...entry, at: Date.now() }].slice(-HISTORY_MAX);
  return p;
}

export function loadProgress() {
  const p = read(KEY, EMPTY);
  // Laufendes Spiel aus dem alten System (ohne Level) verwerfen
  if (p.game && p.game.puzzle?.v !== 2) p.game = null;
  return p;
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
 * Trägt ein gelöstes Rätsel ein: Tages-Serie und bestes Level-Ergebnis.
 * @param {object} r { stage?, level?, moves, medal, daily?: 'YYYY-MM-DD' }
 * @returns {{previous: object|null}} bisher bestes Ergebnis dieses Levels
 */
export function recordSolve(p, r) {
  let previous = null;
  if (r.stage && r.level) {
    const st = (p.levels[r.stage] ||= {});
    previous = st[r.level] || null;
    if (!previous || MEDAL_RANK[r.medal] > MEDAL_RANK[previous.medal]
      || (r.medal === previous.medal && r.moves < previous.moves)) {
      st[r.level] = { medal: r.medal, moves: r.moves };
    }
  }
  if (r.daily && p.daily.lastSolved !== r.daily) {
    const diff = p.daily.lastSolved ? dayDiff(p.daily.lastSolved, r.daily) : null;
    p.daily.streak = diff === 1 ? p.daily.streak + 1 : 1;
    p.daily.lastSolved = r.daily;
    p.daily.bestStreak = Math.max(p.daily.bestStreak, p.daily.streak);
  }
  if (r.daily) {
    const prev = p.dailyResults[r.daily];
    if (!prev || MEDAL_RANK[r.medal] > MEDAL_RANK[prev.medal]) p.dailyResults[r.daily] = { medal: r.medal, moves: r.moves };
  }
  return { previous };
}

const MEDAL_RANK = { bronze: 1, silber: 2, gold: 3, platin: 4 };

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
  const clues = items.filter((i) => i.type === 'clue');
  const facts = items.filter((i) => i.type === 'schaetz');
  const bridges = items.filter((i) => i.type === 'bruecke');
  const fmt = (i) => `${i.word}${i.note ? `  # ${i.note}` : ''}  # ${i.context || ''} ${i.at.slice(0, 10)}`;
  return [
    '# whitelist.txt – gültige Wörter, die fehlen',
    ...missing.map(fmt),
    '',
    '# blacklist.txt – ungültige Wörter, die akzeptiert wurden',
    ...invalid.map(fmt),
    '',
    '# Wortquiz – gemeldete Hinweise (data/wortquiz/)',
    ...clues.map((i) => `${i.reason || ''}: ${i.context || ''}${i.note ? `  # ${i.note}` : ''}  # ${i.at.slice(0, 10)}`),
    '',
    '# Schätz-ma – gemeldete Fragen (data/schaetzma/)',
    ...facts.map((i) => `${i.reason || ''}: ${i.context || ''}${i.note ? `  # ${i.note}` : ''}  # ${i.at.slice(0, 10)}`),
    '',
    '# Brückenwort – gemeldete Rätsel (data/brueckenwort/)',
    ...bridges.map((i) => `${i.reason || ''}: ${i.context || ''}${i.note ? `  # ${i.note}` : ''}  # ${i.at.slice(0, 10)}`),
    '',
  ].join('\n');
}
