// Wortblitz: Oberfläche. Logik in logic/blitz.js, gemeinsame Helfer über ctx aus app.js.
import { upper, MEDALS } from './logic/ladder.js';
import {
  BLITZ_STAGES, BLITZ_MIN, BLITZ_FULL_BONUS, scoreWord, blitzMedal, blitzPoints, blitzCoins,
} from './logic/blitz.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const big = (w) => [...w].map(upper).join('');
const RANK = { bronze: 1, silber: 2, gold: 3 };

export function createWortblitz(ctx) {
  const { $, openDialog, store, updateCoins } = ctx;
  let data = null; // { stages: { leicht: [{ l, full, t: {bronze, silber, gold}, w: [...], c: [Indizes häufiger Wörter] }] } }
  let game = null;
  let timer = 0;
  let lastTick = 0;

  const prog = () => (ctx.progress().wb ||= { levels: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const maxPoints = (stage) => count(stage) * 3;
  const points = (stage) => blitzPoints(prog().levels[stage]);

  async function load() {
    const r = await fetch('wortblitz.json');
    if (!r.ok) throw new Error(`wortblitz.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(BLITZ_STAGES);
    return `${keys.reduce((a, k) => a + points(k), 0)}/${keys.reduce((a, k) => a + maxPoints(k), 0)} ⭐ · Wörter gegen die Uhr`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('wb-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(BLITZ_STAGES)) {
      const results = prog().levels[key] || {};
      const solved = Object.keys(results).length;
      const pts = points(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${d.letters} Buchstaben · ${d.seconds} Sekunden · ${solved}/${count(key)} geschafft</p>
          <div class="progress"><div style="width:${(pts / maxPoints(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Level-Liste ----------
  function renderLevels(stage) {
    const d = BLITZ_STAGES[stage];
    const results = prog().levels[stage] || {};
    const counts = { gold: 0, silber: 0, bronze: 0 };
    for (const r of Object.values(results)) if (r.medal) counts[r.medal]++;
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const allGold = counts.gold === count(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Wortblitz · ${d.label}</h2>
      <p class="medal-counts">${['gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p></div>
      <div class="points"><strong>${points(stage)}</strong><span>/${maxPoints(stage)} ⭐</span></div>
      ${allGold ? '<p class="all-done">🎉 Überall Gold!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]);
    data.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      b.className = `level-tile level-${stage}${r ? ` done medal-bg-${r.medal}` : ''}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Level ${n}${r ? `, ${MEDALS[r.medal].label}, ${r.score} Punkte` : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? medalStar(r.medal) : '<span class="medal-star empty">★</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const level = () => data.stages[game.stage][game.level - 1];
  const letters = () => [...game.letters];
  const valid = () => (game._valid ||= new Set(level().w));
  const score = () => game.found.reduce((a, w) => a + scoreWord(w, level().l), 0);

  function play(stage, n) {
    if (!data.stages[stage]?.[n - 1]) return ctx.show('levels', { stage });
    if (game && !game.done && game.stage === stage && game.level === n) return resume(game);
    const lv = data.stages[stage][n - 1];
    game = { v: 1, stage, level: n, letters: lv.l, picked: [], found: [], left: BLITZ_STAGES[stage].seconds * 1000, done: false, paused: false, started: false };
    persist();
    ctx.show('wbgame');
    setMessage('');
    render();
    start();
  }

  function resume(saved) {
    if (!data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = { ...saved, picked: [], paused: true };
    ctx.show('wbgame');
    setMessage('');
    render();
    return true;
  }

  function persist() {
    const g = game && !game.done ? { ...game } : null;
    if (g) delete g._valid;
    ctx.progress().wbGame = g;
    store.saveProgress(ctx.progress());
  }

  // ---------- Uhr ----------
  function start() {
    if (!game || game.done) return;
    game.paused = false;
    game.started = true;
    lastTick = performance.now();
    clearInterval(timer);
    timer = setInterval(tick, 200);
    render();
  }

  function tick() {
    if (!game || game.done || game.paused) return;
    const now = performance.now();
    game.left -= now - lastTick;
    lastTick = now;
    if (game.left <= 0) { game.left = 0; return finish(); }
    renderClock();
  }

  function pause() {
    if (!game || game.done || game.paused) return;
    tick();
    game.paused = true;
    clearInterval(timer);
    persist();
    render();
  }

  function stopTimer() { clearInterval(timer); }

  function renderClock() {
    const d = BLITZ_STAGES[game.stage];
    const s = Math.ceil(game.left / 1000);
    $('wb-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('wb-time').classList.toggle('urgent', s <= 10 && !game.done);
    $('wb-bar').style.width = `${(game.left / (d.seconds * 1000)) * 100}%`;
  }

  function render() {
    const d = BLITZ_STAGES[game.stage];
    const lv = level();
    $('wb-label').textContent = `${d.label} · Level ${game.level}`;
    $('wb-label').className = `tag tag-${game.stage}`;
    renderClock();
    const sc = score();
    const next = ['bronze', 'silber', 'gold'].find((m) => sc < lv.t[m]);
    $('wb-score').innerHTML = `<strong>${sc}</strong> Punkte${next ? ` · ${medalStar(next)} ab ${lv.t[next]}` : ` · ${medalStar('gold')} Gold!`}`;

    const L = letters();
    const tiles = $('wb-tiles');
    tiles.replaceChildren();
    L.forEach((ch, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `wb-tile${game.picked.includes(i) ? ' used' : ''}`;
      b.textContent = upper(ch);
      b.dataset.i = i;
      b.disabled = game.done || game.paused || game.picked.includes(i);
      tiles.append(b);
    });
    tiles.classList.toggle('covered', game.paused && !game.done);
    $('wb-pause').hidden = !(game.paused && !game.done);
    $('wb-pause-btn').textContent = game.started ? '▶ Weiter' : '▶ Los geht’s';

    const cur = game.picked.map((i) => L[i]).join('');
    $('wb-current').textContent = cur ? big(cur) : '';
    $('wb-current').classList.toggle('empty', !cur);

    $('wb-found').innerHTML = game.found.length
      ? [...game.found].reverse().map((w) => `<span class="wb-word${[...w].length === L.length ? ' full' : ''}">${big(w)} <small>+${scoreWord(w, lv.l)}</small></span>`).join('')
      : '<span class="muted small">Noch keine Wörter</span>';

    $('wb-controls').hidden = game.done;
    $('wb-after').hidden = !game.done;
    $('wb-next').hidden = game.level >= count(game.stage);
    $('wb-ok').disabled = game.picked.length < BLITZ_MIN || game.paused;
    $('wb-back').disabled = !game.picked.length || game.paused;
    $('wb-shuffle').disabled = game.paused || game.done;
    $('wb-missed').hidden = !game.done;
    if (game.done) renderMissed();
  }

  function renderMissed() {
    const lv = level();
    const found = new Set(game.found);
    const common = lv.c.map((i) => lv.w[i]).filter((w) => !found.has(w));
    const rare = lv.w.filter((w) => !found.has(w)).length - common.length;
    const fullHit = found.has(lv.full) ? '' : `<p class="muted small">Volltreffer wäre gewesen: <strong>${big(lv.full)}</strong></p>`;
    $('wb-missed').innerHTML = `<h3>Verpasst</h3>${fullHit}
      ${common.length ? `<p class="wb-missed-list">${common.map(big).join(' · ')}</p>` : '<p class="muted small">Alle häufigen Wörter gefunden! 🎉</p>'}
      ${rare > 0 ? `<p class="muted small">+ ${rare} seltene Wörter</p>` : ''}`;
  }

  function setMessage(text, kind = '') {
    const m = $('wb-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  function pick(i) {
    if (!game || game.done || game.paused || game.picked.includes(i)) return;
    game.picked.push(i);
    setMessage('');
    render();
  }

  function back() {
    if (!game || game.done || game.paused) return;
    game.picked.pop();
    render();
  }

  function submit() {
    if (!game || game.done || game.paused) return;
    const L = letters();
    const w = game.picked.map((i) => L[i]).join('');
    game.picked = [];
    if ([...w].length < BLITZ_MIN) { render(); return setMessage(`Mindestens ${BLITZ_MIN} Buchstaben.`, 'error'); }
    if (game.found.includes(w)) { render(); return setMessage(`${big(w)} hast du schon.`); }
    if (!valid().has(w)) {
      render();
      const t = $('wb-tiles');
      t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake');
      return setMessage(`${big(w)} kenne ich nicht.`, 'error');
    }
    game.found.push(w);
    const pts = scoreWord(w, level().l);
    setMessage([...w].length === L.length ? `⚡ Volltreffer! ${big(w)} +${pts}` : `✓ ${big(w)} +${pts}`, 'success');
    persist();
    render();
  }

  function shuffleLetters() {
    if (!game || game.done || game.paused) return;
    const L = letters();
    const keep = game.picked.map((i) => L[i]);
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    game.letters = L.join('');
    // Bereits gewählte Buchstaben auf die neuen Plätze übertragen
    const used = new Set();
    game.picked = keep.map((ch) => { const i = L.findIndex((x, k) => x === ch && !used.has(k)); used.add(i); return i; });
    persist();
    render();
  }

  function finish() {
    stopTimer();
    game.done = true;
    game.picked = [];
    const lv = level();
    const sc = score();
    const medal = blitzMedal(sc, lv.t);
    const prev = result(game.stage, game.level);
    let coins = 0;
    if (medal) {
      coins = blitzCoins(medal, prev?.medal);
      if (!prev || RANK[medal] > RANK[prev.medal] || (medal === prev.medal && sc > prev.score)) {
        (prog().levels[game.stage] ||= {})[game.level] = { medal, score: Math.max(sc, prev?.medal === medal ? prev.score : 0) };
      }
      ctx.progress().coins += coins;
    }
    store.recordHistory(ctx.progress(), { id: `wb-${game.stage}-${game.level}`, game: 'wortblitz', stage: game.stage, level: game.level, score: sc, medal });
    persist();
    if (coins) updateCoins(coins);
    const best = prev && (!medal || RANK[prev.medal] > RANK[medal]) ? ` · Bestes bisher: ${MEDALS[prev.medal].label}` : '';
    const why = game.left > 0 ? '🏁 Runde beendet' : '⏱ Zeit um';
    setMessage(medal
      ? `${why} – ${sc} Punkte · ${MEDALS[medal].label}${coins ? ` · +${coins} 🪙` : ''}${best}`
      : `${why} – ${sc} Punkte. Für Bronze brauchst du ${lv.t.bronze}.${best}`, medal ? 'success' : '');
    render();
  }

  function quitEarly() {
    if (!game || game.done) return;
    pause();
    openDialog(`
      <h2>Runde beenden?</h2>
      <p>Die Runde wird jetzt mit ${score()} Punkten gewertet.</p>
      <div class="row"><button class="btn" value="no">Weiterspielen</button><button class="btn primary" value="yes">Beenden</button></div>`,
    (v) => { if (v === 'yes') finish(); });
  }

  function keydown(e) {
    if (!game || game.done) return;
    if (game.paused) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } return; }
    if (e.key === 'Enter') { e.preventDefault(); return submit(); }
    if (e.key === 'Backspace') return back();
    const ch = e.key.toLowerCase();
    if (/^[a-zäöüß]$/.test(ch)) {
      const i = letters().findIndex((x, k) => x === ch && !game.picked.includes(k));
      if (i >= 0) pick(i);
    }
  }

  function wire() {
    $('wb-tiles').addEventListener('click', (e) => {
      const b = e.target.closest('.wb-tile');
      if (b) pick(Number(b.dataset.i));
    });
    $('wb-ok').addEventListener('click', submit);
    $('wb-back').addEventListener('click', back);
    $('wb-shuffle').addEventListener('click', shuffleLetters);
    $('wb-stop').addEventListener('click', quitEarly);
    $('wb-pause-btn').addEventListener('click', start);
    $('wb-retry').addEventListener('click', () => play(game.stage, game.level));
    $('wb-list').addEventListener('click', () => ctx.show('levels', { stage: game.stage }));
    $('wb-next').addEventListener('click', () => play(game.stage, game.level + 1));
    $('wb-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
    // App verlassen oder Ansicht wechseln → Uhr anhalten, Buchstaben verdecken
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('pagehide', pause);
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown, pause,
    get game() { return game; },
  };
}
