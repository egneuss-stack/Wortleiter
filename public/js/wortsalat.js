// Wortsalat: Oberfläche. Logik in logic/salat.js, gemeinsame Helfer über ctx aus app.js.
import { upper, MEDALS } from './logic/ladder.js';
import {
  SALAT_STAGES, SALAT_HINT_FIRST, SALAT_HINT_WORD, SALAT_BONUS_MAX,
  validPath, salatMedal, salatPoints, salatCoins,
} from './logic/salat.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡', mega: '🐘' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const big = (w) => [...w].map(upper).join('');
const SQ3 = Math.sqrt(3) / 2;

export function createWortsalat(ctx) {
  const { $, openDialog, store, updateCoins } = ctx;
  let data = null; // { stages: { leicht: [{ l: 'buchstaben', w: [{w, p:[…]}], b: [bonus…] }] } }
  let game = null;
  let path = []; // aktuell gewischte Waben
  let drag = null; // { moved: bool }
  let geo = null; // { w, h } in px
  let flash = null; // { cells, k } – gefundenes Wort leuchtet kurz auf
  let flashTimer = 0;

  // v2: Wörter überkreuzen sich – alter Fortschritt (Aufteil-Variante) wird verworfen
  const prog = () => {
    const p = ctx.progress();
    if (p.ws?.v !== 2) p.ws = { v: 2, levels: {} };
    return p.ws;
  };
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const maxPoints = (stage) => count(stage) * 3;
  const points = (stage) => salatPoints(prog().levels[stage]);

  async function load() {
    const r = await fetch('wortsalat.json');
    if (!r.ok) throw new Error(`wortsalat.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(SALAT_STAGES);
    return `${keys.reduce((a, k) => a + points(k), 0)}/${keys.reduce((a, k) => a + maxPoints(k), 0)} ⭐ · Wörter im Buchstabensalat`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('ws-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(SALAT_STAGES)) {
      const results = prog().levels[key] || {};
      const solved = Object.keys(results).length;
      const pts = points(key);
      const n = d.cols * d.rows;
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${n} Buchstaben · ${d.words} Wörter · ${solved}/${count(key)} gelöst</p>
          <div class="progress"><div style="width:${(pts / maxPoints(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Level-Liste ----------
  function renderLevels(stage) {
    const d = SALAT_STAGES[stage];
    const results = prog().levels[stage] || {};
    const counts = { gold: 0, silber: 0, bronze: 0 };
    for (const r of Object.values(results)) if (r.medal) counts[r.medal]++;
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const done = Object.keys(results).length === count(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Wortsalat · ${d.label}</h2>
      <p class="medal-counts">${['gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p></div>
      <div class="points"><strong>${points(stage)}</strong><span>/${maxPoints(stage)} ⭐</span></div>
      ${done ? '<p class="all-done">🎉 Alle Level dieser Stufe gelöst!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]);
    data.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      b.className = `level-tile level-${stage}${r ? ` done medal-bg-${r.medal}` : ''}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Level ${n}${r ? `, ${MEDALS[r.medal].label}` : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? medalStar(r.medal) : '<span class="medal-star empty">★</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const level = () => data.stages[game.stage][game.level - 1];
  const dims = () => SALAT_STAGES[game.stage];
  const letters = () => [...level().l];
  const hints = () => game.firstHints.length + game.revealed.length;

  function play(stage, n) {
    if (!data.stages[stage]?.[n - 1]) return ctx.show('levels', { stage });
    const r = result(stage, n);
    const all = data.stages[stage][n - 1].w.map((_, k) => k);
    game = r
      ? { v: 2, stage, level: n, found: all, revealed: [], firstHints: [], bonus: [], bonusCoins: 0, done: true, medal: r.medal }
      : { v: 2, stage, level: n, found: [], revealed: [], firstHints: [], bonus: [], bonusCoins: 0, done: false };
    path = [];
    flash = null;
    persist();
    ctx.show('wsgame');
    setMessage(r ? `Schon gelöst: ${MEDALS[r.medal].label}.` : '');
    render();
  }

  function resume(saved) {
    if (saved.v !== 2 || !data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    path = [];
    flash = null;
    ctx.show('wsgame');
    setMessage('Weiter geht’s!');
    render();
    return true;
  }

  function persist() {
    ctx.progress().wsGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  function layout() {
    const d = dims();
    const board = $('ws-board');
    const avail = board.parentElement.clientWidth || 360;
    const wByWidth = avail / (0.75 * (d.cols - 1) + 1);
    const wByHeight = (window.innerHeight * (d.tall ? 0.58 : 0.46)) / (SQ3 * (d.rows + 0.5));
    const w = Math.floor(Math.min(wByWidth, wByHeight, 104));
    const h = w * SQ3;
    geo = { w, h };
    board.style.width = `${w * (0.75 * (d.cols - 1) + 1)}px`;
    board.style.height = `${h * (d.rows + 0.5)}px`;
    board.style.setProperty('--hex', `${w}px`);
  }

  const center = (i) => {
    const { cols } = dims();
    const c = i % cols;
    const r = Math.floor(i / cols);
    return { x: c * 0.75 * geo.w + geo.w / 2, y: r * geo.h + (c % 2 ? geo.h / 2 : 0) + geo.h / 2 };
  };

  function render() {
    const d = dims();
    const lv = level();
    $('ws-label').textContent = `${d.label} · Level ${game.level}`;
    $('ws-label').className = `tag tag-${game.stage}`;
    $('ws-counter').textContent = `${game.found.length}/${lv.w.length} Wörter`;

    // Gesuchte Wörter: Kästchen (Leicht/Mittel) oder nur gefundene Wörter (Schwer)
    const slots = $('ws-slots');
    slots.innerHTML = lv.w.map((x, k) => {
      const f = game.found.includes(k);
      if (!d.slots && !f) return '';
      return `<span class="ws-slot${f ? ` found c${k}` : ''}${game.revealed.includes(k) ? ' revealed' : ''}">${[...x.w].map((ch) => `<i>${f ? upper(ch) : ''}</i>`).join('')}</span>`;
    }).join('') + (!d.slots && game.found.length < lv.w.length ? `<span class="ws-left">noch ${lv.w.length - game.found.length} Wörter</span>` : '');

    layout();
    const board = $('ws-board');
    const L = letters();
    const lit = new Set(flash?.cells || []);
    const hinted = new Set(game.firstHints.filter((k) => !game.found.includes(k)).map((k) => lv.w[k].p[0]));
    board.querySelectorAll('.ws-hex').forEach((el) => el.remove());
    L.forEach((ch, i) => {
      const { x, y } = center(i);
      const el = document.createElement('div');
      el.className = `ws-hex${lit.has(i) && !path.includes(i) ? ` flash c${flash.k}` : ''}${path.includes(i) ? ' sel' : ''}${hinted.has(i) ? ' hint' : ''}`;
      el.style.left = `${x - geo.w / 2}px`;
      el.style.top = `${y - geo.h / 2}px`;
      el.dataset.i = i;
      el.innerHTML = `<span>${upper(ch)}</span>`;
      board.append(el);
    });
    drawLine();
    $('ws-current').textContent = path.length ? big(path.map((i) => L[i]).join('')) : '';
    $('ws-current').classList.toggle('empty', !path.length);

    $('ws-controls').hidden = game.done;
    $('ws-after').hidden = !game.done;
    $('ws-next').hidden = game.level >= count(game.stage);
    $('ws-ok').disabled = path.length < 3;
    $('ws-clear').disabled = !path.length;
    $('ws-hint-first').innerHTML = `💡 Anfang <small>${SALAT_HINT_FIRST}🪙</small>`;
    $('ws-hint-word').innerHTML = `🔍 Wort <small>${SALAT_HINT_WORD}🪙</small>`;
    const open = lv.w.some((_, k) => !game.found.includes(k) && !game.firstHints.includes(k));
    $('ws-hint-first').disabled = !open;
    $('ws-hint-word').disabled = game.found.length === lv.w.length;
    $('ws-bonus').textContent = `⭐ ${game.bonus.length} Bonus`;
    $('ws-bonus').hidden = !game.bonus.length;
  }

  function drawLine() {
    const svg = $('ws-line');
    if (path.length < 2) { svg.innerHTML = ''; return; }
    const pts = path.map((i) => { const c = center(i); return `${c.x},${c.y}`; }).join(' ');
    svg.setAttribute('viewBox', `0 0 ${$('ws-board').clientWidth} ${$('ws-board').clientHeight}`);
    svg.innerHTML = `<polyline points="${pts}" />`;
  }

  function setMessage(text, kind = '') {
    const m = $('ws-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  // ---------- Wischen & Tippen ----------
  function cellAt(ev) {
    const rect = $('ws-board').getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    let best = -1; let dist = Infinity;
    for (let i = 0; i < letters().length; i++) {
      const c = center(i);
      const dd = Math.hypot(c.x - x, c.y - y);
      if (dd < dist) { dist = dd; best = i; }
    }
    // Nur im inneren Bereich der Wabe treffen – so rutscht man beim Wischen nicht in Nachbarn
    return dist < geo.h * 0.42 ? best : -1;
  }

  const usable = (i) => i >= 0;

  function lightUp(cells, k) {
    flash = { cells, k };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { flash = null; if (game && !$('view-wsgame').hidden) render(); }, 1200);
  }

  function extend(i) {
    if (!usable(i)) return false;
    const { cols, rows } = dims();
    const last = path[path.length - 1];
    if (path.length >= 2 && i === path[path.length - 2]) { path.pop(); return true; } // zurückwischen
    if (path.includes(i)) return false;
    if (path.length && !validPath([last, i], cols, rows)) return false;
    path.push(i);
    return true;
  }

  function onDown(ev) {
    if (!game || game.done) return;
    const i = cellAt(ev);
    if (!usable(i)) return;
    ev.preventDefault();
    $('ws-board').setPointerCapture?.(ev.pointerId);
    drag = { moved: false, start: i };
    // Tippen auf die letzte Wabe nimmt sie zurück; sonst anhängen oder neu beginnen
    if (path.length && path[path.length - 1] === i) { drag.tapRemove = true; }
    else if (!extend(i)) path = [i];
    setMessage('');
    render();
  }

  function onMove(ev) {
    if (!drag) return;
    const i = cellAt(ev);
    if (i < 0 || i === path[path.length - 1]) return;
    if (extend(i)) { drag.moved = true; drag.tapRemove = false; render(); }
  }

  function onUp() {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved) return submit(); // gewischt → sofort prüfen
    if (d.tapRemove) { path.pop(); render(); } // Tippen: Weg bleibt stehen, Prüfen per ✓
  }

  function submit() {
    if (!game || game.done) return;
    if (path.length < 3) { path = []; render(); return setMessage('Mindestens 3 Buchstaben.', 'error'); }
    const lv = level();
    const L = letters();
    const word = path.map((i) => L[i]).join('');
    const k = lv.w.findIndex((x, j) => !game.found.includes(j) && x.w === word);
    const cells = path;
    path = [];
    if (k >= 0) {
      game.found.push(k);
      lightUp(cells, k);
      setMessage(`✓ ${big(word)}`, 'success');
      if (game.found.length === lv.w.length) return finish();
      persist();
      return render();
    }
    if (lv.w.some((x) => x.w === word)) { setMessage(`${big(word)} hast du schon.`); return render(); }
    if (lv.b.includes(word)) {
      if (game.bonus.includes(word)) { setMessage(`Bonuswort ${big(word)} hast du schon.`); return render(); }
      game.bonus.push(word);
      let gain = 0;
      if (game.bonusCoins < SALAT_BONUS_MAX && !result(game.stage, game.level)) {
        game.bonusCoins += 1;
        gain = 1;
        ctx.progress().coins += 1;
        updateCoins(1);
      }
      setMessage(`⭐ Bonuswort ${big(word)}${gain ? ' +1 🪙' : ''}`, 'success');
      persist();
      return render();
    }
    setMessage(`${big(word)} ist kein gesuchtes Wort.`, 'error');
    const sel = $('ws-board');
    sel.classList.remove('shake'); void sel.offsetWidth; sel.classList.add('shake');
    render();
  }

  function finish() {
    game.done = true;
    const medal = salatMedal(hints());
    const self = game.found.filter((k) => !game.revealed.includes(k)).length;
    const coins = salatCoins(self, medal);
    game.medal = medal;
    (prog().levels[game.stage] ||= {})[game.level] = { medal, hints: hints() };
    ctx.progress().coins += coins;
    persist();
    updateCoins(coins);
    setMessage(`🎉 Geschafft – ${MEDALS[medal].label} · +${coins} 🪙`, 'success');
    render();
  }

  function buy(cost, title, text, onYes) {
    const coins = ctx.progress().coins;
    const poor = coins < cost;
    openDialog(`
      <h2>${title}</h2>
      <p>${text}</p>
      <p class="muted small">Ohne Tipp gibt es ${medalStar('gold')} Gold, mit einem Tipp ${medalStar('silber')} Silber, sonst ${medalStar('bronze')} Bronze.</p>
      <p class="muted">Kostet ${cost} 🪙 · Du hast ${coins} 🪙.</p>
      ${poor ? `<p class="hint-poor">Dir fehlen noch ${cost - coins} 🪙.</p>` : ''}
      <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">Für ${cost} 🪙 kaufen</button>`}</div>`,
    (v) => {
      if (v !== 'yes' || ctx.progress().coins < cost) return;
      ctx.progress().coins -= cost;
      updateCoins();
      onYes();
    });
  }

  function hintFirst() {
    if (!game || game.done) return;
    const lv = level();
    const k = lv.w.findIndex((_, j) => !game.found.includes(j) && !game.firstHints.includes(j));
    if (k < 0) return;
    buy(SALAT_HINT_FIRST, 'Anfangsbuchstaben zeigen?', 'Der erste Buchstabe eines gesuchten Wortes leuchtet auf.', () => {
      game.firstHints.push(k);
      setMessage(`💡 Ein Wort mit ${lv.w[k].w.length} Buchstaben beginnt mit ${upper(lv.w[k].w[0])}.`);
      persist();
      render();
    });
  }

  function hintWord() {
    if (!game || game.done) return;
    const lv = level();
    // Bevorzugt ein Wort, dessen Anfang schon verraten ist
    const open = lv.w.map((_, j) => j).filter((j) => !game.found.includes(j));
    const k = open.find((j) => game.firstHints.includes(j)) ?? open[0];
    if (k === undefined) return;
    buy(SALAT_HINT_WORD, 'Wort aufdecken?', 'Ein gesuchtes Wort wird komplett aufgedeckt (ohne Münze für dieses Wort).', () => {
      game.revealed.push(k);
      game.found.push(k);
      path = [];
      lightUp(lv.w[k].p, k);
      setMessage(`🔍 ${big(lv.w[k].w)}`);
      if (game.found.length === lv.w.length) return finish();
      persist();
      render();
    });
  }

  function keydown(e) {
    if (!game) return;
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    if (e.key === 'Escape' || e.key === 'Backspace') { path = []; render(); }
  }

  function wire() {
    const board = $('ws-board');
    board.addEventListener('pointerdown', onDown);
    board.addEventListener('pointermove', onMove);
    board.addEventListener('pointerup', onUp);
    board.addEventListener('pointercancel', () => { drag = null; });
    $('ws-ok').addEventListener('click', submit);
    $('ws-clear').addEventListener('click', () => { path = []; setMessage(''); render(); });
    $('ws-hint-first').addEventListener('click', hintFirst);
    $('ws-hint-word').addEventListener('click', hintWord);
    $('ws-list').addEventListener('click', () => ctx.show('levels', { stage: game.stage }));
    $('ws-next').addEventListener('click', () => play(game.stage, game.level + 1));
    $('ws-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
    window.addEventListener('resize', () => { if (game && !$('view-wsgame').hidden) render(); });
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown,
    get game() { return game; },
  };
}
