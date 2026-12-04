// Wortquiz: Oberfläche. Logik in logic/quiz.js, gemeinsame Helfer kommen über ctx aus app.js.
import { changedIndex, upper } from './logic/ladder.js';
import {
  QUIZ_STAGES, QUIZ_HINT_POSITION, QUIZ_BONUS_CLEAN, checkGuess, stepPosition, wordHintCost, quizCoins,
} from './logic/quiz.js';

const STAGE_ICON = { einfach: '🌱', mittel: '🔥', schwer: '⚡' };

export function createWortquiz(ctx) {
  const { $, openDialog, store, updateCoins, meaningsDialog } = ctx;
  let quiz = null; // { stages: { einfach: [{ s, steps: [{ w, c }] }] } }
  let game = null;

  const prog = () => (ctx.progress().wq ||= { levels: {}, seen: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => quiz.stages[stage].length;
  const solvedCount = (stage) => Object.keys(prog().levels[stage] || {}).length;

  async function load() {
    const r = await fetch('quiz.json');
    if (!r.ok) throw new Error(`quiz.json: ${r.status}`);
    quiz = await r.json();
  }

  function hubInfo() {
    const total = Object.keys(QUIZ_STAGES).reduce((a, k) => a + solvedCount(k), 0);
    const max = Object.keys(QUIZ_STAGES).reduce((a, k) => a + count(k), 0);
    return `${total}/${max} ⭐ · Rätsel mit Hinweisen`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('wq-stages');
    box.replaceChildren();
    for (const [key, d] of Object.entries(QUIZ_STAGES)) {
      const solved = solvedCount(key);
      const n = count(key);
      const len = quiz.stages[key][0].s.length;
      const steps = quiz.stages[key][0].steps.length;
      const card = document.createElement('button');
      card.className = `card level level-${key === 'einfach' ? 'leicht' : key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${len} Buchstaben · ${steps} Hinweise${d.markPosition ? ' · Stelle wird gezeigt' : ''}</p>
          <div class="progress"><div style="width:${(solved / n) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${solved}</strong><span>/${n} ⭐</span></div>`;
      box.append(card);
    }
  }

  // ---------- Level-Liste ----------
  function renderLevels(stage) {
    const d = QUIZ_STAGES[stage];
    const cls = `level-${stage === 'einfach' ? 'leicht' : stage}`;
    const solved = solvedCount(stage);
    const head = $('stage-head');
    head.className = `card stage-head ${cls}`;
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> Wortquiz · ${d.label}</h2>
      <p class="muted small">Jedes gelöste Rätsel gibt einen goldenen Stern.</p></div>
      <div class="points"><strong>${solved}</strong><span>/${count(stage)} ⭐</span></div>
      ${solved === count(stage) ? '<p class="all-done">🎉 Alle Rätsel dieser Stufe gelöst!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = quiz.stages[stage].findIndex((_, i) => !result(stage, i + 1));
    quiz.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = result(stage, n);
      const b = document.createElement('button');
      b.className = `level-tile ${cls}${r ? ' done medal-bg-gold' : ''}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Rätsel ${n}${r ? ', gelöst' : ''}`);
      b.innerHTML = `<span class="num">${n}</span><span class="medal-star ${r ? 'medal-gold' : 'empty'}">★</span>`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  function play(stage, level) {
    const p = quiz.stages[stage]?.[level - 1];
    if (!p) return ctx.show('levels', { stage });
    const firstTime = !result(stage, level) && !prog().seen[stage]?.[level];
    game = { v: 1, stage, level, words: [p.s], selected: null, posHint: false, hints: 0, done: false, gaveUp: false, firstTime };
    begin();
  }

  function resume(saved) {
    if (!quiz.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    begin(true);
    return true;
  }

  const puzzle = () => quiz.stages[game.stage][game.level - 1];
  const stepIndex = () => game.words.length - 1;
  const current = () => game.words.at(-1);
  const step = () => puzzle().steps[stepIndex()];
  const showPos = () => QUIZ_STAGES[game.stage].markPosition || game.posHint;

  function begin(restored = false) {
    if (!restored || game.selected == null) game.selected = defaultSelection();
    persist();
    ctx.show('wqgame');
    setMessage(!restored && !game.firstTime ? 'Wiederholung – Münzen gibt es nur beim ersten Lösen.' : '');
    render();
  }

  function defaultSelection() {
    if (game.done) return null;
    return showPos() ? stepPosition(current(), step().w) : 0;
  }

  function persist() {
    ctx.progress().wqGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  function tiles(word, opts = {}) {
    const row = document.createElement('div');
    row.className = 'wq-word';
    [...word].forEach((ch, i) => {
      const el = document.createElement(opts.interactive ? 'button' : 'span');
      el.className = 'tile';
      el.textContent = ch === ' ' ? '' : upper(ch);
      if (i === opts.changed) el.classList.add('changed');
      if (opts.blank) el.classList.add('blank');
      if (opts.interactive) {
        el.type = 'button';
        el.setAttribute('aria-label', `Buchstabe ${i + 1}: ${upper(ch)}`);
        if (i === game.selected) el.classList.add('selected');
        if (i === opts.pos) el.classList.add('target-pos');
        el.addEventListener('click', () => { game.selected = i; render(); });
      }
      row.append(el);
    });
    return row;
  }

  function render() {
    const p = puzzle();
    const total = p.steps.length;
    const idx = stepIndex();
    $('wq-label').textContent = `${QUIZ_STAGES[game.stage].label} · Rätsel ${game.level}`;
    $('wq-label').className = `tag tag-${game.stage === 'einfach' ? 'leicht' : game.stage}`;
    $('wq-counter').textContent = game.done ? (game.gaveUp ? 'Aufgelöst' : 'Geschafft ⭐') : `Wort ${idx + 1} von ${total}`;

    const list = $('wq-chain');
    list.replaceChildren();
    game.words.forEach((w, i) => {
      const li = document.createElement('li');
      li.className = 'wq-rung';
      if (i > 0) {
        const c = document.createElement('p');
        c.className = 'wq-past-clue';
        c.textContent = p.steps[i - 1].c;
        li.append(c);
      }
      const last = i === game.words.length - 1 && !game.done;
      li.append(tiles(w, {
        changed: i ? changedIndex(game.words[i - 1], w) : -1,
        interactive: last,
        pos: last && showPos() ? stepPosition(w, step().w) : -1,
      }));
      if (last) li.classList.add('current');
      list.append(li);
    });
    if (!game.done) {
      for (let i = idx + 1; i < total; i++) {
        const li = document.createElement('li');
        li.className = 'wq-rung future';
        li.append(tiles(' '.repeat(p.s.length), { blank: true }));
        list.append(li);
      }
    }
    list.querySelector('.current')?.scrollIntoView({ block: 'nearest' });

    const clue = $('wq-clue');
    if (game.done) {
      clue.innerHTML = game.gaveUp ? '<span class="wq-clue-label">Aufgelöst</span>Versuch es später noch einmal!' : '<span class="wq-clue-label">Geschafft</span>Alle Hinweise gelöst ⭐';
    } else {
      clue.innerHTML = `<span class="wq-clue-label">Hinweis ${idx + 1}/${total}</span>`;
      clue.append(document.createTextNode(step().c));
    }

    const markOnStage = QUIZ_STAGES[game.stage].markPosition;
    const posBtn = $('wq-hint-pos');
    posBtn.hidden = markOnStage;
    posBtn.disabled = game.done || game.posHint;
    posBtn.innerHTML = `📍 Stelle <small>${QUIZ_HINT_POSITION}🪙</small>`;
    const wordBtn = $('wq-hint-word');
    wordBtn.disabled = game.done;
    wordBtn.innerHTML = `💡 Wort <small>${wordHintCost(game.posHint)}🪙</small>`;
    $('wq-giveup').disabled = game.done;
    $('wq-keyboard').classList.toggle('disabled', game.done);
  }

  function setMessage(text, kind = '') {
    const m = $('wq-message');
    m.textContent = text;
    m.className = `message ${kind}`;
    if (kind === 'error') {
      const row = $('wq-chain').querySelector('.current');
      row?.classList.remove('shake');
      void row?.offsetWidth;
      row?.classList.add('shake');
    }
  }

  function guess(word) {
    if (!game || game.done) return;
    const res = checkGuess(current(), word, step().w, ctx.allowed(word.length));
    if (!res.ok) {
      game.lastAttempt = word;
      return setMessage(res.message + (res.error === 'not-a-word' || res.error === 'wrong' ? ` („${upper(word)}“)` : ''), 'error');
    }
    advance(false);
  }

  function advance(revealed) {
    const answer = step().w;
    game.words.push(answer);
    game.posHint = false;
    game.lastAttempt = null;
    const levelDone = game.words.length - 1 === puzzle().steps.length;
    if (!revealed) {
      const earn = quizCoins({ firstTime: game.firstTime, levelDone: false, hintsUsed: game.hints });
      if (earn) { ctx.progress().coins += earn; updateCoins(earn); }
    }
    if (levelDone) return finish();
    game.selected = defaultSelection();
    setMessage(revealed ? `Aufgedeckt: ${upper(answer)}` : 'Richtig!', revealed ? '' : 'success');
    persist();
    render();
  }

  function finish() {
    game.done = true;
    const p = ctx.progress();
    const st = (prog().levels[game.stage] ||= {});
    const before = st[game.level];
    if (!before || game.hints < before.hints) st[game.level] = { hints: game.hints };
    const bonus = game.firstTime && game.hints === 0 ? QUIZ_BONUS_CLEAN : 0;
    if (bonus) p.coins += bonus;
    store.recordHistory(p, { id: `wq-${game.stage}-${game.level}`, game: 'wortquiz', stage: game.stage, level: game.level, hints: game.hints, solved: true });
    persist();
    updateCoins(bonus);
    setMessage('Geschafft!', 'success');
    render();
    resultDialog(bonus);
  }

  function chainHTML(words) {
    const p = puzzle();
    return `<ol class="wq-summary">${words.map((w, i) => {
      const c = i ? changedIndex(words[i - 1], w) : -1;
      const word = [...w].map((ch, j) => `<span class="${j === c ? 'changed' : ''}">${upper(ch)}</span>`).join('');
      return `<li><span class="wq-sum-word">${word}</span>${i ? `<span class="muted small">${escapeHTML(p.steps[i - 1].c)}</span>` : '<span class="muted small">Start</span>'}</li>`;
    }).join('')}</ol>`;
  }

  function resultDialog(bonus = 0) {
    const p = puzzle();
    const all = [p.s, ...p.steps.map((s) => s.w)];
    const hasNext = game.level < count(game.stage);
    openDialog(`
      ${game.gaveUp ? '<h2>Lösung</h2>' : `<h2>Geschafft!</h2><div class="medal-big medal-gold">★<span>Gelöst${game.hints ? ` mit ${game.hints} Tipp${game.hints > 1 ? 's' : ''}` : ' ohne Tipp'}</span></div>`}
      ${bonus ? `<p class="bonus"><span class="chip gold">+${bonus} 🪙 Ohne Tipp gelöst</span></p>` : ''}
      ${chainHTML(all)}
      <div class="row"><button class="btn" value="meanings">📖 Wörter</button></div>
      <div class="row">
        <button class="btn" value="list">Rätsel-Liste</button>
        ${hasNext ? `<button class="btn primary" value="next">Rätsel ${game.level + 1} ›</button>` : ''}
      </div>`,
    (v) => {
      if (v === 'list') ctx.show('levels', { stage: game.stage });
      if (v === 'next') play(game.stage, game.level + 1);
      if (v === 'meanings') meaningsDialog(all, () => resultDialog());
    });
  }

  function pay(cost) {
    const p = ctx.progress();
    if (p.coins < cost) {
      setMessage(`Zu wenig Münzen – dir fehlen ${cost - p.coins} 🪙`, 'error');
      return false;
    }
    p.coins -= cost;
    updateCoins();
    return true;
  }

  function hintPosition() {
    if (game.done || game.posHint) return;
    confirmHint('Stelle zeigen?', 'Markiert den Buchstaben, der sich ändern muss.', QUIZ_HINT_POSITION, () => {
      game.posHint = true;
      game.hints += 1;
      game.selected = stepPosition(current(), step().w);
      setMessage(`Tipp: Ändere Buchstabe ${game.selected + 1}.`);
      persist();
      render();
    });
  }

  function hintWord() {
    if (game.done) return;
    const cost = wordHintCost(game.posHint);
    confirmHint('Wort aufdecken?', 'Das gesuchte Wort wird eingesetzt. Für dieses Wort gibt es keine Münze.', cost, () => {
      game.hints += 1;
      advance(true);
    });
  }

  function confirmHint(title, text, cost, onBuy) {
    const coins = ctx.progress().coins;
    const poor = coins < cost;
    openDialog(`
      <h2>${title}</h2>
      <p>${text}</p>
      <p class="muted">Kostet ${cost} 🪙 · Du hast ${coins} 🪙.</p>
      ${poor ? `<p class="hint-poor">Dir fehlen noch ${cost - coins} 🪙.</p>` : ''}
      <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">Für ${cost} 🪙 kaufen</button>`}</div>`,
    (v) => { if (v === 'yes' && pay(cost)) onBuy(); });
  }

  function giveUp() {
    openDialog(`
      <h2>Aufgeben?</h2>
      <p>Die Lösung wird angezeigt. Das Rätsel bleibt ohne Stern – du kannst es später neu spielen, bekommst dann aber keine Münzen mehr.</p>
      <div class="row"><button class="btn" value="no">Weiterspielen</button><button class="btn primary" value="yes">Aufgeben</button></div>`,
    (v) => {
      if (v !== 'yes') return;
      game.done = true;
      game.gaveUp = true;
      (prog().seen[game.stage] ||= {})[game.level] = true;
      store.recordHistory(ctx.progress(), { id: `wq-${game.stage}-${game.level}`, game: 'wortquiz', stage: game.stage, level: game.level, gaveUp: true });
      persist();
      render();
      resultDialog();
    });
  }

  function report() {
    const idx = Math.min(stepIndex(), puzzle().steps.length - 1);
    const s = puzzle().steps[idx];
    openDialog(`
      <h2>Hinweis melden</h2>
      <p class="muted small">Hinweis: „${escapeHTML(s.c)}“</p>
      <fieldset>
        <label><input type="radio" name="wqtype" value="ambiguous" checked> Mehrdeutig – ein anderes Wort passt auch</label>
        <label><input type="radio" name="wqtype" value="unclear"> Unverständlich oder falsch</label>
        <label><input type="radio" name="wqtype" value="word"> Wort wurde zu Unrecht abgelehnt</label>
      </fieldset>
      <label>Notiz (optional) <input id="wq-rep-note" maxlength="120" value="${game.lastAttempt ? `Mein Wort: ${game.lastAttempt}` : ''}"></label>
      <div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" value="save">Speichern</button></div>`,
    (v) => {
      if (v !== 'save') return;
      const ok = store.addReport({
        word: game.lastAttempt || s.w,
        type: 'clue',
        reason: document.querySelector('input[name=wqtype]:checked').value,
        note: $('wq-rep-note').value.trim(),
        context: `wortquiz ${game.stage} ${game.level}, Schritt ${idx + 1}: ${s.w} „${s.c}“`,
      });
      setMessage(ok ? 'Gemeldet – danke!' : 'Speichern nicht möglich', ok ? 'success' : 'error');
    });
  }

  function pressLetter(ch) {
    if (!game || game.done) return;
    const c = current();
    const i = game.selected ?? 0;
    guess(c.slice(0, i) + ch + c.slice(i + 1));
  }

  function keydown(e) {
    if (!game) return;
    const n = current().length;
    if (e.key === 'ArrowLeft') game.selected = ((game.selected ?? 0) + n - 1) % n;
    else if (e.key === 'ArrowRight') game.selected = ((game.selected ?? 0) + 1) % n;
    else if (/^[a-zäöüß]$/i.test(e.key)) return pressLetter(e.key.toLowerCase());
    else return;
    render();
  }

  function help() {
    openDialog(`
      <h2>Wortquiz</h2>
      <ol class="rules">
        <li>Oben steht das Startwort, über der Tastatur ein Hinweis.</li>
        <li>Die Lösung ist ein neues Wort, das sich vom vorherigen in <strong>genau einem</strong> Buchstaben unterscheidet.</li>
        <li>Tippe auf den Buchstaben, der sich ändern soll, dann auf den neuen Buchstaben. Raten ist unbegrenzt.</li>
        <li>Auf <strong>Einfach</strong> ist die Stelle markiert. Sonst kannst du sie für ${QUIZ_HINT_POSITION} 🪙 kaufen, das ganze Wort für ${wordHintCost(false)} 🪙 (nach gekaufter Stelle nur noch ${wordHintCost(true)} 🪙).</li>
        <li>+1 🪙 pro gelöstem Wort, +${QUIZ_BONUS_CLEAN} 🪙 für ein Rätsel ohne Tipp – jeweils beim ersten Lösen.</li>
        <li>Jedes gelöste Rätsel gibt einen goldenen Stern.</li>
      </ol>
      <div class="row"><button class="btn primary" value="ok">Los</button></div>`);
  }

  function escapeHTML(t) {
    return t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function wire() {
    ctx.buildKeyboard($('wq-keyboard'), pressLetter);
    $('wq-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
    $('wq-hint-pos').addEventListener('click', hintPosition);
    $('wq-hint-word').addEventListener('click', hintWord);
    $('wq-giveup').addEventListener('click', giveUp);
    $('wq-report').addEventListener('click', report);
    $('wq-type-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('wq-type-input').value.trim().toLowerCase();
      if (!v) return;
      $('wq-type-input').value = '';
      guess(v);
    });
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown, help,
    get game() { return game; },
  };
}
