// Clever-Rechnen: Oberfläche. Logik in logic/rechnen.js, gemeinsame Helfer über ctx aus app.js.
import { MEDALS } from './logic/ladder.js';
import {
  RECHNEN_STAGES, RECHNEN_HINT_COST, RECHNEN_SILBER, RECHNEN_BRONZE,
  apply, isSquare, leaf, node, formula, rechnenMedal, rechnenCoins, rechnenPoints, MEDAL_RANK,
} from './logic/rechnen.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const STAGE_TEXT = {
  leicht: 'Ziel 10–99 · + − × ÷',
  mittel: 'Ziel 100–499 · mit großer Zahl',
  schwer: 'Ziel 100–999 · auch x² und √',
};
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');

export function createCleverRechnen(ctx) {
  const { $, openDialog, store, updateCoins } = ctx;
  let data = null; // { stages: { leicht: [{ n: [..], t, f, s: [..] }] } }
  let game = null;

  const prog = () => (ctx.progress().cr ||= { levels: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const maxPoints = (stage) => count(stage) * 3;
  const points = (stage) => rechnenPoints(prog().levels[stage]);

  async function load() {
    const r = await fetch('rechnen.json');
    if (!r.ok) throw new Error(`rechnen.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(RECHNEN_STAGES);
    return `${keys.reduce((a, k) => a + points(k), 0)}/${keys.reduce((a, k) => a + maxPoints(k), 0)} ⭐`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('cr-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(RECHNEN_STAGES)) {
      const solved = Object.keys(prog().levels[key] || {}).length;
      const pts = points(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${STAGE_TEXT[key]} · ${solved}/${count(key)} gelöst</p>
          <div class="progress"><div style="width:${(pts / maxPoints(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Level-Liste ----------
  function renderLevels(stage) {
    const d = RECHNEN_STAGES[stage];
    const results = prog().levels[stage] || {};
    const counts = { gold: 0, silber: 0, bronze: 0 };
    for (const r of Object.values(results)) if (r.medal) counts[r.medal]++;
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const done = Object.keys(results).length === count(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Clever-Rechnen · ${d.label}</h2>
      <p class="medal-counts">${['gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p></div>
      <div class="points"><strong>${points(stage)}</strong><span>/${maxPoints(stage)} ⭐</span></div>
      ${done ? '<p class="all-done">🎉 Alle Aufgaben dieser Stufe gelöst!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]);
    data.stages[stage].forEach((lv, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      b.className = `level-tile level-${stage}${r ? ` done medal-bg-${r.medal}` : ''}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Aufgabe ${n}${r ? `, ${MEDALS[r.medal].label}` : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? medalStar(r.medal) : '<span class="medal-star empty">★</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const task = () => data.stages[game.stage][game.level - 1];
  const unaryAllowed = () => RECHNEN_STAGES[game.stage].unary;
  let uid = 0;
  const tile = (e) => ({ id: ++uid, e });

  function play(stage, n) {
    const lv = data.stages[stage]?.[n - 1];
    if (!lv) return ctx.show('levels', { stage });
    game = {
      v: 1, stage, level: n,
      tiles: lv.n.map((v) => tile(leaf(v))),
      hist: [], // frühere Zustände für ↶: { tiles, line }
      lines: [], // Rechenweg als Text
      sel: null, op: null,
      hints: 0, done: false,
      best: null, // nächstgelegener Wert bisher: Ausdruck
    };
    trackBest();
    persist();
    ctx.show('crgame');
    const r = result(stage, n);
    setMessage(r ? `Bisher: ${MEDALS[r.medal].label}. Verbessern bringt die Differenz in 🪙.` : 'Tippe eine Zahl, dann eine Rechenart, dann die zweite Zahl.');
    render();
  }

  function resume(saved) {
    if (!data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    uid = Math.max(0, ...game.tiles.map((t) => t.id), ...game.hist.flatMap((h) => h.tiles.map((t) => t.id)));
    ctx.show('crgame');
    setMessage('Weiter geht’s!');
    render();
    return true;
  }

  function persist() {
    ctx.progress().crGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  const diffOf = (v) => Math.abs(v - task().t);
  function trackBest() {
    for (const t of game.tiles) if (!game.best || diffOf(t.e.v) < diffOf(game.best.v)) game.best = t.e;
  }

  function render() {
    const d = RECHNEN_STAGES[game.stage];
    const lv = task();
    $('cr-label').textContent = `${d.label} · Aufgabe ${game.level}`;
    $('cr-label').className = `tag tag-${game.stage}`;
    $('cr-counter').textContent = game.done ? '' : game.hints ? 'Mit Tipp: höchstens Silber' : 'Gold möglich';
    $('cr-target').textContent = lv.t;
    $('cr-tip').hidden = !game.tip || game.done;
    $('cr-tip').textContent = game.tip ? `💡 Erster Schritt: ${game.tip}` : '';

    const box = $('cr-tiles');
    box.replaceChildren();
    for (const t of game.tiles) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cr-tile';
      if (t.e.op) b.classList.add('made');
      if (t.id === game.sel) b.classList.add('selected');
      if (t.e.v === lv.t) b.classList.add('hit');
      b.textContent = t.e.v;
      b.dataset.id = t.id;
      b.disabled = game.done;
      box.append(b);
    }

    const sel = game.tiles.find((t) => t.id === game.sel);
    for (const b of $('cr-ops').querySelectorAll('[data-op]')) {
      const op = b.dataset.op;
      const unary = op === '²' || op === '√';
      b.hidden = unary && !unaryAllowed();
      b.classList.toggle('selected', op === game.op);
      b.disabled = game.done || !sel || (op === '√' && !(isSquare(sel.e.v) && sel.e.v > 1)) || (op === '²' && sel.e.v <= 1);
    }

    $('cr-steps').innerHTML = game.lines.map((l) => `<li>${l}</li>`).join('');
    $('cr-steps').hidden = !game.lines.length || game.done;
    $('cr-undo').disabled = game.done || !game.hist.length;
    $('cr-hint').innerHTML = `💡 Tipp <small>${RECHNEN_HINT_COST}🪙</small>`;
    $('cr-hint').disabled = game.done || game.hints > 0;
    $('cr-actions').hidden = game.done;
    $('cr-ops').hidden = game.done;
    $('cr-after').hidden = !game.done;
    $('cr-next').hidden = game.level >= count(game.stage);

    const sol = $('cr-solution');
    sol.hidden = !game.done;
    if (game.done) {
      const mine = game.final ? `<p><span class="muted small">Dein Weg</span><br><strong>${game.final}</strong></p>` : '';
      sol.innerHTML = `${mine}<p><span class="muted small">Mögliche Lösung</span><br><strong>${lv.f}</strong></p>
        <ol class="cr-steps">${lv.s.map((s) => `<li>${s}</li>`).join('')}</ol>`;
    }
  }

  function setMessage(text, kind = '') {
    const m = $('cr-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  function snapshot() {
    game.hist.push({ tiles: game.tiles.map((t) => ({ ...t })), lines: [...game.lines] });
  }

  function tapTile(id) {
    if (!game || game.done) return;
    if (game.sel == null || (game.op == null && game.sel !== id)) {
      game.sel = id;
      game.op = null;
      return render();
    }
    if (game.sel === id) { game.sel = null; game.op = null; return render(); }
    // zweite Zahl mit gewählter Rechenart
    const a = game.tiles.find((t) => t.id === game.sel);
    const b = game.tiles.find((t) => t.id === id);
    const r = apply(a.e.v, game.op, b.e.v);
    if (r.error) { setMessage(r.error, 'error'); return; }
    snapshot();
    const t = tile(node(r.v, game.op, a.e, b.e));
    game.tiles = game.tiles.filter((x) => x !== a);
    game.tiles.splice(game.tiles.indexOf(b), 1, t);
    game.lines.push(`${a.e.v} ${game.op} ${b.e.v} = ${r.v}`);
    game.sel = t.id;
    game.op = null;
    afterStep(t);
  }

  function tapOp(op) {
    if (!game || game.done || game.sel == null) return;
    if (op === '²' || op === '√') {
      const a = game.tiles.find((t) => t.id === game.sel);
      const r = apply(a.e.v, op);
      if (r.error) { setMessage(r.error, 'error'); return; }
      snapshot();
      const t = tile(node(r.v, op, a.e));
      game.tiles.splice(game.tiles.indexOf(a), 1, t);
      game.lines.push(op === '²' ? `${a.e.v}² = ${r.v}` : `√${a.e.v} = ${r.v}`);
      game.sel = t.id;
      game.op = null;
      return afterStep(t);
    }
    game.op = game.op === op ? null : op;
    setMessage(game.op ? 'Jetzt die zweite Zahl antippen.' : '');
    render();
  }

  function afterStep(t) {
    trackBest();
    if (t.e.v === task().t) return finish(t.e);
    const diff = diffOf(game.best.v);
    setMessage(`= ${t.e.v} · Am nächsten bisher: ${game.best.v}${diff ? ` (${diff} daneben)` : ''}`);
    persist();
    render();
  }

  function undo() {
    if (!game || game.done || !game.hist.length) return;
    const h = game.hist.pop();
    game.tiles = h.tiles;
    game.lines = h.lines;
    game.sel = null;
    game.op = null;
    setMessage('Schritt zurückgenommen.');
    persist();
    render();
  }

  function submit() {
    if (!game || game.done) return;
    const best = game.best;
    const diff = diffOf(best.v);
    const medal = rechnenMedal(diff, game.hints);
    const text = medal
      ? `Dein bestes Ergebnis: <strong>${best.v}</strong> – ${diff} daneben. Das gibt ${medalStar(medal)} ${MEDALS[medal].label}.`
      : `Dein bestes Ergebnis: <strong>${best.v}</strong> – ${diff} daneben. Für eine Medaille musst du höchstens ${RECHNEN_BRONZE} daneben liegen. Du kannst es danach nochmal versuchen.`;
    openDialog(`
      <h2>Abgeben?</h2>
      <p>${text}</p>
      <p class="muted small">Genau getroffen: Gold · bis ${RECHNEN_SILBER} daneben: Silber · bis ${RECHNEN_BRONZE}: Bronze</p>
      <div class="row"><button class="btn" value="no">Weiterrechnen</button><button class="btn primary" value="yes">Abgeben</button></div>`,
    (v) => { if (v === 'yes') finish(best); });
  }

  function finish(e) {
    const diff = diffOf(e.v);
    const medal = rechnenMedal(diff, game.hints);
    game.done = true;
    game.sel = null;
    game.op = null;
    game.final = e.op ? `${formula(e)} = ${e.v}` : String(e.v);
    const prev = result(game.stage, game.level);
    let coins = 0;
    if (medal) {
      const better = !prev || MEDAL_RANK[medal] > MEDAL_RANK[prev.medal];
      coins = rechnenCoins(medal, prev?.medal);
      if (better) (prog().levels[game.stage] ||= {})[game.level] = { medal, diff, hints: game.hints };
      ctx.progress().coins += coins;
      store.recordHistory(ctx.progress(), { id: `cr-${game.stage}-${game.level}`, game: 'cleverrechnen', stage: game.stage, level: game.level, medal, hints: game.hints });
    }
    persist();
    updateCoins(coins);
    const head = diff === 0
      ? `🎉 Genau getroffen – ${MEDALS[medal].label}`
      : medal ? `${diff} daneben – ${MEDALS[medal].label}` : `${diff} daneben – leider keine Medaille`;
    const keep = prev && medal && MEDAL_RANK[medal] <= MEDAL_RANK[prev.medal] ? ` · Bisher schon ${MEDALS[prev.medal].label}` : '';
    setMessage(`${head}${coins ? ` · +${coins} 🪙` : ''}${keep}`, medal ? 'success' : '');
    render();
  }

  function hint() {
    if (!game || game.done || game.hints) return;
    const coins = ctx.progress().coins;
    const poor = coins < RECHNEN_HINT_COST;
    openDialog(`
      <h2>Tipp kaufen?</h2>
      <p>Du siehst den ersten Schritt einer möglichen Lösung. Danach gibt es höchstens ${medalStar('silber')} Silber.</p>
      <p class="muted">Kostet ${RECHNEN_HINT_COST} 🪙 · Du hast ${coins} 🪙.</p>
      ${poor ? `<p class="hint-poor">Dir fehlen noch ${RECHNEN_HINT_COST - coins} 🪙.</p>` : ''}
      <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">Für ${RECHNEN_HINT_COST} 🪙 kaufen</button>`}</div>`,
    (v) => {
      if (v !== 'yes' || ctx.progress().coins < RECHNEN_HINT_COST) return;
      ctx.progress().coins -= RECHNEN_HINT_COST;
      updateCoins();
      game.hints = 1;
      game.tip = task().s[0];
      setMessage('');
      persist();
      render();
    });
  }

  function keydown(e) {
    if (!game || game.done) return;
    if (e.key === 'Backspace') { e.preventDefault(); return undo(); }
    const op = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', ':': '÷' }[e.key];
    if (op) tapOp(op);
  }

  function wire() {
    $('cr-tiles').addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (b) tapTile(Number(b.dataset.id));
    });
    $('cr-ops').addEventListener('click', (e) => {
      const b = e.target.closest('[data-op]');
      if (b && !b.disabled) tapOp(b.dataset.op);
    });
    $('cr-undo').addEventListener('click', undo);
    $('cr-hint').addEventListener('click', hint);
    $('cr-submit').addEventListener('click', submit);
    $('cr-list').addEventListener('click', () => ctx.show('levels', { stage: game.stage }));
    $('cr-retry').addEventListener('click', () => play(game.stage, game.level));
    $('cr-next').addEventListener('click', () => play(game.stage, game.level + 1));
    $('cr-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown,
    get game() { return game; },
  };
}
