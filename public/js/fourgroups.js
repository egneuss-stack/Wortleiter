// 4 Groups: Oberfläche. Logik in logic/groups.js, gemeinsame Helfer über ctx aus app.js.
import { upper } from './logic/ladder.js';
import {
  GROUP_STAGES, GROUP_COINS, GROUP_HINT_COST, checkSelection, selectionKey, nextHintGroup, shuffle,
} from './logic/groups.js';

const STAGE_ICON = { leicht: '🌱', mittel: '🔥', schwer: '⚡' };
const word = (w) => [...w].map(upper).join('');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sizeClass = (w) => (w.length > 12 ? ' xl' : w.length > 9 ? ' l' : w.length > 6 ? ' m' : '');

export function createFourGroups(ctx) {
  const { $, openDialog, store, updateCoins } = ctx;
  let data = null; // { stages: { leicht: [[{name, words}] ×4] } }
  let game = null;
  let busy = false;

  const prog = () => (ctx.progress().fg ||= { levels: {} });
  const result = (stage, level) => prog().levels[stage]?.[level];
  const count = (stage) => data.stages[stage].length;
  const solvedCount = (stage) => Object.values(prog().levels[stage] || {}).filter((r) => r.solved).length;

  async function load() {
    const r = await fetch('fourgroups.json');
    if (!r.ok) throw new Error(`fourgroups.json: ${r.status}`);
    data = await r.json();
  }

  function hubInfo() {
    const keys = Object.keys(GROUP_STAGES);
    return `${keys.reduce((a, k) => a + solvedCount(k), 0)}/${keys.reduce((a, k) => a + count(k), 0)} ✓ · Finde die vier Vierergruppen`;
  }

  // ---------- Übersicht ----------
  function renderOverview() {
    const box = $('fg-stages');
    box.replaceChildren();
    const desc = { leicht: 'Klare Kategorien', mittel: 'Ein bisschen nachdenken', schwer: 'Um die Ecke gedacht' };
    for (const [key, d] of Object.entries(GROUP_STAGES)) {
      const solved = solvedCount(key);
      const card = document.createElement('button');
      card.className = `card level level-${key}`;
      card.dataset.stage = key;
      card.innerHTML = `
        <div class="grow">
          <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
          <p class="muted small">${desc[key]} · ${solved}/${count(key)} gelöst</p>
          <div class="progress"><div style="width:${(solved / count(key)) * 100}%"></div></div>
        </div>
        <div class="points"><strong>${solved}</strong><span>/${count(key)} ✓</span></div>`;
      box.append(card);
    }
  }

  // ---------- Rätsel-Liste ----------
  function renderLevels(stage) {
    const d = GROUP_STAGES[stage];
    const results = prog().levels[stage] || {};
    const head = $('stage-head');
    head.className = `card stage-head level-${stage}`;
    const solved = solvedCount(stage);
    head.innerHTML = `
      <div class="grow"><h2><span class="stage-icon">${STAGE_ICON[stage]}</span> 4 Groups · ${d.label}</h2>
      <p class="muted small">+${GROUP_COINS} 🪙 pro gelöstem Rätsel</p></div>
      <div class="points"><strong>${solved}</strong><span>/${count(stage)} ✓</span></div>
      ${solved === count(stage) ? '<p class="all-done">🎉 Alle Rätsel dieser Stufe gelöst!</p>' : ''}`;
    const grid = $('level-grid');
    grid.replaceChildren();
    const firstOpen = data.stages[stage].findIndex((_, i) => !results[i + 1]);
    data.stages[stage].forEach((_, i) => {
      const n = i + 1;
      const r = results[n];
      const b = document.createElement('button');
      const state = r ? (r.solved ? ' done fg-done' : ' failed') : '';
      b.className = `level-tile level-${stage}${state}${i === firstOpen ? ' next' : ''}`;
      b.dataset.level = n;
      b.setAttribute('aria-label', `Rätsel ${n}${r ? (r.solved ? ', gelöst' : ', aufgegeben') : ''}`);
      b.innerHTML = `<span class="num">${n}</span>${r ? `<span class="medal-star">${r.solved ? '✓' : '✗'}</span>` : '<span class="medal-star empty">✓</span>'}`;
      grid.append(b);
    });
  }

  // ---------- Spiel ----------
  const groups = () => data.stages[game.stage][game.level - 1];

  function play(stage, level) {
    if (!data.stages[stage]?.[level - 1]) return ctx.show('levels', { stage });
    const r = result(stage, level);
    const all = data.stages[stage][level - 1].flatMap((g) => g.words);
    game = r
      ? { v: 1, stage, level, order: [], selected: [], solved: [0, 1, 2, 3], mistakes: r.mistakes || 0, tried: [], hints: [], done: true, gaveUp: !r.solved }
      : { v: 1, stage, level, order: shuffle(all), selected: [], solved: [], mistakes: 0, tried: [], hints: [], done: false, gaveUp: false };
    persist();
    ctx.show('fggame');
    setMessage(r ? (r.solved ? 'Schon gelöst.' : 'Aufgegeben – so war die Lösung.') : '');
    render();
  }

  function resume(saved) {
    if (!data.stages[saved.stage]?.[saved.level - 1]) return false;
    game = saved;
    ctx.show('fggame');
    setMessage('Weiter geht’s!');
    render();
    return true;
  }

  function persist() {
    ctx.progress().fgGame = game && !game.done ? game : null;
    store.saveProgress(ctx.progress());
  }

  function render() {
    const d = GROUP_STAGES[game.stage];
    $('fg-label').textContent = `${d.label} · Rätsel ${game.level}`;
    $('fg-label').className = `tag tag-${game.stage}`;
    $('fg-counter').textContent = game.done
      ? (game.gaveUp ? 'Aufgegeben' : 'Gelöst')
      : `${game.solved.length}/4 Gruppen · ${game.mistakes} Fehler`;

    const g = groups();
    $('fg-solved').innerHTML = game.solved.map((i) => `
      <div class="fg-bar${game.gaveUp ? ' given' : ''}">
        <strong>${esc(g[i].name)}</strong>
        <span>${g[i].words.map((w) => esc(word(w))).join(' · ')}</span>
      </div>`).join('');

    const open = game.hints.filter((i) => !game.solved.includes(i));
    const hintBox = $('fg-hints');
    hintBox.hidden = !open.length;
    hintBox.innerHTML = open.map((i) => `<span class="fg-hint-chip">💡 ${esc(g[i].name)}</span>`).join('');

    const grid = $('fg-grid');
    grid.replaceChildren();
    for (const w of game.order) {
      if (game.solved.some((i) => g[i].words.includes(w))) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `fg-card${sizeClass(w)}${game.selected.includes(w) ? ' selected' : ''}`;
      b.dataset.word = w;
      b.textContent = word(w);
      grid.append(b);
    }
    grid.hidden = game.done;
    $('fg-controls').hidden = game.done;
    $('fg-after').hidden = !game.done;
    $('fg-next').hidden = game.level >= count(game.stage);
    $('fg-check').disabled = game.selected.length !== 4;
    $('fg-deselect').disabled = !game.selected.length;
    const hb = $('fg-hint');
    hb.disabled = nextHintGroup(g, game.solved, game.hints) === null;
    hb.innerHTML = `💡 Tipp <small>${GROUP_HINT_COST}🪙</small>`;
  }

  function setMessage(text, kind = '') {
    const m = $('fg-message');
    m.textContent = text;
    m.className = `message ${kind}`;
  }

  function toggle(w) {
    if (!game || game.done || busy) return;
    const i = game.selected.indexOf(w);
    if (i >= 0) game.selected.splice(i, 1);
    else if (game.selected.length < 4) game.selected.push(w);
    else return setMessage('Du hast schon vier Wörter gewählt.');
    setMessage('');
    persist();
    render();
  }

  function check() {
    if (!game || game.done || busy || game.selected.length !== 4) return;
    const key = selectionKey(game.selected);
    if (game.tried.includes(key)) return setMessage('Diese Vierergruppe hast du schon probiert.', 'error');
    const res = checkSelection(game.selected, groups(), game.solved);
    if (res.group === null) {
      game.tried.push(key);
      game.mistakes += 1;
      setMessage(res.best === 3 ? 'Knapp! 3 von 4 sind richtig.' : 'Leider keine Gruppe.', 'error');
      const sel = [...$('fg-grid').querySelectorAll('.fg-card.selected')];
      for (const el of sel) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      persist();
      $('fg-counter').textContent = `${game.solved.length}/4 Gruppen · ${game.mistakes} Fehler`;
      return;
    }
    // Richtig: Karten grün färben, kurz zeigen, dann verschwinden lassen
    busy = true;
    for (const el of $('fg-grid').querySelectorAll('.fg-card.selected')) el.classList.add('win');
    setTimeout(() => {
      busy = false;
      game.solved.push(res.group);
      game.selected = [];
      setMessage(`✓ ${groups()[res.group].name}`, 'success');
      if (game.solved.length === 4) return finish();
      persist();
      render();
    }, 550);
  }

  function finish() {
    game.done = true;
    const first = !result(game.stage, game.level);
    if (first) {
      (prog().levels[game.stage] ||= {})[game.level] = { solved: true, mistakes: game.mistakes, hints: game.hints.length };
      ctx.progress().coins += GROUP_COINS;
    }
    persist();
    if (first) updateCoins(GROUP_COINS);
    render();
    const hasNext = game.level < count(game.stage);
    openDialog(`
      <h2>Alle Gruppen gefunden!</h2>
      <div class="fg-done-icon">🎉</div>
      <p class="center">${game.mistakes ? `${game.mistakes} Fehlversuch${game.mistakes === 1 ? '' : 'e'}` : 'Ohne einen einzigen Fehler!'}</p>
      ${first ? `<p class="bonus"><span class="chip gold">+${GROUP_COINS} 🪙</span></p>` : ''}
      <div class="row">
        <button class="btn" value="list">Rätsel-Liste</button>
        ${hasNext ? `<button class="btn primary" value="next">Rätsel ${game.level + 1} ›</button>` : ''}
      </div>`,
    (v) => {
      if (v === 'list') ctx.show('levels', { stage: game.stage });
      if (v === 'next') play(game.stage, game.level + 1);
    });
  }

  function hint() {
    if (!game || game.done) return;
    const i = nextHintGroup(groups(), game.solved, game.hints);
    if (i === null) return;
    const coins = ctx.progress().coins;
    const poor = coins < GROUP_HINT_COST;
    openDialog(`
      <h2>Kategorie verraten?</h2>
      <p>Du erfährst den Namen einer noch offenen Gruppe – welche Wörter dazugehören, musst du selbst finden.</p>
      <p class="muted">Kostet ${GROUP_HINT_COST} 🪙 · Du hast ${coins} 🪙.</p>
      ${poor ? `<p class="hint-poor">Dir fehlen noch ${GROUP_HINT_COST - coins} 🪙.</p>` : ''}
      <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">Für ${GROUP_HINT_COST} 🪙 kaufen</button>`}</div>`,
    (v) => {
      if (v !== 'yes' || ctx.progress().coins < GROUP_HINT_COST) return;
      ctx.progress().coins -= GROUP_HINT_COST;
      updateCoins();
      game.hints.push(i);
      setMessage(`Gesucht: ${groups()[i].name}`);
      persist();
      render();
    });
  }

  function giveUp() {
    if (!game || game.done) return;
    openDialog(`
      <h2>Aufgeben?</h2>
      <p>Alle Gruppen werden angezeigt. Das Rätsel zählt dann <strong>endgültig ohne Münzen</strong>.</p>
      <p class="muted small">Tipp: Für ${GROUP_HINT_COST} 🪙 kannst du dir stattdessen eine Kategorie verraten lassen.</p>
      <div class="row"><button class="btn" value="no">Weiterraten</button><button class="btn primary" value="yes">Aufgeben</button></div>`,
    (v) => {
      if (v !== 'yes') return;
      game.done = true;
      game.gaveUp = true;
      game.selected = [];
      game.solved = [...game.solved, ...[0, 1, 2, 3].filter((i) => !game.solved.includes(i))];
      (prog().levels[game.stage] ||= {})[game.level] = { solved: false, gaveUp: true, mistakes: game.mistakes, hints: game.hints.length };
      persist();
      setMessage('So waren die Gruppen.');
      render();
    });
  }

  function mix() {
    if (!game || game.done || busy) return;
    game.order = shuffle(game.order);
    persist();
    render();
  }

  function deselect() {
    if (!game || game.done || busy) return;
    game.selected = [];
    setMessage('');
    persist();
    render();
  }

  function keydown(e) {
    if (!game) return;
    if (e.key === 'Enter') { e.preventDefault(); check(); }
    if (e.key === 'Escape') deselect();
  }

  function wire() {
    $('fg-grid').addEventListener('click', (e) => {
      const w = e.target.closest('[data-word]')?.dataset.word;
      if (w) toggle(w);
    });
    $('fg-stages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-stage]');
      if (b) ctx.show('levels', { stage: b.dataset.stage });
    });
    $('fg-check').addEventListener('click', check);
    $('fg-shuffle').addEventListener('click', mix);
    $('fg-deselect').addEventListener('click', deselect);
    $('fg-hint').addEventListener('click', hint);
    $('fg-giveup').addEventListener('click', giveUp);
    $('fg-list').addEventListener('click', () => ctx.show('levels', { stage: game.stage }));
    $('fg-next').addEventListener('click', () => play(game.stage, game.level + 1));
  }

  return {
    load, wire, hubInfo, renderOverview, renderLevels, play, resume, keydown,
    get game() { return game; },
  };
}
