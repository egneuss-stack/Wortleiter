// Farbecho: Oberfläche. Logik in logic/echo.js.
import { MEDALS } from './logic/ladder.js';
import { ECHO_STAGES, ECHO_FIELDS, echoMedal, echoCoins, echoTiming, extend } from './logic/echo.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createFarbecho(ctx) {
  const { $, store, updateCoins } = ctx;
  let game = null; // { stage, seq, pos, phase: ready|show|input|paused|over, score, run }
  let audio = null;

  const prog = () => (ctx.progress().fe ||= { best: {} });
  const best = (stage) => prog().best[stage] || 0;
  const soundOn = () => prog().sound !== false;

  async function load() {}

  function hubInfo() {
    return Object.keys(ECHO_STAGES).map((k) => best(k)).join(' · ');
  }

  // ---------- Übersicht: Stufen starten direkt ----------
  function renderOverview() {
    const box = $('fe-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(ECHO_STAGES)) {
      const b = best(key);
      const m = echoMedal(b, key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${d.fields} Felder · ${['bronze', 'silber', 'gold'].map((x) => `${medalStar(x)} ${d.medals[x]}`).join(' ')}</p>
        </div>
        <div class="points"><strong>${b}</strong><span>Rekord ${medalStar(m)}</span></div>`;
      box.append(card);
    }
    $('fe-sound-toggle').textContent = soundOn() ? '🔊 Töne an' : '🔇 Töne aus';
  }

  // ---------- Töne ----------
  function beep(i, ms) {
    if (!soundOn()) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'triangle';
      o.frequency.value = ECHO_FIELDS[i].tone;
      const t = audio.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + ms / 1000 + 0.05);
    } catch { /* ohne Ton weiter */ }
  }
  function buzz() {
    if (!soundOn() || !audio) return;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 110;
    const t = audio.currentTime;
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.45);
  }

  // ---------- Spiel ----------
  function play(stage) {
    if (!ECHO_STAGES[stage]) return;
    game = { stage, seq: [], pos: 0, phase: 'ready', score: 0, run: 0 };
    ctx.show('fegame');
    buildBoard();
    setMessage(`Rekord: ${best(stage)}. Tippe auf Starten.`);
    render();
  }

  function buildBoard() {
    const d = ECHO_STAGES[game.stage];
    const board = $('fe-board');
    board.replaceChildren();
    board.style.setProperty('--cols', d.cols);
    for (let i = 0; i < d.fields; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fe-pad';
      b.dataset.i = i;
      b.style.setProperty('--c', ECHO_FIELDS[i].color);
      b.innerHTML = `<span>${ECHO_FIELDS[i].sym}</span>`;
      b.setAttribute('aria-label', `Feld ${i + 1}`);
      board.append(b);
    }
  }

  function render() {
    const d = ECHO_STAGES[game.stage];
    $('fe-label').textContent = `${d.label} · ${d.fields} Felder`;
    $('fe-label').className = `tag tag-${game.stage}`;
    $('fe-score').textContent = `Folge: ${game.seq.length || '–'} · Rekord: ${best(game.stage)}`;
    $('fe-board').classList.toggle('locked', game.phase !== 'input');
    $('fe-start-wrap').hidden = game.phase !== 'ready' && game.phase !== 'paused';
    $('fe-start').hidden = game.phase !== 'ready';
    $('fe-pause').hidden = game.phase !== 'paused';
    $('fe-after').hidden = game.phase !== 'over';
    $('fe-sound').textContent = soundOn() ? '🔊' : '🔇';
  }

  function setMessage(text, kind = '') {
    const m = $('fe-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  function flash(i, ms) {
    const pad = $('fe-board').children[i];
    if (!pad) return;
    pad.classList.add('lit');
    beep(i, ms);
    setTimeout(() => pad.classList.remove('lit'), ms);
  }

  async function showSequence() {
    const run = ++game.run;
    game.phase = 'show';
    game.pos = 0;
    render();
    setMessage('Gut aufpassen …');
    const { on, gap } = echoTiming(game.seq.length);
    await wait(500);
    for (const i of game.seq) {
      if (!game || game.run !== run) return;
      flash(i, on);
      await wait(on + gap);
    }
    if (!game || game.run !== run) return;
    game.phase = 'input';
    setMessage('Jetzt du!');
    render();
  }

  function start() {
    if (!game) return;
    game.seq = extend([], ECHO_STAGES[game.stage].fields);
    game.score = 0;
    showSequence();
  }

  function press(i) {
    if (!game || game.phase !== 'input') return;
    if (game.seq[game.pos] !== i) return fail(i);
    flash(i, 220);
    game.pos += 1;
    if (game.pos < game.seq.length) return;
    game.score = game.seq.length;
    game.phase = 'show';
    render();
    setMessage(`✓ ${game.score} richtig!`, 'success');
    setTimeout(() => {
      if (!game || game.phase !== 'show') return;
      game.seq = extend(game.seq, ECHO_STAGES[game.stage].fields);
      showSequence();
    }, 600);
  }

  function fail(i) {
    game.run += 1;
    game.phase = 'over';
    buzz();
    const pad = $('fe-board').children[i];
    pad?.classList.add('wrong');
    setTimeout(() => pad?.classList.remove('wrong'), 600);
    // richtiges Feld kurz zeigen
    const right = $('fe-board').children[game.seq[game.pos]];
    right?.classList.add('lit');
    setTimeout(() => right?.classList.remove('lit'), 900);
    const score = game.score;
    const old = best(game.stage);
    const coins = echoCoins(score, old);
    const medal = echoMedal(score, game.stage);
    if (score > old) prog().best[game.stage] = score;
    ctx.progress().coins += coins;
    if (medal) store.recordHistory(ctx.progress(), { id: `fe-${game.stage}`, game: 'farbecho', stage: game.stage, medal, score });
    store.saveProgress(ctx.progress());
    updateCoins(coins);
    const rec = score > old ? ' · 🏆 Neuer Rekord!' : '';
    setMessage(`Daneben! ${score} ${score === 1 ? 'Feld' : 'Felder'} geschafft${medal ? ` – ${MEDALS[medal].label}` : ''}${rec}${coins ? ` · +${coins} 🪙` : ''}`, medal || rec ? 'success' : 'error');
    render();
  }

  /** Beim Verlassen oder Wegwechseln: Wiedergabe stoppen, danach Folge neu zeigen. */
  function pause() {
    if (!game || (game.phase !== 'show' && game.phase !== 'input')) return;
    game.run += 1;
    game.phase = 'paused';
    for (const p of $('fe-board').children) p.classList.remove('lit');
    setMessage('Pausiert – die Folge wird danach nochmal gezeigt.');
    render();
  }

  function toggleSound() {
    prog().sound = !soundOn();
    store.saveProgress(ctx.progress());
    if ($('view-fe').hidden) render(); else renderOverview();
  }

  function keydown(e) {
    if (!game) return;
    const n = Number(e.key);
    if (n >= 1 && n <= ECHO_STAGES[game.stage].fields) press(n - 1);
    else if (e.key === 'Enter' && game.phase === 'ready') start();
  }

  function wire() {
    $('fe-board').addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) { e.preventDefault(); press(Number(b.dataset.i)); }
    });
    $('fe-start').addEventListener('click', start);
    $('fe-pause').addEventListener('click', () => showSequence());
    $('fe-retry').addEventListener('click', () => { play(game.stage); start(); });
    $('fe-list').addEventListener('click', () => ctx.show('fe'));
    $('fe-sound').addEventListener('click', toggleSound);
    $('fe-sound-toggle').addEventListener('click', toggleSound);
    $('fe-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) play(b.dataset.stage);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('pagehide', pause);
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels() {}, play, resume: () => false, keydown, pause,
    get game() { return game; },
  };
}
