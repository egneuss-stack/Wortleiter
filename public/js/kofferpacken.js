// Kofferpacken: Oberfläche. Logik in logic/koffer.js.
import { MEDALS } from './logic/ladder.js';
import { KOFFER_ITEMS, KOFFER_STAGES, kofferMedal, kofferCoins, appPick, kofferSentence } from './logic/koffer.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const SHOW_MS = 2000; // so lange ist das neue Teil der App zu sehen
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function createKofferpacken(ctx) {
  const { $, store, updateCoins } = ctx;
  // phase: ready | app | repeat | add | over
  let game = null; // { stage, order: [itemIdx im Raster], seq: [itemIdx], pos, phase, score, run, wrong? }

  const prog = () => (ctx.progress().kp ||= { best: {} });
  const best = (stage) => prog().best[stage] || 0;
  const soundOn = () => prog().sound !== false;

  async function load() {}
  const hubInfo = () => '';

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('kp-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(KOFFER_STAGES)) {
      const b = best(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${d.items} Gegenstände · ${['bronze', 'silber', 'gold'].map((x) => `${medalStar(x)} ${d.medals[x]}`).join(' ')}</p>
        </div>
        <div class="points"><strong>${b}</strong><span>Rekord ${medalStar(kofferMedal(b, key))}</span></div>`;
      box.append(card);
    }
    $('kp-sound-toggle').textContent = soundOn() ? '🔊 Vorlesen an' : '🔇 Vorlesen aus';
  }

  // ---------- Vorlesen ----------
  function say(text) {
    if (!soundOn() || !('speechSynthesis' in window)) return;
    try {
      const voices = speechSynthesis.getVoices();
      const de = voices.find((v) => v.lang?.toLowerCase().startsWith('de'));
      if (voices.length && !de) return; // keine deutsche Stimme: lieber still
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      if (de) u.voice = de;
      speechSynthesis.speak(u);
    } catch { /* ohne Ton weiter */ }
  }

  // ---------- Spiel ----------
  function play(stage) {
    if (!KOFFER_STAGES[stage]) return;
    const n = KOFFER_STAGES[stage].items;
    game = { stage, order: shuffle([...Array(n).keys()]), seq: [], pos: 0, phase: 'ready', score: 0, run: 0 };
    ctx.show('kpgame');
    buildGrid();
    setMessage(`Rekord: ${best(stage)}`);
    render();
  }

  function buildGrid() {
    const grid = $('kp-grid');
    grid.replaceChildren();
    grid.style.setProperty('--cols', KOFFER_STAGES[game.stage].cols);
    for (const i of game.order) {
      const it = KOFFER_ITEMS[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'kp-item';
      b.dataset.i = i;
      b.innerHTML = `<span class="kp-emoji">${it.e}</span><span class="kp-name">${it.n}</span>`;
      grid.append(b);
    }
  }

  const itemEl = (i) => $('kp-grid').querySelector(`[data-i="${i}"]`);

  function render() {
    const d = KOFFER_STAGES[game.stage];
    $('kp-label').textContent = `${d.label} · ${d.items} Teile`;
    $('kp-label').className = `tag tag-${game.stage}`;
    $('kp-sound').textContent = soundOn() ? '🔊' : '🔇';

    // Sprechblase
    const bub = $('kp-bubble');
    const n = game.seq.length;
    if (game.phase === 'ready') bub.innerHTML = '<p>🧳 Wir packen abwechselnd einen Koffer. Ich fange an!</p><p class="muted small">Merk dir alles – du musst den ganzen Koffer in der richtigen Reihenfolge wiederholen.</p>';
    else if (game.phase === 'app') {
      const it = KOFFER_ITEMS[game.seq[n - 1]];
      bub.innerHTML = `<p>Ich packe meinen Koffer und nehme mit: ${n > 1 ? '… und ' : ''}</p><p class="kp-new"><span>${it.e}</span> ${it.n}</p>`;
    } else if (game.phase === 'repeat') bub.innerHTML = `<p>Jetzt du! Wiederhole den Koffer.</p><p class="kp-count">${game.pos} / ${n}</p>`;
    else if (game.phase === 'add') bub.innerHTML = '<p>✓ Alles richtig!</p><p><strong>Was packst du dazu?</strong></p>';
    else if (game.phase === 'app-wait') bub.innerHTML = '<p>Gut! Jetzt bin ich dran …</p>';
    else if (game.phase === 'over') {
      const it = KOFFER_ITEMS[game.seq[game.pos]];
      bub.innerHTML = `<p>Daneben! An Stelle ${game.pos + 1} war:</p><p class="kp-new"><span>${it.e}</span> ${it.n}</p>`;
    }
    $('kp-start-wrap').hidden = game.phase !== 'ready';

    // Koffer: wiederholte Teile sichtbar, Rest verdeckt; am Ende alles
    const box = $('kp-case');
    box.innerHTML = game.seq.map((i, k) => {
      const shown = game.phase === 'over' || game.phase === 'add' || k < game.pos;
      const cls = game.phase === 'over' && k === game.pos ? ' miss' : '';
      return `<span class="kp-slot${shown ? '' : ' hidden-slot'}${cls}" title="${shown ? KOFFER_ITEMS[i].n : ''}">${shown ? KOFFER_ITEMS[i].e : '?'}</span>`;
    }).join('') || '<span class="muted small">Der Koffer ist noch leer.</span>';

    // Raster: beim Hinzufügen sind eingepackte Teile gesperrt
    const grid = $('kp-grid');
    grid.classList.toggle('locked', game.phase !== 'repeat' && game.phase !== 'add');
    for (const b of grid.children) {
      const i = Number(b.dataset.i);
      b.classList.toggle('packed', game.phase === 'add' && game.seq.includes(i));
      b.disabled = game.phase === 'add' && game.seq.includes(i);
    }
    $('kp-score').textContent = `Im Koffer: ${game.score} · Rekord: ${best(game.stage)}`;
    $('kp-after').hidden = game.phase !== 'over';
  }

  function setMessage(text, kind = '') {
    const m = $('kp-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  function flash(i, cls, ms) {
    const el = itemEl(i);
    if (!el) return;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  /** Die App packt ein neues Teil ein und zeigt es kurz. */
  function appTurn() {
    const pick = appPick(game.seq, KOFFER_STAGES[game.stage].items);
    if (pick === null) return allPacked();
    game.seq.push(pick);
    game.phase = 'app';
    game.pos = 0;
    const run = ++game.run;
    setMessage('');
    render();
    say(kofferSentence(KOFFER_ITEMS[pick], game.seq.length === 1));
    flash(pick, 'lit', SHOW_MS);
    setTimeout(() => {
      if (!game || game.run !== run) return;
      game.phase = 'repeat';
      render();
    }, SHOW_MS);
  }

  function start() {
    if (!game || game.phase !== 'ready') return;
    appTurn();
  }

  function press(i) {
    if (!game) return;
    if (game.phase === 'repeat') {
      if (game.seq[game.pos] !== i) return fail(i);
      flash(i, 'ok', 250);
      game.pos += 1;
      if (game.pos === game.seq.length) {
        game.phase = 'add';
        if (game.seq.length >= KOFFER_STAGES[game.stage].items) return allPacked();
      }
      return render();
    }
    if (game.phase === 'add') {
      if (game.seq.includes(i)) return;
      game.seq.push(i);
      game.score = game.seq.length;
      flash(i, 'ok', 300);
      setMessage(`+ ${KOFFER_ITEMS[i].n} – jetzt bin ich dran …`);
      game.phase = 'app-wait';
      game.pos = game.seq.length;
      render();
      const run = ++game.run;
      setTimeout(() => { if (game && game.run === run) appTurn(); }, 900);
    }
  }

  function end(text, kind) {
    game.run += 1;
    const score = game.score;
    const old = best(game.stage);
    const coins = kofferCoins(score, old);
    const medal = kofferMedal(score, game.stage);
    if (score > old) prog().best[game.stage] = score;
    ctx.progress().coins += coins;
    if (medal) store.recordHistory(ctx.progress(), { id: `kp-${game.stage}`, game: 'kofferpacken', stage: game.stage, medal, score });
    store.saveProgress(ctx.progress());
    updateCoins(coins);
    const rec = score > old ? ' · 🏆 Neuer Rekord!' : '';
    setMessage(`${text} ${score} ${score === 1 ? 'Teil' : 'Teile'} im Koffer${medal ? ` – ${MEDALS[medal].label}` : ''}${rec}${coins ? ` · +${coins} 🪙` : ''}`, medal || rec ? 'success' : kind);
  }

  function fail(i) {
    game.phase = 'over';
    flash(i, 'wrong', 700);
    flash(game.seq[game.pos], 'lit', 1500);
    end('Schade!', 'error');
    render();
  }

  function allPacked() {
    game.score = game.seq.length;
    game.pos = game.seq.length - 1;
    end('🎉 Der Koffer ist voll – alles gepackt!', 'success');
    game.phase = 'full';
    render();
    $('kp-bubble').innerHTML = '<p>🎉 Der Koffer ist voll! Unglaubliches Gedächtnis.</p>';
    $('kp-after').hidden = false;
  }

  function toggleSound() {
    prog().sound = !soundOn();
    store.saveProgress(ctx.progress());
    if (!soundOn() && 'speechSynthesis' in window) speechSynthesis.cancel();
    if ($('view-kp').hidden) render(); else renderOverview();
  }

  function pause() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  function keydown(e) {
    if (game?.phase === 'ready' && e.key === 'Enter') start();
  }

  function wire() {
    $('kp-grid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b && !b.disabled) press(Number(b.dataset.i));
    });
    $('kp-start').addEventListener('click', start);
    $('kp-retry').addEventListener('click', () => { play(game.stage); start(); });
    $('kp-list').addEventListener('click', () => ctx.show('kp'));
    $('kp-sound').addEventListener('click', toggleSound);
    $('kp-sound-toggle').addEventListener('click', toggleSound);
    $('kp-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) play(b.dataset.stage);
    });
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels() {}, play, resume: () => false, keydown, pause,
    get game() { return game; },
  };
}
