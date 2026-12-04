// Wortknacker: Oberfläche. Logik in logic/knacker.js, gemeinsame Helfer über ctx aus app.js.
import { upper, MEDALS } from './logic/ladder.js';
import {
  KNACKER_STAGES, KNACKER_HINT_COST, KNACKER_COINS, scoreGuess, knackerMedal, knackerPoints,
  lockedLetters, nextReveal, keyboardState, goldMax, SILVER_MAX,
} from './logic/knacker.js';

const STAGE_ICON = { leicht: '🌱', normal: '🌊', schwer: '⚡' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');

export function createWortknacker(ctx) {
  const { $, openDialog, store, updateCoins, meaningsDialog } = ctx;
  let data = null; // { stages: { leicht: ['haus', …] } }
  let game = null;

  const prog = () => (ctx.progress().wk ||= { levels: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const maxPoints = (stage) => count(stage) * 3;
  const points = (stage) => knackerPoints(prog().levels[stage]);

  async function load() {
    const r = await fetch('knacker.json');
    if (!r.ok) throw new Error(`knacker.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(KNACKER_STAGES);
    return `${keys.reduce((a, k) => a + points(k), 0)}/${keys.reduce((a, k) => a + maxPoints(k), 0)} ⭐ · Wörter mit Farb-Hinweisen`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('wk-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(KNACKER_STAGES)) {
      const results = prog().levels[key] || {};
      const solved = Object.values(results).filter((r) => r.medal).length;
      const pts = points(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${d.length} Buchstaben · Gold bis ${d.gold} Versuche · ${solved}/${count(key)} geknackt</p>
          <div class="progress"><div style="width:${(pts / maxPoints(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Level-Liste ----------
  function renderLevels(stage) {
    const d = KNACKER_STAGES[stage];
    const results = prog().levels[stage] || {};
    const counts = { gold: 0, silber: 0, bronze: 0 };
    for (const r of Object.values(results)) if (r.medal) counts[r.medal]++;
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const done = Object.keys(results).length === count(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Wortknacker · ${d.label}</h2>
      <p class="medal-counts">${['gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p></div>
      <div class="points"><strong>${points(stage)}</strong><span>/${maxPoints(stage)} ⭐</span></div>
      ${done ? '<p class="all-done">🎉 Alle Wörter dieser Stufe geknackt!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]);
    data.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      const state = r ? (r.medal ? ` done medal-bg-${r.medal}` : ' failed') : '';
      b.className = `level-tile level-${stage}${state}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Wort ${n}${r ? (r.medal ? `, ${MEDALS[r.medal].label}` : ', aufgegeben') : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? (r.medal ? medalStar(r.medal) : '<span class="medal-star">✗</span>') : '<span class="medal-star empty">★</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const answer = () => data.stages[game.stage][game.level - 1];
  const len = () => KNACKER_STAGES[game.stage].length;
  const locked = () => lockedLetters(game.rows, answer(), game.revealed);

  function play(stage, level) {
    if (!data.stages[stage]?.[level - 1]) return ctx.show('levels', { stage });
    const r = result(stage, level);
    if (r) {
      // Erstes Ergebnis zählt endgültig: nur ansehen
      game = { v: 1, stage, level, rows: r.rows || [], revealed: [], hints: r.hints || 0, done: true, gaveUp: !!r.gaveUp, view: true };
      game.input = [];
      ctx.show('wkgame');
      setMessage(r.medal ? `Schon geknackt: ${MEDALS[r.medal].label} in ${r.rows.length} Versuchen.` : 'Aufgegeben – dieses Wort zählt nicht mehr.');
      return render();
    }
    game = { v: 1, stage, level, rows: [], revealed: [], hints: 0, done: false, gaveUp: false };
    resetInput();
    persist();
    ctx.show('wkgame');
    setMessage('');
    render();
  }

  function resume(saved) {
    if (!data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    if (!game.input) resetInput();
    ctx.show('wkgame');
    setMessage('Weiter geht’s!');
    render();
    return true;
  }

  function resetInput() {
    const l = locked();
    game.input = l.map((x) => x);
    game.cursor = firstFree();
  }

  function firstFree(from = 0) {
    const l = locked();
    for (let i = from; i < len(); i++) if (!l[i] && !game.input[i]) return i;
    for (let i = 0; i < len(); i++) if (!l[i] && !game.input[i]) return i;
    return null;
  }

  function persist() {
    ctx.progress().wkGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  function cellRow(letters, score = null, opts = {}) {
    const row = document.createElement('div');
    row.className = 'wk-row' + (opts.current ? ' current' : '');
    for (let i = 0; i < len(); i++) {
      const el = document.createElement(opts.current ? 'button' : 'span');
      el.className = 'tile wk-cell';
      const ch = letters[i];
      el.textContent = ch ? upper(ch) : '';
      if (score) el.classList.add(`wk-${score[i]}`);
      if (opts.current) {
        el.type = 'button';
        if (opts.locked[i]) el.classList.add('wk-green', 'wk-locked');
        else if (i === game.cursor) el.classList.add('selected');
        if (!opts.locked[i]) el.addEventListener('click', () => { game.cursor = i; render(); });
      }
      row.append(el);
    }
    return row;
  }

  function render() {
    const d = KNACKER_STAGES[game.stage];
    $('wk-label').textContent = `${d.label} · Wort ${game.level}`;
    $('wk-label').className = `tag tag-${game.stage}`;
    const tries = game.rows.length;
    $('wk-counter').textContent = game.done
      ? (game.gaveUp ? 'Aufgegeben' : `Geknackt in ${tries}`)
      : `Versuch ${tries + 1} · ${tries < goldMax(game.stage) ? 'Gold möglich' : tries < SILVER_MAX ? 'Silber möglich' : 'Bronze'}`;

    const board = $('wk-board');
    board.replaceChildren();
    for (const r of game.rows) board.append(cellRow([...r.guess], r.score));
    if (!game.done) board.append(cellRow(game.input, null, { current: true, locked: locked() }));
    else if (game.gaveUp) board.append(cellRow([...answer()], answer().split('').map(() => 'green')));
    board.scrollTop = board.scrollHeight;

    const kb = keyboardState(game.rows);
    for (const k of $('wk-keyboard').querySelectorAll('.key[data-ch]')) {
      k.classList.remove('wk-green', 'wk-yellow', 'wk-grey');
      if (kb[k.dataset.ch]) k.classList.add(`wk-${kb[k.dataset.ch]}`);
    }
    $('wk-keyboard').classList.toggle('disabled', game.done);
    const hb = $('wk-hint');
    hb.disabled = game.done || nextReveal(locked()) === null;
    hb.innerHTML = `💡 Buchstabe <small>${KNACKER_HINT_COST}🪙</small>`;
    $('wk-giveup').disabled = game.done;
  }

  function setMessage(text, kind = '') {
    const m = $('wk-message');
    m.textContent = text;
    m.className = `message ${kind}`;
    if (kind === 'error') {
      const row = $('wk-board').querySelector('.current');
      row?.classList.remove('shake');
      void row?.offsetWidth;
      row?.classList.add('shake');
    }
  }

  function type(ch) {
    if (!game || game.done) return;
    if (game.cursor == null) game.cursor = firstFree();
    if (game.cursor == null) return setMessage('Alle Felder voll – prüfen oder löschen.');
    game.input[game.cursor] = ch;
    game.cursor = firstFree(game.cursor + 1);
    setMessage('');
    persist();
    render();
  }

  function erase() {
    if (!game || game.done) return;
    const l = locked();
    // Feld am Cursor leeren, sonst das letzte gefüllte freie Feld davor
    let i = game.cursor != null && game.input[game.cursor] && !l[game.cursor] ? game.cursor : null;
    if (i == null) {
      const start = game.cursor == null ? len() - 1 : game.cursor - 1;
      for (let j = start; j >= 0; j--) if (!l[j] && game.input[j]) { i = j; break; }
    }
    if (i == null) return;
    game.input[i] = null;
    game.cursor = i;
    persist();
    render();
  }

  function submit() {
    if (!game || game.done) return;
    if (game.input.some((x) => !x)) return setMessage('Noch nicht vollständig.', 'error');
    const guess = game.input.join('');
    if (!ctx.allowed(len()).has(guess)) return setMessage(`„${upper(guess)}“ ist kein gültiges Wort – zählt nicht als Versuch.`, 'error');
    const score = scoreGuess(guess, answer());
    game.rows.push({ guess, score });
    if (guess === answer()) return finish();
    resetInput();
    const found = score.filter((s) => s !== 'grey').length;
    setMessage(found ? '' : 'Kein Buchstabe passt.');
    persist();
    render();
  }

  function saveResult(extra) {
    (prog().levels[game.stage] ||= {})[game.level] = { rows: game.rows, hints: game.hints, ...extra };
  }

  function finish() {
    game.done = true;
    const m = knackerMedal(game.rows.length, game.hints, game.stage);
    const coins = KNACKER_COINS[m];
    saveResult({ medal: m });
    ctx.progress().coins += coins;
    store.recordHistory(ctx.progress(), { id: `wk-${game.stage}-${game.level}`, game: 'wortknacker', stage: game.stage, level: game.level, attempts: game.rows.length, medal: m, hints: game.hints });
    persist();
    updateCoins(coins);
    setMessage('Geknackt!', 'success');
    render();
    resultDialog(m, coins);
  }

  function resultDialog(m, coins = 0) {
    const w = answer();
    const hasNext = game.level < count(game.stage);
    const n = game.rows.length;
    openDialog(`
      ${game.gaveUp ? `<h2>Das Wort war</h2><p class="wk-answer">${upper(w)}</p>`
    : `<h2>Geknackt!</h2><div class="medal-big medal-${m}">★<span>${MEDALS[m].label}</span></div>
       <p class="center"><strong>${upper(w)}</strong> in ${n} Versuch${n === 1 ? '' : 'en'}${game.hints ? ` · ${game.hints} Tipp${game.hints > 1 ? 's' : ''} (max. Silber)` : ''}</p>`}
      ${coins ? `<p class="bonus"><span class="chip gold">+${coins} 🪙</span></p>` : ''}
      <div class="wk-mini">${game.rows.map((r) => `<div>${r.score.map((s) => `<i class="wk-${s}"></i>`).join('')}</div>`).join('')}</div>
      <div class="row"><button class="btn" value="meanings">📖 Bedeutung</button></div>
      <div class="row">
        <button class="btn" value="list">Wort-Liste</button>
        ${hasNext ? `<button class="btn primary" value="next">Wort ${game.level + 1} ›</button>` : ''}
      </div>`,
    (v) => {
      if (v === 'list') ctx.show('levels', { stage: game.stage });
      if (v === 'next') play(game.stage, game.level + 1);
      if (v === 'meanings') meaningsDialog([w], () => resultDialog(m));
    });
  }

  function hint() {
    if (!game || game.done) return;
    const i = nextReveal(locked());
    if (i === null) return;
    const coins = ctx.progress().coins;
    const poor = coins < KNACKER_HINT_COST;
    openDialog(`
      <h2>Buchstaben aufdecken?</h2>
      <p>Ein noch fehlender Buchstabe wird grün an seine Stelle gesetzt.</p>
      <p class="muted small">Mit Tipp gibt es höchstens ${medalStar('silber')} Silber.</p>
      <p class="muted">Kostet ${KNACKER_HINT_COST} 🪙 · Du hast ${coins} 🪙.</p>
      ${poor ? `<p class="hint-poor">Dir fehlen noch ${KNACKER_HINT_COST - coins} 🪙.</p>` : ''}
      <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">Für ${KNACKER_HINT_COST} 🪙 kaufen</button>`}</div>`,
    (v) => {
      if (v !== 'yes' || ctx.progress().coins < KNACKER_HINT_COST) return;
      ctx.progress().coins -= KNACKER_HINT_COST;
      updateCoins();
      game.hints += 1;
      game.revealed.push(i);
      game.input[i] = answer()[i];
      if (game.cursor === i) game.cursor = firstFree();
      setMessage(`Buchstabe ${i + 1} ist ${upper(answer()[i])}.`);
      persist();
      render();
    });
  }

  function giveUp() {
    openDialog(`
      <h2>Aufgeben?</h2>
      <p>Das Wort wird angezeigt und zählt dann <strong>endgültig ohne Stern</strong> – auch später nicht mehr.</p>
      <p class="muted small">Tipp: Für ${KNACKER_HINT_COST} 🪙 kannst du stattdessen einen Buchstaben aufdecken und noch Silber oder Bronze holen.</p>
      <div class="row"><button class="btn" value="no">Weiterraten</button><button class="btn primary" value="yes">Aufgeben</button></div>`,
    (v) => {
      if (v !== 'yes') return;
      game.done = true;
      game.gaveUp = true;
      saveResult({ medal: null, gaveUp: true });
      store.recordHistory(ctx.progress(), { id: `wk-${game.stage}-${game.level}`, game: 'wortknacker', stage: game.stage, level: game.level, gaveUp: true });
      persist();
      render();
      resultDialog(null);
    });
  }

  function keydown(e) {
    if (!game) return;
    if (e.key === 'Enter') { e.preventDefault(); return submit(); }
    if (e.key === 'Backspace') return erase();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const l = locked();
      let i = game.cursor ?? 0;
      for (let k = 0; k < len(); k++) {
        i = (i + (e.key === 'ArrowLeft' ? len() - 1 : 1)) % len();
        if (!l[i]) break;
      }
      game.cursor = i;
      return render();
    }
    if (/^[a-zäöüß]$/i.test(e.key)) type(e.key.toLowerCase());
  }

  function help() {
    openDialog(`
      <h2>Wortknacker</h2>
      <ol class="rules">
        <li>Errate das gesuchte Wort. Die Kästchen zeigen, wie viele Buchstaben es hat.</li>
        <li>Nach jedem Versuch: <span class="tile tiny wk-green">A</span> richtig an dieser Stelle, <span class="tile tiny wk-yellow">A</span> kommt vor, aber woanders, <span class="tile tiny wk-grey">A</span> kommt nicht (mehr) vor.</li>
        <li>Ein Buchstabe wird nur so oft markiert, wie er im Wort vorkommt.</li>
        <li>Grüne Buchstaben bleiben in der nächsten Reihe stehen – du füllst nur die Lücken.</li>
        <li>Unbegrenzt viele Versuche: ${medalStar('gold')} Gold bis ${game ? goldMax(game.stage) : 4} Versuche${!game || game.stage !== 'leicht' ? ' (Leicht: bis 3)' : ''}, ${medalStar('silber')} Silber bis ${SILVER_MAX}, ${medalStar('bronze')} Bronze ab ${SILVER_MAX + 1}. Nur gültige Wörter zählen.</li>
        <li>💡 Für ${KNACKER_HINT_COST} 🪙 deckst du einen Buchstaben auf – dann höchstens Silber.</li>
        <li>Das erste Ergebnis zählt: Gold +${KNACKER_COINS.gold} 🪙, Silber +${KNACKER_COINS.silber} 🪙, Bronze +${KNACKER_COINS.bronze} 🪙.</li>
      </ol>
      <div class="row"><button class="btn primary" value="ok">Los</button></div>`);
  }

  function wire() {
    const kb = $('wk-keyboard');
    ctx.buildKeyboard(kb, type);
    const row = document.createElement('div');
    row.className = 'kb-row wk-actions-row';
    row.innerHTML = '<button type="button" class="key wide" id="wk-erase" aria-label="Löschen">⌫ Löschen</button><button type="button" class="key wide primary" id="wk-enter" aria-label="Prüfen">✓ Prüfen</button>';
    kb.append(row);
    $('wk-erase').addEventListener('click', erase);
    $('wk-enter').addEventListener('click', submit);
    $('wk-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
    $('wk-hint').addEventListener('click', hint);
    $('wk-giveup').addEventListener('click', giveUp);
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown, help,
    get game() { return game; },
  };
}
