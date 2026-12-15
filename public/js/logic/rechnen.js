// Clever-Rechnen: reine Logik. Aus Zahlen per + − × ÷ (Schwer auch x² und √) eine Zielzahl bilden.
// Es gibt nur natürliche Zahlen: keine Brüche, nichts ≤ 0, nichts über RECHNEN_MAX.

export const RECHNEN_STAGES = {
  leicht: { label: 'Leicht', target: [10, 99], unary: false },
  mittel: { label: 'Mittel', target: [100, 499], unary: false },
  schwer: { label: 'Schwer', target: [100, 999], unary: true },
};
export const RECHNEN_MAX = 10000;
export const RECHNEN_COINS = { bronze: 1, silber: 3, gold: 5 };
export const RECHNEN_HINT_COST = 5;
export const RECHNEN_SILBER = 5; // höchstens so weit daneben für Silber
export const RECHNEN_BRONZE = 10;

const PREC = { '+': 1, '−': 1, '×': 2, '÷': 2 };

/**
 * Ein Rechenschritt. Gibt { v } zurück oder { error } mit verständlichem Grund.
 * @param {number} a  @param {string} op  @param {number} [b]
 */
export function apply(a, op, b) {
  let v;
  if (op === '+') v = a + b;
  else if (op === '−') { if (b >= a) return { error: 'Das Ergebnis muss größer als 0 sein.' }; v = a - b; }
  else if (op === '×') v = a * b;
  else if (op === '÷') { if (b === 0 || a % b !== 0) return { error: 'Geht nicht glatt auf – nur ganze Zahlen.' }; v = a / b; }
  else if (op === '²') v = a * a;
  else if (op === '√') { const r = Math.round(Math.sqrt(a)); if (r * r !== a) return { error: `√${a} ist keine ganze Zahl.` }; v = r; }
  else return { error: 'Unbekannte Rechenart.' };
  if (v > RECHNEN_MAX) return { error: `Zu groß – höchstens ${RECHNEN_MAX.toLocaleString('de-DE')}.` };
  return { v };
}

export const isSquare = (a) => { const r = Math.round(Math.sqrt(a)); return r * r === a; };

// ---------- Ausdrücke: Blatt { v } oder { v, op, l, r? } ----------
export const leaf = (v) => ({ v });
export const node = (v, op, l, r) => (r ? { v, op, l, r } : { v, op, l });

const prec = (e) => (e.op ? (e.op === '²' || e.op === '√' ? 3 : PREC[e.op]) : 4);

/** Formel in üblicher Schreibweise: Punkt vor Strich, Klammern nur wo nötig. */
export function formula(e) {
  if (!e.op) return String(e.v);
  if (e.op === '²') return e.l.op ? `(${formula(e.l)})²` : `${e.l.v}²`;
  if (e.op === '√') return e.l.op ? `√(${formula(e.l)})` : `√${e.l.v}`;
  const p = PREC[e.op];
  const L = formula(e.l);
  const R = formula(e.r);
  const lp = prec(e.l) < p;
  // rechts: gleiche Stufe nur bei + und × ohne Klammer (a − (b − c), a ÷ (b × c) brauchen sie)
  const rp = prec(e.r) < p || (prec(e.r) === p && (e.op === '−' || e.op === '÷'));
  return `${lp ? `(${L})` : L} ${e.op} ${rp ? `(${R})` : R}`;
}

/** Schritte eines Ausdrucks in Rechenreihenfolge: ["7 × 25 = 175", "175 + 3 = 178"]. */
export function steps(e, out = []) {
  if (!e.op) return out;
  steps(e.l, out);
  if (e.r) steps(e.r, out);
  if (e.op === '²') out.push(`${e.l.v}² = ${e.v}`);
  else if (e.op === '√') out.push(`√${e.l.v} = ${e.v}`);
  else out.push(`${e.l.v} ${e.op} ${e.r.v} = ${e.v}`);
  return out;
}

/** Medaille nach Abstand zum Ziel; mit Tipp höchstens Silber. */
export function rechnenMedal(diff, hints = 0) {
  let m = diff === 0 ? 'gold' : diff <= RECHNEN_SILBER ? 'silber' : diff <= RECHNEN_BRONZE ? 'bronze' : null;
  if (m === 'gold' && hints > 0) m = 'silber';
  return m;
}

/** Münzen bei Verbesserung: Differenz zur bisher besten Medaille. */
export function rechnenCoins(medal, previous) {
  return Math.max(0, (RECHNEN_COINS[medal] || 0) - (RECHNEN_COINS[previous] || 0));
}

const POINTS = { gold: 3, silber: 2, bronze: 1 };
export const rechnenPoints = (results = {}) => Object.values(results).reduce((a, r) => a + (POINTS[r.medal] || 0), 0);
export const MEDAL_RANK = { bronze: 1, silber: 2, gold: 3 };

/**
 * Alle erreichbaren Werte mit je einem kürzesten Ausdruck (für Generator und Tests).
 * @param {number[]} nums  @param {{unary?: boolean, maxUnary?: number}} opts
 * @returns {Map<number, {e: object, steps: number, unary: number}>}
 */
export function solveAll(nums, { unary = false, maxUnary = 2 } = {}) {
  const best = new Map();
  const seen = new Set();
  const note = (e, n, u) => {
    const b = best.get(e.v);
    if (!b || n < b.steps || (n === b.steps && u < b.unary)) best.set(e.v, { e, steps: n, unary: u });
  };
  function go(items, n, u) {
    const key = `${items.map((x) => x.v).sort((a, b) => a - b).join(',')}|${u}`;
    if (seen.has(key)) return;
    seen.add(key);
    for (let i = 0; i < items.length; i++) {
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const a = items[i];
        const b = items[j];
        for (const op of ['+', '−', '×', '÷']) {
          if ((op === '+' || op === '×') && i > j) continue; // kommutativ
          if (op === '×' && (a.v === 1 || b.v === 1)) continue;
          if (op === '÷' && b.v === 1) continue;
          const r = apply(a.v, op, b.v);
          if (r.error) continue;
          const e = node(r.v, op, a, b);
          note(e, n + 1, u);
          if (items.length > 2) go([...items.filter((_, k) => k !== i && k !== j), e], n + 1, u);
        }
      }
      if (unary && u < maxUnary) {
        const a = items[i];
        for (const op of ['²', '√']) {
          if (a.v <= 1) continue;
          if (op === '²' && a.v > 100) continue;
          if (op === '√' && !isSquare(a.v)) continue;
          if (a.op === (op === '²' ? '√' : '²')) continue; // nicht direkt rückgängig machen
          const r = apply(a.v, op);
          if (r.error) continue;
          const e = node(r.v, op, a);
          note(e, n + 1, u + 1);
          go([...items.filter((_, k) => k !== i), e], n + 1, u + 1);
        }
      }
    }
  }
  const leaves = nums.map(leaf);
  for (const l of leaves) note(l, 0, 0);
  go(leaves, 0, 0);
  return best;
}
