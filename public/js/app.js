// UI-Schicht. Alle Spielregeln kommen aus logic/, aller Speicher aus storage.js.
import { WordGraph, validateMove, changedIndex, stars, upper, MoveError } from './logic/ladder.js';
import { generatePuzzle, DIFFICULTIES, dailyIndex, localDateString, mulberry32 } from './logic/generator.js';
import * as store from './storage.js';
import { coinsForMove, strongHint, payForHint, buy, shareText, summarize, THEMES, HINT_COST } from './logic/economy.js';
import { lookupMeaning, wiktionaryUrl } from './logic/meaning.js';

const $ = (id) => document.getElementById(id);
const LENGTHS = [4, 5];
const APP_URL = 'https://egneuss-stack.github.io/Wortleiter/';
const KEYS = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß'];

const data = { allowed: {}, puzzleGraph: {}, allowedGraph: {}, bases: {}, puzzles: null };
let progress = store.loadProgress();
let game = null; // { puzzle, ladder: string[], selected, hints, gaveUp, done }

// ---------- Daten ----------
async function loadJSON(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

async function loadData() {
  const jobs = [loadJSON('puzzles.json').then((p) => (data.puzzles = p))];
  for (const n of LENGTHS) {
    jobs.push(loadJSON(`words/allowed-${n}.json`).then((w) => (data.allowed[n] = new Set(w))));
    jobs.push(loadJSON(`words/puzzle-${n}.json`).then((w) => (data.puzzleGraph[n] = new WordGraph(w))));
    jobs.push(loadJSON(`words/base-${n}.json`).then((w) => (data.bases[n] = w)));
  }
  await Promise.all(jobs);
}

function allowedGraph(n) {
  return (data.allowedGraph[n] ||= new WordGraph(data.allowed[n]));
}

const fromStored = (p, difficulty, extra = {}) => ({
  id: p.id, difficulty, start: p.s, goal: p.g, optimum: p.o, solution: p.p, ...extra,
});

// ---------- Übersicht ----------
function renderHome() {
  const today = localDateString();
  const dailyId = `daily-${today}`;
  const streak = store.currentStreak(progress, today);
  const solvedToday = progress.solved[dailyId];
  $('daily-info').textContent =
    (solvedToday ? `Heute gelöst ${'★'.repeat(solvedToday.stars)} · ` : '') +
    `Serie: ${streak} ${streak === 1 ? 'Tag' : 'Tage'} · Rekord: ${progress.daily.bestStreak}`;
  $('btn-daily').textContent = solvedToday ? 'Nochmal' : 'Spielen';

  const levels = $('levels');
  levels.replaceChildren();
  for (const [key, d] of Object.entries(DIFFICULTIES)) {
    const b = progress.best[key];
    const pool = data.puzzles[key];
    const idx = progress.next[key] || 0;
    const card = document.createElement('section');
    card.className = 'card level';
    const sub = d.ranges.map((r) => `${r.length} Bst., ${r.min}–${r.max} Züge`).join(' oder ');
    card.innerHTML = `
      <div>
        <h2>${d.label}</h2>
        <p class="muted small">${sub}</p>
        <p class="muted small">${b ? `${b.solved} gelöst · ${b.threeStars}× ★★★ · Ø +${(b.overSum / b.solved).toFixed(1)} Züge` : 'Noch nichts gelöst'}</p>
      </div>
      <div class="col">
        <button class="btn primary" data-next="${key}">Nr. ${(idx % pool.length) + 1}</button>
        <button class="btn ghost small" data-random="${key}">Zufällig</button>
      </div>`;
    levels.append(card);
  }
  const n = store.loadReports().length;
  $('report-count').textContent = n ? `${n} Meldung${n === 1 ? '' : 'en'} gespeichert` : 'Keine Meldungen';
}

let currentView = 'home';
function show(view) {
  currentView = view;
  for (const v of ['home', 'game', 'shop', 'stats']) $(`view-${v}`).hidden = view !== v;
  if (view === 'shop') renderShop();
  if (view === 'stats') renderStats();
  window.scrollTo(0, 0);
  $('btn-home').hidden = view === 'home';
  if (view === 'home') renderHome();
}

// ---------- Spiel ----------
function startGame(puzzle, restore = null) {
  game = restore || { puzzle, ladder: [puzzle.start], selected: null, hints: 0, gaveUp: false, done: false };
  if (game.selected == null) game.selected = firstDiff();
  persistGame();
  show('game');
  setMessage('');
  renderGame();
}

const current = () => game.ladder.at(-1);

function firstDiff() {
  const c = current();
  for (let i = 0; i < c.length; i++) if (c[i] !== game.puzzle.goal[i]) return i;
  return 0;
}

function persistGame() {
  progress.game = game && !game.done ? game : null;
  store.saveProgress(progress);
}

function tileRow(word, changed, opts = {}) {
  const li = document.createElement('li');
  li.className = 'rung' + (opts.cls ? ` ${opts.cls}` : '');
  [...word].forEach((ch, i) => {
    const el = document.createElement(opts.interactive ? 'button' : 'span');
    el.className = 'tile';
    el.textContent = upper(ch);
    if (i === changed) el.classList.add('changed');
    if (opts.goal && ch === opts.goal[i]) el.classList.add('match');
    if (opts.interactive) {
      el.type = 'button';
      el.setAttribute('aria-label', `Buchstabe ${i + 1}: ${upper(ch)}`);
      if (i === game.selected) el.classList.add('selected');
      if (i === opts.hintIndex) {
        el.classList.add('hinted');
        if (game.hintWord) el.dataset.hint = upper(game.hintWord[i]);
      }
      el.addEventListener('click', () => { game.selected = i; game.hintIndex = null; renderGame(); });
    }
    li.append(el);
  });
  if (opts.label) {
    const s = document.createElement('span');
    s.className = 'rung-label';
    s.textContent = opts.label;
    li.append(s);
  }
  return li;
}

function renderGame() {
  const { puzzle, ladder } = game;
  const moves = ladder.length - 1;
  $('game-label').textContent = game.isDaily ? 'Tagesrätsel' : DIFFICULTIES[puzzle.difficulty].label;
  $('game-target').innerHTML = `${upper(puzzle.start)} → <strong>${upper(puzzle.goal)}</strong>`;
  $('game-counter').textContent = `${moves} Züge · Optimum ${puzzle.optimum}`;

  const list = $('ladder');
  list.replaceChildren();
  ladder.forEach((w, i) => {
    const last = i === ladder.length - 1;
    list.append(tileRow(w, i ? changedIndex(ladder[i - 1], w) : -1, {
      interactive: last && !game.done,
      goal: puzzle.goal,
      hintIndex: last ? game.hintIndex : null,
      cls: last ? 'current' : '',
      label: i === 0 ? 'Start' : String(i),
    }));
  });
  if (!game.done) list.append(tileRow(puzzle.goal, -1, { cls: 'target', label: 'Ziel' }));
  list.lastElementChild?.scrollIntoView({ block: 'nearest' });

  $('btn-undo').disabled = game.done || ladder.length < 2;
  for (const id of ['btn-hint', 'btn-giveup', 'btn-restart']) $(id).disabled = game.done && id !== 'btn-restart';
  $('keyboard').classList.toggle('disabled', game.done);
}

function setMessage(text, kind = '') {
  const m = $('message');
  m.textContent = text;
  m.className = `message ${kind}`;
  if (kind === 'error') {
    const row = $('ladder').querySelector('.current');
    row?.classList.remove('shake');
    void row?.offsetWidth;
    row?.classList.add('shake');
  }
}

function tryMove(next) {
  if (!game || game.done) return;
  const n = game.puzzle.goal.length;
  const res = validateMove(current(), next, data.allowed[n] || new Set());
  game.lastAttempt = next;
  if (!res.ok) {
    const extra = res.error === MoveError.NOT_A_WORD ? ` („${upper(next)}“)` : '';
    setMessage(res.message + extra, 'error');
    return;
  }
  if (game.ladder.includes(next)) {
    // Kreis: zurück zum früheren Wort statt Leiter verlängern
    game.ladder = game.ladder.slice(0, game.ladder.indexOf(next) + 1);
    setMessage('Kreis geschlossen – zurück zu diesem Wort');
  } else {
    const prev = current();
    game.ladder.push(next);
    const earn = coinsForMove(prev, next, game.puzzle.goal, game.coined || []);
    if (earn.coins) {
      game.coined = [...(game.coined || []), ...earn.positions];
      progress.coins += earn.coins;
      updateCoins(earn.coins);
    }
    setMessage('');
  }
  game.hintIndex = null;
  game.hintWord = null;
  if (next === game.puzzle.goal) return finish();
  game.selected = firstDiff();
  persistGame();
  renderGame();
}

function pressLetter(ch) {
  if (!game || game.done) return;
  const c = current();
  const i = game.selected ?? 0;
  tryMove(c.slice(0, i) + ch + c.slice(i + 1));
}

function undo() {
  if (game.ladder.length < 2) return;
  game.ladder.pop();
  game.selected = firstDiff();
  game.hintIndex = null;
  setMessage('');
  persistGame();
  renderGame();
}

function restart() {
  const { puzzle, isDaily, dailyDate, coined, hints } = game;
  startGame(puzzle);
  Object.assign(game, { isDaily, dailyDate, coined, hints });
  persistGame();
  renderGame();
}

function showHint() {
  const n = game.puzzle.goal.length;
  const h = strongHint(current(), game.puzzle.goal, data.puzzleGraph[n], allowedGraph(n));
  if (!h) return setMessage('Von hier gibt es keinen Weg – nimm einen Zug zurück.', 'error');
  const free = progress.tips > 0;
  openDialog(`
    <h2>Tipp nutzen?</h2>
    <p>Der Tipp verrät dir das <strong>komplette nächste Wort</strong> auf dem kürzesten Weg.</p>
    <p class="muted">${free ? `Du hast ${progress.tips} Tipp${progress.tips > 1 ? 's' : ''} im Vorrat.` : `Kostet ${HINT_COST} 🪙 · Du hast ${progress.coins} 🪙.`}</p>
    <div class="row"><button class="btn" value="no">Abbrechen</button><button class="btn primary" value="yes">${free ? 'Tipp einlösen' : `Für ${HINT_COST} 🪙 kaufen`}</button></div>`,
  (v) => {
    if (v !== 'yes') return;
    const pay = payForHint({ coins: progress.coins, tips: progress.tips });
    if (!pay.ok) return setMessage(`Zu wenig Münzen – dir fehlen ${pay.missing} 🪙`, 'error');
    progress.coins = pay.wallet.coins;
    progress.tips = pay.wallet.tips;
    updateCoins();
    game.hints += 1;
    game.selected = h.index;
    game.hintIndex = h.index;
    game.hintWord = h.next;
    const left = h.remaining;
    setMessage(`Tipp: ${upper(h.next)} – ändere Buchstabe ${h.index + 1} zu „${upper(h.letter)}“. Danach noch ${left - 1} ${left - 1 === 1 ? 'Zug' : 'Züge'}.`);
    persistGame();
    renderGame();
  });
}

function giveUp() {
  openDialog(`
    <h2>Aufgeben?</h2>
    <p>Die Musterlösung wird angezeigt. Das Rätsel zählt nicht als gelöst${game.isDaily ? ' und die Serie läuft nicht weiter' : ''}.</p>
    <div class="row"><button class="btn" value="no">Weiterspielen</button><button class="btn primary" value="yes">Aufgeben</button></div>`,
  (v) => {
    if (v !== 'yes') return;
    game.done = true;
    game.gaveUp = true;
    store.recordHistory(progress, { id: game.puzzle.id, difficulty: game.puzzle.difficulty, daily: game.isDaily ? game.dailyDate : null, gaveUp: true });
    persistGame();
    renderGame();
    resultDialog();
  });
}

function finish() {
  game.done = true;
  const moves = game.ladder.length - 1;
  const s = stars(moves, game.puzzle.optimum);
  progress = store.recordSolve(progress, {
    id: game.puzzle.id,
    difficulty: game.puzzle.difficulty,
    moves,
    optimum: game.puzzle.optimum,
    stars: s,
    daily: game.isDaily ? game.dailyDate : undefined,
  });
  store.recordHistory(progress, { id: game.puzzle.id, difficulty: game.puzzle.difficulty, daily: game.isDaily ? game.dailyDate : null, moves, optimum: game.puzzle.optimum, stars: s, hints: game.hints });
  if (!game.isDaily && game.puzzle.poolIndex != null) {
    progress.next[game.puzzle.difficulty] = Math.max(progress.next[game.puzzle.difficulty] || 0, game.puzzle.poolIndex + 1);
  }
  persistGame();
  setMessage('Geschafft!', 'success');
  renderGame();
  resultDialog(s);
}

function ladderHTML(words) {
  return `<ol class="mini">${words.map((w, i) => {
    const c = i ? changedIndex(words[i - 1], w) : -1;
    return `<li>${[...w].map((ch, j) => `<span class="${j === c ? 'changed' : ''}">${upper(ch)}</span>`).join('')}</li>`;
  }).join('')}</ol>`;
}

function resultDialog(s = 0) {
  const { puzzle, ladder } = game;
  const moves = ladder.length - 1;
  const head = game.gaveUp
    ? '<h2>Musterlösung</h2>'
    : `<h2>Geschafft!</h2><p class="stars" aria-label="${s} von 3 Sternen">${'★'.repeat(s)}<span class="off">${'★'.repeat(3 - s)}</span></p>
       <p>Deine Leiter: <strong>${moves}</strong> Züge · Optimum: <strong>${puzzle.optimum}</strong>${moves <= puzzle.optimum ? ' – perfekt!' : ` (+${moves - puzzle.optimum})`}${game.hints ? ` · ${game.hints} Tipp${game.hints > 1 ? 's' : ''}` : ''}</p>`;
  const streak = game.isDaily && !game.gaveUp ? `<p class="muted">Serie: ${store.currentStreak(progress, localDateString())} Tage</p>` : '';
  openDialog(`
    ${head}${streak}
    <div class="compare">
      ${game.gaveUp ? '' : `<div><h3>Deine</h3>${ladderHTML(ladder)}</div>`}
      <div><h3>Muster</h3>${ladderHTML(puzzle.solution)}</div>
    </div>
    <div class="row">
      <button class="btn" type="button" id="btn-share">📤 Teilen</button>
      <button class="btn" value="meanings">📖 Wörter</button>
    </div>
    <div class="row">
      <button class="btn" value="home">Übersicht</button>
      ${game.isDaily ? '' : '<button class="btn primary" value="next">Nächstes</button>'}
    </div>`,
  (v) => {
    if (v === 'home') show('home');
    if (v === 'next') playNext(puzzle.difficulty, puzzle.random);
    if (v === 'meanings') meaningsDialog(() => resultDialog(s));
  });
  $('btn-share').addEventListener('click', () => shareResult(s));
}

async function shareResult(s) {
  const { puzzle, ladder } = game;
  const title = game.isDaily
    ? `Tagesrätsel ${new Date(game.dailyDate).toLocaleDateString('de-DE')}`
    : `${DIFFICULTIES[puzzle.difficulty].label}${puzzle.poolIndex != null ? ` Nr. ${puzzle.poolIndex + 1}` : ''}`;
  const text = shareText({
    title, moves: ladder.length - 1, optimum: puzzle.optimum, stars: s,
    ladder: game.gaveUp ? [puzzle.start] : ladder, goal: puzzle.goal, url: APP_URL, gaveUp: game.gaveUp,
  });
  const btn = $('btn-share');
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    if (btn) btn.textContent = '✓ Kopiert';
  } catch (err) {
    if (err?.name === 'AbortError') return;
    try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = '✓ Kopiert'; } catch { if (btn) btn.textContent = 'Teilen nicht möglich'; }
  }
}

function escapeHTML(t) {
  return t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function meaningsDialog(back) {
  const words = [...new Set([...game.ladder, ...game.puzzle.solution])];
  openDialog(`
    <h2>Wortbedeutungen</h2>
    <p class="muted small">Quelle: Wiktionary (CC BY-SA). Braucht Internet.</p>
    <dl class="meanings" id="meanings">${words.map((w) => `<dt>${upper(w)}</dt><dd data-w="${w}" class="muted">lädt …</dd>`).join('')}</dl>
    <div class="row"><button class="btn primary" value="back">Zurück</button></div>`,
  () => back?.());
  if (!navigator.onLine) {
    for (const dd of document.querySelectorAll('#meanings dd')) dd.textContent = 'Offline – keine Bedeutungen verfügbar.';
    return;
  }
  for (const dd of document.querySelectorAll('#meanings dd')) {
    lookupMeaning(dd.dataset.w).then((r) => {
      if (!r.meanings.length) {
        dd.innerHTML = `Keine Bedeutung gefunden · <a href="${wiktionaryUrl(r.title)}" target="_blank" rel="noopener">Wiktionary</a>`;
        return;
      }
      dd.classList.remove('muted');
      const via = r.via ? `<span class="muted">Form von ${escapeHTML(r.via)}: </span>` : '';
      dd.innerHTML = via + r.meanings.slice(0, 2).map(escapeHTML).join(' · ')
        + ` <a href="${wiktionaryUrl(r.title)}" target="_blank" rel="noopener">mehr</a>`;
    }).catch(() => { dd.textContent = 'Nicht abrufbar.'; });
  }
}

// ---------- Münzen, Shop, Statistik ----------
function updateCoins(gain = 0) {
  const el = $('coin-count');
  el.textContent = progress.coins;
  if (gain) {
    const b = $('btn-shop');
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
    b.dataset.gain = `+${gain}`;
  }
  const hb = $('btn-hint');
  if (hb) hb.textContent = progress.tips > 0 ? `💡 Tipp (${progress.tips})` : `💡 ${HINT_COST}🪙`;
}

function applyTheme() {
  document.documentElement.dataset.theme = progress.theme || 'standard';
}

function renderShop() {
  const items = $('shop-items');
  const tipRow = `
    <section class="card shop-item">
      <div><h2>💡 Tipp</h2><p class="muted small">Verrät das komplette nächste Wort. Im Vorrat: ${progress.tips}</p></div>
      <button class="btn primary" data-buy="tip" ${progress.coins < HINT_COST ? 'disabled' : ''}>${HINT_COST} 🪙</button>
    </section>`;
  const themeRows = Object.entries(THEMES).map(([id, t]) => {
    const owned = progress.themes.includes(id);
    const active = (progress.theme || 'standard') === id;
    const btn = active
      ? '<button class="btn" disabled>Aktiv</button>'
      : owned
        ? `<button class="btn" data-use="${id}">Benutzen</button>`
        : `<button class="btn primary" data-buy-theme="${id}" ${progress.coins < t.price ? 'disabled' : ''}>${t.price} 🪙</button>`;
    return `
      <section class="card shop-item">
        <div class="theme-preview" data-preview="${id}"><span></span><span></span></div>
        <div class="grow"><h2>Farbe: ${t.label}</h2></div>
        ${btn}
      </section>`;
  }).join('');
  items.innerHTML = `<p class="muted">Du hast <strong>${progress.coins} 🪙</strong>. Pro Buchstabe, den du auf den richtigen Ziel-Buchstaben setzt, bekommst du 1 🪙.</p>${tipRow}<h3 class="section">Farben</h3>${themeRows}`;
}

function shopClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const wallet = { coins: progress.coins, tips: progress.tips, themes: progress.themes };
  let r = null;
  if (b.dataset.buy === 'tip') r = buy(wallet, { kind: 'tip' });
  if (b.dataset.buyTheme) {
    r = buy(wallet, { kind: 'theme', id: b.dataset.buyTheme });
    if (r.ok) progress.theme = b.dataset.buyTheme;
  }
  if (b.dataset.use) progress.theme = b.dataset.use;
  if (r?.ok) Object.assign(progress, r.wallet);
  store.saveProgress(progress);
  applyTheme();
  updateCoins();
  renderShop();
}

function renderStats() {
  const s = summarize(progress.history || []);
  const today = localDateString();
  const max = Math.max(1, s.stars[1], s.stars[2], s.stars[3]);
  const bar = (n, label) => `<div class="bar-row"><span>${label}</span><div class="bar"><div style="width:${(s.stars[n] / max) * 100}%"></div></div><span>${s.stars[n]}</span></div>`;
  const diffs = Object.entries(DIFFICULTIES).map(([k, d]) => {
    const x = s.byDifficulty[k];
    return `<tr><td>${d.label}</td><td>${x?.solved || 0}</td><td>${x?.three || 0}</td><td>${x?.solved ? `+${(x.overSum / x.solved).toFixed(1)}` : '–'}</td></tr>`;
  }).join('');
  const recent = (progress.history || []).slice(-10).reverse().map((h) => `
    <li><span>${h.daily ? `Tag ${new Date(h.daily).toLocaleDateString('de-DE')}` : DIFFICULTIES[h.difficulty]?.label || ''}</span>
    <span>${h.gaveUp ? 'aufgegeben' : `${'★'.repeat(h.stars)} ${h.moves}/${h.optimum}`}</span></li>`).join('');
  $('stats-body').innerHTML = `
    <section class="tiles">
      <div class="stat"><strong>${s.solved}</strong><span>gelöst</span></div>
      <div class="stat"><strong>${Math.round(s.perfectRate * 100)}%</strong><span>perfekt</span></div>
      <div class="stat"><strong>${store.currentStreak(progress, today)}</strong><span>Serie</span></div>
      <div class="stat"><strong>${progress.daily.bestStreak}</strong><span>Rekord</span></div>
    </section>
    <section class="card"><h2>Sterne</h2>${bar(3, '★★★')}${bar(2, '★★')}${bar(1, '★')}</section>
    <section class="card"><h2>Pro Stufe</h2>
      <table class="stat-table"><thead><tr><th></th><th>gelöst</th><th>★★★</th><th>Ø über Optimum</th></tr></thead><tbody>${diffs}</tbody></table>
    </section>
    <section class="card"><h2>Zuletzt</h2>${recent ? `<ul class="recent">${recent}</ul>` : '<p class="muted">Noch keine Spiele.</p>'}</section>
    <section class="card"><p class="muted small">Gespielt: ${s.played} · Aufgegeben: ${s.gaveUp} · Münzen: ${progress.coins} 🪙</p></section>`;
}

// ---------- Rätsel wählen ----------
function playDaily() {
  const date = localDateString();
  const pool = data.puzzles.mittel;
  const i = dailyIndex(date, pool.length);
  const p = fromStored(pool[i], 'mittel', { id: `daily-${date}` });
  startGame(p);
  game.isDaily = true;
  game.dailyDate = date;
  persistGame();
  renderGame();
}

function playNext(difficulty, random = false) {
  if (random) return playRandom(difficulty);
  const pool = data.puzzles[difficulty];
  const i = (progress.next[difficulty] || 0) % pool.length;
  startGame(fromStored(pool[i], difficulty, { poolIndex: i }));
}

function playRandom(difficulty) {
  const rng = mulberry32((Math.random() * 2 ** 32) >>> 0);
  const p = generatePuzzle({ graphs: data.puzzleGraph, bases: data.bases, difficulty, rng });
  if (!p) return setMessage('Kein Rätsel gefunden', 'error');
  startGame({ ...p, id: `rnd-${p.start}-${p.goal}`, random: true });
}

// ---------- Dialoge ----------
let dialogCb = null;
function openDialog(html, cb = null) {
  $('dlg-body').innerHTML = html;
  dialogCb = cb;
  $('dlg').showModal();
}
$('dlg').addEventListener('close', () => {
  const cb = dialogCb;
  dialogCb = null;
  cb?.($('dlg').returnValue);
  $('dlg').returnValue = '';
});

function reportDialog() {
  const word = game?.lastAttempt && game.lastAttempt !== current() ? game.lastAttempt : current();
  openDialog(`
    <h2>Wort melden</h2>
    <label>Wort <input name="word" id="rep-word" value="${word}" autocapitalize="off" spellcheck="false"></label>
    <fieldset>
      <label><input type="radio" name="type" value="missing" checked> Gültiges Wort wurde abgelehnt</label>
      <label><input type="radio" name="type" value="invalid"> Ungültiges Wort wurde akzeptiert</label>
    </fieldset>
    <label>Notiz (optional) <input id="rep-note" maxlength="120"></label>
    <div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" value="save">Speichern</button></div>`,
  (v) => {
    if (v !== 'save') return;
    const w = $('rep-word').value.trim().toLowerCase();
    if (!w) return;
    const ok = store.addReport({
      word: w,
      type: document.querySelector('input[name=type]:checked').value,
      note: $('rep-note').value.trim(),
      context: game ? `${game.puzzle.start}→${game.puzzle.goal}` : '',
    });
    setMessage(ok ? `„${upper(w)}“ gemeldet – danke!` : 'Speichern nicht möglich (Speicher voll/gesperrt)', ok ? 'success' : 'error');
  });
}

function exportReports() {
  const items = store.loadReports();
  const text = store.reportsAsText(items);
  openDialog(`
    <h2>Meldungen exportieren</h2>
    <p class="muted small">Format passend zu <code>data/manual/whitelist.txt</code> und <code>blacklist.txt</code>.</p>
    <textarea readonly rows="10" id="exp-text"></textarea>
    <div class="row"><button class="btn" value="copy" id="exp-copy">Kopieren</button><button class="btn primary" value="dl">Herunterladen</button><button class="btn ghost" value="close">Schließen</button></div>`,
  (v) => {
    if (v === 'copy') navigator.clipboard?.writeText(text).catch(() => {});
    if (v === 'dl') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      a.download = `wortleiter-meldungen-${localDateString()}.txt`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });
  $('exp-text').value = text;
}

function helpDialog() {
  openDialog(`
    <h2>So geht's</h2>
    <ol class="rules">
      <li>Verwandle das Startwort in das Zielwort.</li>
      <li>Pro Zug änderst du <strong>genau einen</strong> Buchstaben – nichts hinzufügen, entfernen oder umstellen.</li>
      <li>Jedes Zwischenwort muss ein deutsches Wort sein (alle Formen, z. B. HUNDE, GING).</li>
      <li>Tippe auf einen Buchstaben, dann auf der Tastatur den neuen. Ä, Ö, Ü und ß sind eigene Buchstaben.</li>
      <li><span class="tile tiny match">A</span> = passt schon zum Ziel, <span class="tile tiny changed">A</span> = in diesem Zug geändert.</li>
      <li>So wenige Züge wie möglich: Optimum = ★★★, ein Zug mehr = ★★, sonst ★.</li>
      <li>🪙 Für jeden Buchstaben, den du auf den richtigen Ziel-Buchstaben setzt, gibt es 1 Münze. Ein Tipp kostet ${HINT_COST} 🪙 und verrät das komplette nächste Wort.</li>
    </ol>
    <div class="row"><button class="btn primary" value="ok">Los</button></div>`);
}

// ---------- Tastatur ----------
function buildKeyboard() {
  const kb = $('keyboard');
  for (const row of KEYS) {
    const r = document.createElement('div');
    r.className = 'kb-row';
    for (const ch of row) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.textContent = upper(ch);
      b.dataset.ch = ch;
      r.append(b);
    }
    kb.append(r);
  }
  kb.addEventListener('click', (e) => {
    const ch = e.target.closest('.key')?.dataset.ch;
    if (ch) pressLetter(ch);
  });
}

document.addEventListener('keydown', (e) => {
  if (!game || $('view-game').hidden || $('dlg').open || e.target.tagName === 'INPUT') return;
  const n = current().length;
  if (e.key === 'ArrowLeft') game.selected = (game.selected + n - 1) % n;
  else if (e.key === 'ArrowRight') game.selected = (game.selected + 1) % n;
  else if (e.key === 'Backspace') return undo();
  else if (/^[a-zäöüß]$/i.test(e.key)) return pressLetter(e.key.toLowerCase());
  else return;
  game.hintIndex = null;
  renderGame();
});

// ---------- Verdrahtung ----------
function wire() {
  buildKeyboard();
  $('btn-home').addEventListener('click', () => {
    const backToGame = ['shop', 'stats'].includes(currentView) && game && !game.done;
    show(backToGame ? 'game' : 'home');
  });
  $('btn-help').addEventListener('click', helpDialog);
  $('btn-shop').addEventListener('click', () => show('shop'));
  $('btn-shop-home').addEventListener('click', () => show('shop'));
  $('btn-stats').addEventListener('click', () => show('stats'));
  $('shop-items').addEventListener('click', shopClick);
  $('btn-daily').addEventListener('click', playDaily);
  $('levels').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.next) playNext(b.dataset.next);
    if (b?.dataset.random) playRandom(b.dataset.random);
  });
  $('btn-undo').addEventListener('click', undo);
  $('btn-restart').addEventListener('click', restart);
  $('btn-hint').addEventListener('click', showHint);
  $('btn-giveup').addEventListener('click', giveUp);
  $('btn-report').addEventListener('click', reportDialog);
  $('btn-report-export').addEventListener('click', exportReports);
  $('btn-report-clear').addEventListener('click', () => {
    openDialog('<h2>Alle Meldungen löschen?</h2><div class="row"><button class="btn" value="no">Nein</button><button class="btn primary" value="yes">Löschen</button></div>',
      (v) => { if (v === 'yes') { store.clearReports(); renderHome(); } });
  });
  $('type-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('type-input').value.trim().toLowerCase();
    if (!v) return;
    $('type-input').value = '';
    tryMove(v);
  });
}

async function main() {
  applyTheme();
  wire();
  updateCoins();
  try {
    await loadData();
  } catch (err) {
    document.body.insertAdjacentHTML('beforeend', `<p class="message error">Daten konnten nicht geladen werden: ${err.message}</p>`);
    return;
  }
  const saved = progress.game;
  if (saved && saved.puzzle && !saved.done && !(saved.isDaily && saved.dailyDate !== localDateString())) {
    startGame(saved.puzzle, saved);
  } else {
    show('home');
  }
  if (!progress.seenHelp) {
    progress.seenHelp = true;
    store.saveProgress(progress);
    helpDialog();
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

main();
