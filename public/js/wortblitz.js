// Wortblitz: Oberfläche. Logik in logic/blitz.js, gemeinsame Helfer über ctx aus app.js.
import { upper, MEDALS } from './logic/ladder.js';
import {
  BLITZ_STAGES, BLITZ_MIN, BLITZ_FULL_BONUS, scoreWord, blitzMedal, blitzPoints, blitzCoins,
} from './logic/blitz.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const big = (w) => [...w].map(upper).join('');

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
      const solved = Object.values(results).filter((r) => r.medal).length;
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
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]?.medal && !results[i + 1]?.revealed);
    data.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      b.className = `level-tile level-${stage}${r?.medal ? ` done medal-bg-${r.medal}` : ''}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Level ${n}${r?.medal ? `, ${MEDALS[r.medal].label}` : ''}${r ? `, ${r.score} Punkte` : ''}${r?.revealed ? ', aufgedeckt' : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r?.medal ? medalStar(r.medal) : '<span class="medal-star empty">★</span>'}${r ? `<span class="wb-tile-score">${r.score}${r.revealed ? ' 👁' : ''}</span>` : ''}`;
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
    const r = result(stage, n);
    game = { v: 1, stage, level: n, letters: lv.l, picked: [], found: [], left: BLITZ_STAGES[stage].seconds * 1000, done: false, paused: false, started: false };
    if (r?.revealed) Object.assign(game, { done: true, revealed: true, found: r.words || [] });
    persist();
    ctx.show('wbgame');
    setMessage('');
    render();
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
    const g = game && !game.done && game.started ? { ...game } : null;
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
    tiles.classList.toggle('covered', !game.done && (game.paused || !game.started));
    $('wb-pause').hidden = !(game.paused && game.started && !game.done);
    const ready = !game.started && !game.done;
    $('wb-intro').hidden = !ready;
    if (ready) renderIntro();
    $('wb-result').hidden = !game.done || game.revealed;
    $('wb-solutions').hidden = !game.revealed;
    if (game.revealed) renderSolutions();
    $('wb-score').hidden = ready || game.done;
    $('wb-time').hidden = !!game.revealed;
    document.querySelector('.wb-timebar').hidden = !!game.revealed;
    $('view-wbgame').classList.toggle('wb-ready', ready);
    $('view-wbgame').classList.toggle('wb-revealed', !!game.revealed);

    const cur = game.picked.map((i) => L[i]).join('');
    $('wb-current').textContent = cur ? big(cur) : '';
    $('wb-current').classList.toggle('empty', !cur);

    $('wb-found').hidden = ready || game.revealed;
    $('wb-found').innerHTML = game.found.length
      ? [...game.found].reverse().map((w) => `<span class="wb-word${[...w].length === L.length ? ' full' : ''}">${big(w)} <small>+${scoreWord(w, lv.l)}</small></span>`).join('')
      : '<span class="muted small">Noch keine Wörter</span>';

    $('wb-controls').hidden = game.done || ready;
    $('wb-after').hidden = !game.done;
    $('wb-retry').hidden = !!game.revealed;
    $('wb-next').hidden = game.level >= count(game.stage);
    $('wb-ok').disabled = game.picked.length < BLITZ_MIN || game.paused;
    $('wb-back').disabled = !game.picked.length || game.paused;
    $('wb-shuffle').disabled = game.paused || game.done;
  }

  const isFull = (w, lv) => [...w].length === [...lv.l].length;
  const wordChips = (words, lv) => words.map((w) => `<span class="wb-word${isFull(w, lv) ? ' full' : ''}">${big(w)}</span>`).join('');
  const revealBtn = '<button class="link-btn" data-act="reveal">👁 Alle Lösungen zeigen</button>';

  function renderIntro() {
    const d = BLITZ_STAGES[game.stage];
    const lv = level();
    const r = result(game.stage, game.level);
    $('wb-intro').innerHTML = r
      ? `<p class="wb-best">🏆 Bestleistung: <strong>${r.score} Punkte</strong>${r.medal ? ` · ${medalStar(r.medal)} ${MEDALS[r.medal].label}` : ''} · ${(r.words || []).length} ${(r.words || []).length === 1 ? 'Wort' : 'Wörter'}</p>
         ${r.words?.length ? `<div class="wb-found">${wordChips(r.words, lv)}</div>` : ''}
         <p class="muted small">Medaillen: ${['bronze', 'silber', 'gold'].map((m) => `${medalStar(m)} ${lv.t[m]}`).join(' · ')}</p>
         <button class="btn primary" data-act="start">▶ Starten</button>
         <p class="center">${revealBtn}</p>`
      : `<p class="wb-best">${d.letters} Buchstaben · ${d.seconds} Sekunden</p>
         <p class="muted small">Medaillen: ${['bronze', 'silber', 'gold'].map((m) => `${medalStar(m)} ${lv.t[m]}`).join(' · ')} Punkte</p>
         <button class="btn primary" data-act="start">▶ Starten</button>`;
  }

  function renderResult(sc, medal, coins, prev) {
    const lv = level();
    const found = new Set(game.found);
    const common = lv.c.map((i) => lv.w[i]).filter((w) => !found.has(w)).length;
    const rare = lv.w.filter((w) => !found.has(w)).length - common;
    const record = !prev || sc > prev.score;
    const why = game.left > 0 ? '🏁 Runde beendet' : '⏱ Zeit um!';
    $('wb-result').innerHTML = `
      <p class="wb-why">${why}</p>
      ${medal ? `<div class="medal-big medal-${medal}">★<span>${MEDALS[medal].label}</span></div>` : `<p class="wb-nomedal">Keine Medaille – Bronze ab ${lv.t.bronze} Punkten</p>`}
      <p class="wb-res-score"><strong>${sc}</strong> ${sc === 1 ? 'Punkt' : 'Punkte'} · ${game.found.length} ${game.found.length === 1 ? 'Wort' : 'Wörter'}${coins ? ` · <span class="chip gold">+${coins} 🪙</span>` : ''}</p>
      <p class="small">${record ? (prev ? '🎉 Neuer Rekord!' : '') : `🏆 Bestleistung: ${prev.score} Punkte`}</p>
      <p class="muted small">${game.found.some((w) => isFull(w, lv)) ? '⚡ Volltreffer gefunden!' : 'Volltreffer noch nicht gefunden.'}
        Es gibt noch ${common} häufige und ${rare} seltene Wörter.</p>
      <p class="center">${revealBtn}</p>`;
  }

  function renderSolutions() {
    const lv = level();
    const mine = new Set(game.found);
    const common = lv.c.map((i) => lv.w[i]);
    const rare = lv.w.filter((w) => !common.includes(w));
    const chip = (w) => `<span class="wb-word${mine.has(w) ? ' mine' : ''}${isFull(w, lv) ? ' full' : ''}">${big(w)}</span>`;
    const r = result(game.stage, game.level);
    $('wb-solutions').innerHTML = `
      <h3>👁 Alle Lösungen</h3>
      <p class="muted small">${r?.medal ? `${medalStar(r.medal)} ${MEDALS[r.medal].label} · ` : ''}Bestleistung ${r?.score ?? 0} Punkte · farbig = von dir gefunden</p>
      <div class="wb-found">${common.map(chip).join('')}</div>
      ${rare.length ? `<p class="muted small">Seltene Wörter</p><div class="wb-found wb-rare">${rare.map(chip).join('')}</div>` : ''}`;
  }

  function reveal() {
    openDialog(`
      <h2>Alle Lösungen zeigen?</h2>
      <p>Du siehst alle möglichen Wörter – danach kannst du <strong>dieses Level nicht mehr spielen</strong>.</p>
      <p class="muted small">Deine Medaille und Bestleistung bleiben erhalten.</p>
      <div class="row"><button class="btn" value="no">Abbrechen</button><button class="btn primary" value="yes">Lösungen zeigen</button></div>`,
    (v) => {
      if (v !== 'yes') return;
      const st = (prog().levels[game.stage] ||= {});
      const r = (st[game.level] ||= { medal: null, score: 0, words: [] });
      r.revealed = true;
      stopTimer();
      Object.assign(game, { done: true, revealed: true, started: true, paused: false, picked: [], found: r.words || [] });
      persist();
      setMessage('');
      render();
    });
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
    const coins = medal ? blitzCoins(medal, prev?.medal) : 0;
    if (!prev || sc > prev.score) {
      (prog().levels[game.stage] ||= {})[game.level] = { medal, score: sc, words: [...game.found] };
    }
    ctx.progress().coins += coins;
    store.recordHistory(ctx.progress(), { id: `wb-${game.stage}-${game.level}`, game: 'wortblitz', stage: game.stage, level: game.level, score: sc, medal });
    persist();
    if (coins) updateCoins(coins);
    setMessage('');
    renderResult(sc, medal, coins, prev);
    render();
    // Kurz sperren, damit ein Tipp kurz vor Zeitablauf nicht gleich weiterschaltet
    const btns = $('wb-after').querySelectorAll('button');
    btns.forEach((b) => { b.disabled = true; });
    setTimeout(() => btns.forEach((b) => { b.disabled = false; }), 1500);
    $('wb-result').scrollIntoView({ block: 'nearest' });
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
    if (game.paused || !game.started) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } return; }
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
    $('view-wbgame').addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]')?.dataset.act;
      if (a === 'start') start();
      if (a === 'reveal') reveal();
    });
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
