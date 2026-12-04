// Schätz-ma: Oberfläche. Logik in logic/schaetz.js, gemeinsame Helfer über ctx aus app.js.
import { MEDALS } from './logic/ladder.js';
import {
  SCHAETZ_STAGES, SCHAETZ_COINS, SCHAETZ_HINT_COST, SCHAETZ_MAX_DIGITS,
  schaetzMedal, schaetzPoints, deviation, formatNumber, formatDeviation, stageRules,
} from './logic/schaetz.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createSchaetzma(ctx) {
  const { $, openDialog, store, updateCoins } = ctx;
  let data = null; // { stages: { leicht: [{q, a, u, hint, fact}] } }
  let game = null;

  const prog = () => (ctx.progress().sm ||= { levels: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const maxPoints = (stage) => count(stage) * 3;
  const points = (stage) => schaetzPoints(prog().levels[stage]);

  async function load() {
    const r = await fetch('schaetzma.json');
    if (!r.ok) throw new Error(`schaetzma.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(SCHAETZ_STAGES);
    return `${keys.reduce((a, k) => a + points(k), 0)}/${keys.reduce((a, k) => a + maxPoints(k), 0)} ⭐ · Verrückte Fakten schätzen`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('sm-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(SCHAETZ_STAGES)) {
      const results = prog().levels[key] || {};
      const done = Object.keys(results).length;
      const pts = points(key);
      const rules = stageRules(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">Gold ${rules.gold} · ${done}/${count(key)} geschätzt</p>
          <div class="progress"><div style="width:${(pts / maxPoints(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Fragen-Liste ----------
  function renderLevels(stage) {
    const d = SCHAETZ_STAGES[stage];
    const results = prog().levels[stage] || {};
    const counts = { gold: 0, silber: 0, bronze: 0 };
    for (const r of Object.values(results)) if (r.medal) counts[r.medal]++;
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const done = Object.keys(results).length === count(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Schätz-ma · ${d.label}</h2>
      <p class="medal-counts">${['gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p></div>
      <div class="points"><strong>${points(stage)}</strong><span>/${maxPoints(stage)} ⭐</span></div>
      ${done ? '<p class="all-done">🎉 Alle Fragen dieser Stufe geschätzt!</p>' : ''}`;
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
      b.setAttribute('aria-label', `Frage ${n}${r ? (r.medal ? `, ${MEDALS[r.medal].label}` : ', daneben') : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? (r.medal ? medalStar(r.medal) : '<span class="medal-star">✗</span>') : '<span class="medal-star empty">★</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const item = () => data.stages[game.stage][game.level - 1];

  function play(stage, level) {
    if (!data.stages[stage]?.[level - 1]) return ctx.show('levels', { stage });
    const r = result(stage, level);
    game = r
      ? { v: 1, stage, level, input: String(r.guess), hint: !!r.hint, done: true }
      : { v: 1, stage, level, input: '', hint: false, done: false };
    persist();
    ctx.show('smgame');
    setMessage('');
    render();
  }

  function resume(saved) {
    if (!data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    ctx.show('smgame');
    setMessage('Weiter geht’s!');
    render();
    return true;
  }

  function persist() {
    ctx.progress().smGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  function render() {
    const d = SCHAETZ_STAGES[game.stage];
    const it = item();
    $('sm-label').textContent = `${d.label} · Frage ${game.level}`;
    $('sm-label').className = `tag tag-${game.stage}`;
    $('sm-counter').textContent = `${game.level}/${count(game.stage)}`;
    $('sm-question').textContent = it.q;
    const hint = $('sm-hint');
    hint.hidden = !game.hint;
    hint.innerHTML = game.hint ? `<span class="sm-hint-label">💡 Tipp</span>${esc(it.hint)}` : '';
    $('sm-value').textContent = game.input ? formatNumber(game.input) : '?';
    $('sm-value').classList.toggle('empty', !game.input);
    $('sm-unit').textContent = it.u;

    const r = game.done ? result(game.stage, game.level) : null;
    $('sm-pad').hidden = game.done;
    $('sm-actions').hidden = game.done;
    const res = $('sm-result');
    res.hidden = !game.done;
    if (r) {
      const dev = deviation(r.guess, it.a);
      res.innerHTML = `
        <div class="sm-res-row"><span>Richtig</span><strong>${formatNumber(it.a)} ${esc(it.u)}</strong></div>
        <div class="sm-res-row"><span>Dein Tipp</span><strong>${formatNumber(r.guess)} ${esc(it.u)}</strong></div>
        <p class="sm-res-dev">${medalStar(r.medal)} ${formatDeviation(dev)}${r.medal ? ` · ${MEDALS[r.medal].label}` : ' · keine Medaille'}</p>
        <p class="sm-fact">🤓 ${esc(it.fact)}</p>
        <div class="row">
          <button class="btn" type="button" data-sm="list">Fragen-Liste</button>
          ${game.level < count(game.stage) ? `<button class="btn primary" type="button" data-sm="next">Frage ${game.level + 1} ›</button>` : ''}
        </div>`;
    }
    const hb = $('sm-hint-btn');
    hb.disabled = game.done || game.hint;
    hb.innerHTML = game.hint ? '💡 Tipp gekauft' : `💡 Tipp <small>${SCHAETZ_HINT_COST}🪙</small>`;
    $('sm-ok').disabled = !game.input;
  }

  function setMessage(text, kind = '') {
    const m = $('sm-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  function press(k) {
    if (!game || game.done) return;
    if (k === 'back') game.input = game.input.slice(0, -1);
    else if (k === 'ok') return submit();
    else {
      const next = (game.input + k).replace(/^0+/, '');
      if (next.length > SCHAETZ_MAX_DIGITS) return setMessage('Das ist dann doch etwas viel.', 'error');
      game.input = next;
    }
    setMessage('');
    persist();
    render();
  }

  function submit() {
    if (!game || game.done) return;
    const guess = Number(game.input);
    if (!guess) return setMessage('Gib erst eine Zahl ein.', 'error');
    const it = item();
    const medal = schaetzMedal(guess, it.a, game.stage);
    const coins = medal ? SCHAETZ_COINS[medal] : 0;
    (prog().levels[game.stage] ||= {})[game.level] = { guess, medal, hint: game.hint };
    ctx.progress().coins += coins;
    game.done = true;
    persist();
    updateCoins(coins);
    render();
    resultDialog(guess, medal, coins);
  }

  function resultDialog(guess, medal, coins) {
    const it = item();
    const dev = deviation(guess, it.a);
    const hasNext = game.level < count(game.stage);
    const title = medal === 'gold' ? (dev === 0 ? 'Volltreffer!' : 'Stark geschätzt!') : medal ? 'Nicht schlecht!' : 'Knapp daneben ist auch vorbei';
    openDialog(`
      <h2>${title}</h2>
      ${medal ? `<div class="medal-big medal-${medal}">★<span>${MEDALS[medal].label}</span></div>` : '<div class="medal-big sm-miss">✗<span>Keine Medaille</span></div>'}
      <div class="sm-compare">
        <div><span>Richtig</span><strong>${formatNumber(it.a)} ${esc(it.u)}</strong></div>
        <div><span>Dein Tipp</span><strong>${formatNumber(guess)} ${esc(it.u)}</strong></div>
      </div>
      <p class="center muted">${formatDeviation(dev)}</p>
      ${coins ? `<p class="bonus"><span class="chip gold">+${coins} 🪙</span></p>` : ''}
      <p class="sm-fact">🤓 ${esc(it.fact)}</p>
      <div class="row">
        <button class="btn" value="list">Fragen-Liste</button>
        ${hasNext ? `<button class="btn primary" value="next">Frage ${game.level + 1} ›</button>` : ''}
      </div>`,
    (v) => {
      if (v === 'list') ctx.show('levels', { stage: game.stage });
      if (v === 'next') play(game.stage, game.level + 1);
    });
  }

  function buyHint() {
    if (!game || game.done || game.hint) return;
    const coins = ctx.progress().coins;
    const poor = coins < SCHAETZ_HINT_COST;
    openDialog(`
      <h2>Tipp kaufen?</h2>
      <p>Du bekommst einen (etwas schrägen) Vergleich, der beim Schätzen hilft.</p>
      <p class="muted small">Die Medaille hängt weiterhin nur von deinem Tipp ab.</p>
      <p class="muted">Kostet ${SCHAETZ_HINT_COST} 🪙 · Du hast ${coins} 🪙.</p>
      ${poor ? `<p class="hint-poor">Dir fehlen noch ${SCHAETZ_HINT_COST - coins} 🪙.</p>` : ''}
      <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">Für ${SCHAETZ_HINT_COST} 🪙 kaufen</button>`}</div>`,
    (v) => {
      if (v !== 'yes' || ctx.progress().coins < SCHAETZ_HINT_COST) return;
      ctx.progress().coins -= SCHAETZ_HINT_COST;
      updateCoins();
      game.hint = true;
      persist();
      render();
    });
  }

  function report() {
    if (!game) return;
    const it = item();
    openDialog(`
      <h2>Frage melden</h2>
      <p class="muted small">${esc(it.q)} – Lösung: ${formatNumber(it.a)} ${esc(it.u)}</p>
      <fieldset>
        <label><input type="radio" name="smreason" value="Lösung falsch" checked> Lösung stimmt nicht</label>
        <label><input type="radio" name="smreason" value="Frage unklar"> Frage ist unklar</label>
        <label><input type="radio" name="smreason" value="Tipp/Fakt falsch"> Tipp oder Fakt stimmt nicht</label>
      </fieldset>
      <label>Notiz (optional) <input id="sm-report-note" maxlength="160"></label>
      <div class="row"><button class="btn" value="no">Abbrechen</button><button class="btn primary" value="yes">Melden</button></div>`,
    (v) => {
      if (v !== 'yes') return;
      const reason = document.querySelector('input[name=smreason]:checked')?.value || '';
      const ok = store.addReport({ type: 'schaetz', reason, context: `schätz-ma ${game.stage} ${game.level}: ${it.q} = ${it.a} ${it.u}`, note: $('sm-report-note')?.value.trim() || '' });
      setMessage(ok ? 'Gemeldet – danke!' : 'Speichern nicht möglich', ok ? 'success' : 'error');
    });
  }

  function keydown(e) {
    if (!game) return;
    if (/^[0-9]$/.test(e.key)) return press(e.key);
    if (e.key === 'Backspace') return press('back');
    if (e.key === 'Enter') { e.preventDefault(); press('ok'); }
  }

  function wire() {
    const pad = $('sm-pad');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'];
    pad.innerHTML = keys.map((k) => `<button type="button" class="key sm-key" data-k="${k}" aria-label="${k === 'back' ? 'Löschen' : k}">${k === 'back' ? '⌫' : k}</button>`).join('')
      + '<button type="button" class="key wide primary sm-ok" id="sm-ok" data-k="ok">✓ Schätzen</button>';
    pad.addEventListener('click', (e) => {
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (k) press(k);
    });
    $('sm-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
    $('sm-result').addEventListener('click', (e) => {
      const a = e.target.closest('[data-sm]')?.dataset.sm;
      if (a === 'list') ctx.show('levels', { stage: game.stage });
      if (a === 'next') play(game.stage, game.level + 1);
    });
    $('sm-hint-btn').addEventListener('click', buyHint);
    $('sm-report').addEventListener('click', report);
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown,
    get game() { return game; },
  };
}
