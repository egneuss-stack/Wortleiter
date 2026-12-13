// Brückenwort: Oberfläche. Logik in logic/bruecke.js, gemeinsame Helfer über ctx aus app.js.
import { upper, MEDALS } from './logic/ladder.js';
import {
  BRUECKE_STAGES, BRUECKE_HINT_LETTER, BRUECKE_HINT_SOLVE,
  checkAnswer, compounds, brueckeMedal, brueckeCoins, brueckePoints, nextReveal,
} from './logic/bruecke.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const medalStar = (m) => (m ? `<span class="medal-star medal-${m}" title="${MEDALS[m].label}">★</span>` : '');
const big = (w) => [...w].map(upper).join('');

export function createBrueckenwort(ctx) {
  const { $, openDialog, store, updateCoins } = ctx;
  let data = null; // { stages: { leicht: [{ a, af, s, sf, b, alt? }] } }
  let game = null;

  const prog = () => (ctx.progress().bw ||= { levels: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const maxPoints = (stage) => count(stage) * 3;
  const points = (stage) => brueckePoints(prog().levels[stage]);

  async function load() {
    const r = await fetch('brueckenwort.json');
    if (!r.ok) throw new Error(`brueckenwort.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(BRUECKE_STAGES);
    return `${keys.reduce((a, k) => a + points(k), 0)}/${keys.reduce((a, k) => a + maxPoints(k), 0)} ⭐ · Finde das Wort dazwischen`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('bw-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(BRUECKE_STAGES)) {
      const results = prog().levels[key] || {};
      const solved = Object.keys(results).length;
      const pts = points(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">Lösung ${d.lengths[0]}–${d.lengths[1]} Buchstaben · ${solved}/${count(key)} gelöst</p>
          <div class="progress"><div style="width:${(pts / maxPoints(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Level-Liste ----------
  function renderLevels(stage) {
    const d = BRUECKE_STAGES[stage];
    const results = prog().levels[stage] || {};
    const counts = { gold: 0, silber: 0, bronze: 0 };
    for (const r of Object.values(results)) if (r.medal) counts[r.medal]++;
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const done = Object.keys(results).length === count(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Brückenwort · ${d.label}</h2>
      <p class="medal-counts">${['gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p></div>
      <div class="points"><strong>${points(stage)}</strong><span>/${maxPoints(stage)} ⭐</span></div>
      ${done ? '<p class="all-done">🎉 Alle Rätsel dieser Stufe gelöst!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]);
    data.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      b.className = `level-tile level-${stage}${r ? ` done medal-bg-${r.medal}` : ''}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Rätsel ${n}${r ? `, ${MEDALS[r.medal].label}` : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? medalStar(r.medal) : '<span class="medal-star empty">★</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const puzzle = () => data.stages[game.stage][game.level - 1];
  const answer = () => [...puzzle().s];
  const len = () => answer().length;

  function play(stage, n) {
    if (!data.stages[stage]?.[n - 1]) return ctx.show('levels', { stage });
    const r = result(stage, n);
    const sol = [...data.stages[stage][n - 1].s];
    game = r
      ? { v: 1, stage, level: n, input: sol, revealed: [], hints: r.hints || 0, solved: !!r.solved, wrong: [], done: true, word: r.word || data.stages[stage][n - 1].s, view: true }
      : { v: 1, stage, level: n, input: sol.map(() => null), revealed: [], hints: 0, solved: false, wrong: [], done: false };
    game.cursor = r ? null : 0;
    persist();
    ctx.show('bwgame');
    setMessage(r ? `Schon gelöst: ${MEDALS[r.medal].label}.` : '');
    render();
  }

  function resume(saved) {
    if (!data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    ctx.show('bwgame');
    setMessage('Weiter geht’s!');
    render();
    return true;
  }

  function persist() {
    ctx.progress().bwGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  function firstFree(from = 0) {
    for (let i = from; i < len(); i++) if (!game.revealed.includes(i) && !game.input[i]) return i;
    for (let i = 0; i < len(); i++) if (!game.revealed.includes(i) && !game.input[i]) return i;
    return null;
  }

  function render() {
    const d = BRUECKE_STAGES[game.stage];
    const p = puzzle();
    $('bw-label').textContent = `${d.label} · Rätsel ${game.level}`;
    $('bw-label').className = `tag tag-${game.stage}`;
    $('bw-counter').textContent = game.done ? '' : game.hints ? `${game.hints} Tipp${game.hints > 1 ? 's' : ''}` : 'Gold möglich';
    $('bw-left').textContent = big(p.a);
    $('bw-right').textContent = big(p.b);

    const box = $('bw-answer');
    box.replaceChildren();
    for (let i = 0; i < len(); i++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tile bw-cell';
      const ch = game.input[i];
      el.textContent = ch ? upper(ch) : '';
      if (game.done) el.classList.add('wk-green');
      else if (game.revealed.includes(i)) el.classList.add('wk-green', 'wk-locked');
      else if (i === game.cursor) el.classList.add('selected');
      if (!game.done && !game.revealed.includes(i)) el.addEventListener('click', () => { game.cursor = i; render(); });
      box.append(el);
    }

    const sol = $('bw-solution');
    sol.hidden = !game.done;
    if (game.done) {
      const main = compounds(p);
      const said = game.word && game.word !== p.s ? compounds(p, game.word) : null;
      sol.innerHTML = `<p class="bw-comp">${main.map((c) => `<span>${c}</span>`).join('')}</p>${said ? `<p class="muted small">Deine Lösung: ${said.join(' · ')}</p>` : ''}`;
    }

    $('bw-keyboard').classList.toggle('disabled', game.done);
    $('bw-keyboard').hidden = game.done;
    $('bw-actions').hidden = game.done;
    $('bw-after').hidden = !game.done;
    $('bw-next').hidden = game.level >= count(game.stage);
    $('bw-hint').innerHTML = `💡 Buchstabe <small>${BRUECKE_HINT_LETTER}🪙</small>`;
    $('bw-hint').disabled = game.done || nextReveal(len(), game.revealed) === null || game.revealed.length >= len() - 1;
    $('bw-solve').innerHTML = `🔍 Lösung <small>${BRUECKE_HINT_SOLVE}🪙</small>`;
    $('bw-solve').disabled = game.done;
  }

  function setMessage(text, kind = '') {
    const m = $('bw-message');
    m.textContent = text;
    m.className = `message ${kind}`;
    if (kind === 'error') {
      const row = $('bw-answer');
      row.classList.remove('shake');
      void row.offsetWidth;
      row.classList.add('shake');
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
    let i = game.cursor != null && game.input[game.cursor] && !game.revealed.includes(game.cursor) ? game.cursor : null;
    if (i == null) {
      const start = game.cursor == null ? len() - 1 : game.cursor - 1;
      for (let j = start; j >= 0; j--) if (!game.revealed.includes(j) && game.input[j]) { i = j; break; }
    }
    if (i == null) return;
    game.input[i] = null;
    game.cursor = i;
    setMessage('');
    persist();
    render();
  }

  function submit() {
    if (!game || game.done) return;
    if (game.input.some((x) => !x)) return setMessage('Noch nicht vollständig.', 'error');
    const guess = game.input.join('');
    const hit = checkAnswer(guess, puzzle());
    if (!hit) {
      if (!game.wrong.includes(guess)) game.wrong.push(guess);
      // Falsche Buchstaben wieder freigeben, aufgedeckte bleiben
      game.input = game.input.map((x, i) => (game.revealed.includes(i) ? x : null));
      game.cursor = firstFree();
      persist();
      render();
      return setMessage(`${big(guess)} passt nicht.`, 'error');
    }
    finish(guess, hit);
  }

  function finish(word, hit) {
    const p = puzzle();
    game.done = true;
    game.word = word;
    game.input = answer();
    const medal = brueckeMedal(game.hints, game.solved);
    const coins = brueckeCoins(medal, game.solved);
    (prog().levels[game.stage] ||= {})[game.level] = { medal, hints: game.hints, ...(game.solved ? { solved: true } : {}), ...(word !== p.s ? { word } : {}) };
    ctx.progress().coins += coins;
    store.recordHistory(ctx.progress(), { id: `bw-${game.stage}-${game.level}`, game: 'brueckenwort', stage: game.stage, level: game.level, medal, hints: game.hints });
    persist();
    updateCoins(coins);
    const head = game.solved ? `🔍 ${big(p.s)}` : hit === 'alt' ? `✓ Auch richtig! Gedacht war ${big(p.s)}` : `🎉 Richtig – ${MEDALS[medal].label}`;
    setMessage(`${head}${coins ? ` · +${coins} 🪙` : ''}`, game.solved ? '' : 'success');
    render();
  }

  function buy(cost, title, text, onYes) {
    const coins = ctx.progress().coins;
    const poor = coins < cost;
    openDialog(`
      <h2>${title}</h2>
      <p>${text}</p>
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

  function hint() {
    if (!game || game.done) return;
    const i = nextReveal(len(), game.revealed);
    if (i === null) return;
    buy(BRUECKE_HINT_LETTER, 'Buchstaben aufdecken?',
      `Ein Buchstabe der Lösung wird grün eingesetzt. Ohne Tipp gibt es ${medalStar('gold')} Gold, mit einem ${medalStar('silber')} Silber, sonst ${medalStar('bronze')} Bronze.`, () => {
        game.hints += 1;
        game.revealed.push(i);
        game.input[i] = answer()[i];
        if (game.cursor === i) game.cursor = firstFree();
        setMessage(`Buchstabe ${i + 1} ist ${upper(answer()[i])}.`);
        persist();
        render();
      });
  }

  function solve() {
    if (!game || game.done) return;
    buy(BRUECKE_HINT_SOLVE, 'Lösung zeigen?', `Das Rätsel wird aufgelöst. Es zählt dann als ${medalStar('bronze')} Bronze, ohne Münzen.`, () => {
      game.solved = true;
      finish(puzzle().s, 'main');
    });
  }

  function report() {
    const p = puzzle();
    const wrong = game.wrong || [];
    openDialog(`
      <h2>Rätsel melden</h2>
      <p class="muted small">${big(p.a)} – ? – ${big(p.b)}</p>
      <div class="report-reasons">
        <label><input type="radio" name="bwreason" value="Antwort sollte zählen" checked> Meine Antwort sollte zählen</label>
        <label><input type="radio" name="bwreason" value="Rätsel unklar"> Rätsel ist unklar oder falsch</label>
      </div>
      <label>Welche Antwort / Notiz <input id="bw-report-note" maxlength="160" value="${wrong.length ? big(wrong[wrong.length - 1]) : ''}"></label>
      <div class="row"><button class="btn" value="no">Abbrechen</button><button class="btn primary" value="yes">Melden</button></div>`,
    (v) => {
      if (v !== 'yes') return;
      const reason = document.querySelector('input[name="bwreason"]:checked')?.value || '';
      const ok = store.addReport({ type: 'bruecke', reason, context: `brückenwort ${game.stage} ${game.level}: ${p.a} | ${p.s} | ${p.b}`, note: $('bw-report-note')?.value.trim() || '' });
      setMessage(ok ? 'Danke – gemeldet. Export über Wortleiter → Gemeldete Wörter.' : 'Speichern fehlgeschlagen.');
    });
  }

  function keydown(e) {
    if (!game) return;
    if (e.key === 'Enter') { e.preventDefault(); return submit(); }
    if (e.key === 'Backspace') return erase();
    if (/^[a-zäöüß]$/i.test(e.key)) type(e.key.toLowerCase());
  }

  function wire() {
    const kb = $('bw-keyboard');
    ctx.buildKeyboard(kb, type);
    const row = document.createElement('div');
    row.className = 'kb-row wk-actions-row';
    row.innerHTML = '<button type="button" class="key wide" id="bw-erase" aria-label="Löschen">⌫ Löschen</button><button type="button" class="key wide primary" id="bw-enter" aria-label="Prüfen">✓ Prüfen</button>';
    kb.append(row);
    $('bw-erase').addEventListener('click', erase);
    $('bw-enter').addEventListener('click', submit);
    $('bw-hint').addEventListener('click', hint);
    $('bw-solve').addEventListener('click', solve);
    $('bw-report').addEventListener('click', report);
    $('bw-list').addEventListener('click', () => ctx.show('levels', { stage: game.stage }));
    $('bw-next').addEventListener('click', () => play(game.stage, game.level + 1));
    $('bw-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown,
    get game() { return game; },
  };
}
