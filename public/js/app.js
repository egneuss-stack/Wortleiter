// UI-Schicht der Spielekiste. Spielregeln kommen aus logic/, Speicher aus storage.js.
import { WordGraph, validateMove, changedIndex, medal, MEDALS, upper, MoveError } from './logic/ladder.js';
import { DIFFICULTIES, dailyIndex, localDateString } from './logic/generator.js';
import * as store from './storage.js';
import {
  coinsForMove, strongHint, payForHint, shareText, summarize, solveBonus, stagePoints, HINT_COST, BONUS_PERFECT, BONUS_DAILY,
} from './logic/economy.js';
import { lookupMeaning, wiktionaryUrl } from './logic/meaning.js';
import { createWortquiz } from './wortquiz.js';
import { createWortknacker } from './wortknacker.js';
import { createSchaetzma } from './schaetzma.js';
import { createFourGroups } from './fourgroups.js';
import { createWortsalat } from './wortsalat.js';
import { createBrueckenwort } from './brueckenwort.js';
import { createWortblitz } from './wortblitz.js';
import { createCleverRechnen } from './cleverrechnen.js';
import { createFarbecho } from './farbecho.js';
import { createKofferpacken } from './kofferpacken.js';
import { openTutorial, TUTORIALS } from './tutorial.js';

const $ = (id) => document.getElementById(id);
const LENGTHS = [4, 5];
const APP_URL = 'https://egneuss-stack.github.io/Wortleiter/';
const KEYS = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß'];
const STAGE_ICON = { leicht: '🌱', normal: '🌊', mittel: '🔥', schwer: '⚡' };

const data = { allowed: {}, puzzleGraph: {}, allowedGraph: {}, levels: null };
let progress = store.loadProgress();
let game = null; // { puzzle, ladder, selected, hints, gaveUp, done, replay, coined }
let currentView = 'hub';
let currentStage = null;
let currentGame = 'wl'; // 'wl' Wortleiter, 'wq' Wortquiz, 'wk' Wortknacker, 'sm' Schätz-ma, 'fg' 4 Groups
// Installieren: Der Browser meldet per beforeinstallprompt, dass die App installierbar ist
// (nicht in der bereits installierten App). Dann erscheint unten im Hub ein kleiner Knopf.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  const b = document.getElementById('btn-install');
  if (b) b.hidden = false;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  const b = document.getElementById('btn-install');
  if (b) b.hidden = true;
});

const GAME_TITLE = { wl: 'Wortleiter', wq: 'Wortquiz', wk: 'Wortknacker', sm: 'Schätz-ma', fg: '4 Groups', ws: 'Wortsalat', bw: 'Brückenwort', wb: 'Wortblitz', cr: 'Clever-Rechnen', fe: 'Farbecho', kp: 'Kofferpacken' };

// ---------- Daten ----------
async function loadJSON(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

async function loadData() {
  const jobs = [loadJSON('levels.json').then((l) => (data.levels = l))];
  for (const n of LENGTHS) {
    jobs.push(loadJSON(`words/allowed-${n}.json`).then((w) => (data.allowed[n] = new Set(w))));
    jobs.push(loadJSON(`words/puzzle-${n}.json`).then((w) => (data.puzzleGraph[n] = new WordGraph(w))));
  }
  jobs.push(loadJSON('words/allowed-6.json').then((w) => (data.allowed[6] = new Set(w))));
  await Promise.all(jobs);
}

function allowedGraph(n) {
  return (data.allowedGraph[n] ||= new WordGraph(data.allowed[n]));
}

const toPuzzle = (p, extra) => ({ v: 2, start: p.s, goal: p.g, optimum: p.o, solution: p.p, ...extra });
const levelCount = (stage) => data.levels.stages[stage].length;
const maxPoints = (stage) => levelCount(stage) * MEDALS.gold.points;

function medalStar(m, cls = '') {
  return m ? `<span class="medal-star medal-${m} ${cls}" title="${MEDALS[m].label}">★</span>` : '';
}

// ---------- Navigation ----------
const VIEWS = ['hub', 'wl', 'levels', 'game', 'stats', 'wq', 'wqgame', 'wk', 'wkgame', 'sm', 'smgame', 'fg', 'fggame', 'ws', 'wsgame', 'bw', 'bwgame', 'wb', 'wbgame', 'cr', 'crgame', 'fe', 'fegame', 'kp', 'kpgame'];
// Spiele mit eigenem Modul: Kürzel → Instanz (wird unten gefüllt)
const MODS = {};

function show(view, opts = {}) {
  currentView = view;
  if (opts.stage) currentStage = opts.stage;
  if (view === 'wl' || view === 'game' || view === 'stats') currentGame = 'wl';
  if (view === 'wq' || view === 'wqgame') currentGame = 'wq';
  if (view === 'wk' || view === 'wkgame') currentGame = 'wk';
  if (view === 'sm' || view === 'smgame') currentGame = 'sm';
  if (view === 'fg' || view === 'fggame') currentGame = 'fg';
  if (view === 'ws' || view === 'wsgame') currentGame = 'ws';
  if (view === 'bw' || view === 'bwgame') currentGame = 'bw';
  if (view === 'wb' || view === 'wbgame') currentGame = 'wb';
  if (view === 'cr' || view === 'crgame') currentGame = 'cr';
  if (view === 'fe' || view === 'fegame') currentGame = 'fe';
  if (view === 'kp' || view === 'kpgame') currentGame = 'kp';
  if (view !== 'wbgame') wb.pause();
  if (view !== 'fegame') fe.pause();
  if (view !== 'kpgame') kp.pause();
  for (const v of VIEWS) $(`view-${v}`).hidden = view !== v;
  $('btn-back').hidden = view === 'hub';
  $('app-title').textContent = view === 'hub' ? 'Spielekiste' : GAME_TITLE[currentGame];
  if (view === 'hub') renderHub();
  if (view === 'wl') { renderWortleiter(); firstVisit('wl'); }
  if (view === 'levels') {
    if (currentGame === 'wq') wq.renderLevels(currentStage);
    else if (MODS[currentGame]) MODS[currentGame].renderLevels(currentStage);
    else renderLevels();
  }
  if (view === 'stats') renderStats();
  if (view === 'wq') { wq.renderOverview(); firstVisit('wq'); }
  if (view === 'wk') { wk.renderOverview(); firstVisit('wk'); }
  if (view === 'sm') { sm.renderOverview(); firstVisit('sm'); }
  if (view === 'fg') { fg.renderOverview(); firstVisit('fg'); }
  if (view === 'ws') { ws.renderOverview(); firstVisit('ws'); }
  if (view === 'bw') { bw.renderOverview(); firstVisit('bw'); }
  if (view === 'wb') { wb.renderOverview(); firstVisit('wb'); }
  if (view === 'cr') { cr.renderOverview(); firstVisit('cr'); }
  if (view === 'fe') { fe.renderOverview(); firstVisit('fe'); }
  if (view === 'kp') { kp.renderOverview(); firstVisit('kp'); }
  window.scrollTo(0, 0);
}

function goBack() {
  if (currentView === 'game') {
    if (game?.puzzle.stage) return show('levels', { stage: game.puzzle.stage });
    return show('wl');
  }
  if (currentView === 'wqgame') return show('levels', { stage: wq.game?.stage || currentStage });
  if (currentView === 'wkgame') return show('levels', { stage: wk.game?.stage || currentStage });
  if (currentView === 'smgame') return show('levels', { stage: sm.game?.stage || currentStage });
  if (currentView === 'fggame') return show('levels', { stage: fg.game?.stage || currentStage });
  if (currentView === 'wsgame') return show('levels', { stage: ws.game?.stage || currentStage });
  if (currentView === 'bwgame') return show('levels', { stage: bw.game?.stage || currentStage });
  if (currentView === 'wbgame') return show('levels', { stage: wb.game?.stage || currentStage });
  if (currentView === 'crgame') return show('levels', { stage: cr.game?.stage || currentStage });
  if (currentView === 'fegame') return show('fe');
  if (currentView === 'kpgame') return show('kp');
  if (currentView === 'levels') return show(currentGame);
  show(currentView === 'stats' ? 'wl' : 'hub');
}

// ---------- Spielekiste ----------
function renderHub() {
  // Roter Punkt: in diesem Spiel läuft noch eine Runde
  const busy = (g) => !!g && !g.done;
  const dots = {
    wl: busy(progress.game) && progress.game.puzzle?.v === 2, wq: busy(progress.wqGame), wk: busy(progress.wkGame),
    sm: busy(progress.smGame), fg: busy(progress.fgGame), ws: busy(progress.wsGame), bw: busy(progress.bwGame),
    wb: busy(progress.wbGame), cr: busy(progress.crGame), fe: false, kp: false,
  };
  for (const [k, on] of Object.entries(dots)) $(`dot-${k}`).hidden = !on;
}

// ---------- Wortleiter-Übersicht ----------
function renderWortleiter() {
  const today = localDateString();
  const streak = store.currentStreak(progress, today);
  const res = progress.dailyResults[today];
  $('daily-info').innerHTML =
    (res ? `Heute: ${medalStar(res.medal)} ${MEDALS[res.medal].label} · ` : '') +
    `🔥 Serie: ${streak} ${streak === 1 ? 'Tag' : 'Tage'} · Rekord: ${progress.daily.bestStreak}`;
  $('btn-daily').textContent = res ? 'Nochmal' : 'Spielen';

  const box = $('stages');
  box.replaceChildren();
  for (const [key, d] of Object.entries(DIFFICULTIES)) {
    const results = progress.levels[key] || {};
    const solved = Object.keys(results).length;
    const pts = stagePoints(results);
    const max = maxPoints(key);
    const sub = d.ranges.map((r) => `${r.length} Bst., ${r.min}–${r.max} Züge${r.detour ? ' mit Umweg' : ''}`).join(' oder ');
    const card = document.createElement('button');
    card.className = `card level level-${key}`;
    card.dataset.stage = key;
    card.innerHTML = `
      <div class="grow">
        <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
        <p class="muted small">${sub}</p>
        <div class="progress"><div style="width:${Math.min(100, (pts / max) * 100)}%"></div></div>
        <p class="muted small">${solved}/${levelCount(key)} Level gelöst</p>
      </div>
      <div class="points"><strong>${pts}</strong><span>/${max} ⭐</span></div>`;
    box.append(card);
  }
  const n = store.loadReports().length;
  $('report-count').textContent = n ? `${n} Meldung${n === 1 ? '' : 'en'} gespeichert` : 'Keine Meldungen';
}

// ---------- Level-Liste ----------
function renderLevels() {
  const key = currentStage;
  const d = DIFFICULTIES[key];
  const results = progress.levels[key] || {};
  const pts = stagePoints(results);
  const counts = { platin: 0, gold: 0, silber: 0, bronze: 0 };
  for (const r of Object.values(results)) counts[r.medal]++;
  const head = $('stage-head');
  head.className = `card stage-head level-${key}`;
  head.innerHTML = `
    <div class="grow">
      <h2><span class="stage-icon">${STAGE_ICON[key]}</span> ${d.label}</h2>
      <p class="medal-counts">${['platin', 'gold', 'silber', 'bronze'].map((m) => `${medalStar(m)} ${counts[m]}`).join(' ')}</p>
    </div>
    <div class="points"><strong>${pts}</strong><span>/${maxPoints(key)} ⭐</span></div>`;

  const grid = $('level-grid');
  grid.replaceChildren();
  const firstOpen = data.levels.stages[key].findIndex((_, i) => !results[i + 1]);
  data.levels.stages[key].forEach((_, i) => {
    const n = i + 1;
    const r = results[n];
    const b = document.createElement('button');
    b.className = `level-tile level-${key}${r ? ` done medal-bg-${r.medal}` : ''}${i === firstOpen ? ' next' : ''}`;
    b.dataset.level = n;
    b.setAttribute('aria-label', `Level ${n}${r ? `, ${MEDALS[r.medal].label}` : ''}`);
    b.innerHTML = `<span class="num">${n}</span>${r ? medalStar(r.medal) : '<span class="medal-star empty">★</span>'}`;
    grid.append(b);
  });
  if (firstOpen > 10) grid.children[firstOpen]?.scrollIntoView({ block: 'center' });
  if (firstOpen === -1) {
    grid.insertAdjacentHTML('beforebegin', '');
    head.insertAdjacentHTML('beforeend', '<p class="all-done">🎉 Alle Level geschafft! Hol dir Gold oder Platin, um mehr Sterne zu sammeln.</p>');
  }
}

function playLevel(stage, level) {
  const list = data.levels.stages[stage];
  if (level < 1 || level > list.length) return show('levels', { stage });
  startGame(toPuzzle(list[level - 1], {
    id: `${stage}-${level}`, stage, level, difficulty: stage,
  }));
}

function playDaily() {
  const date = localDateString();
  const pool = data.levels.daily;
  const p = pool[dailyIndex(date, pool.length)];
  startGame(toPuzzle(p, { id: `daily-${date}`, difficulty: 'mittel', isDaily: true, dailyDate: date }));
}

// ---------- Spiel ----------
function startGame(puzzle, restore = null) {
  if (restore) {
    game = restore;
  } else {
    const replay = puzzle.isDaily ? !!progress.dailyResults[puzzle.dailyDate] : !!progress.levels[puzzle.stage]?.[puzzle.level];
    game = { puzzle, ladder: [puzzle.start], selected: null, hints: 0, gaveUp: false, done: false, replay, coined: [] };
  }
  if (game.selected == null) game.selected = firstDiff();
  persistGame();
  show('game');
  setMessage(game.replay && !restore ? 'Wiederholung: Münzen gibt es nur für eine bessere Medaille.' : '');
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

function gameTitle(p) {
  return p.isDaily ? 'Tagesrätsel' : `${DIFFICULTIES[p.stage].label} · Level ${p.level}`;
}

function renderGame() {
  const { puzzle, ladder } = game;
  const moves = ladder.length - 1;
  $('game-label').textContent = gameTitle(puzzle);
  $('game-label').className = `tag${puzzle.stage ? ` tag-${puzzle.stage}` : ''}`;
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
    if (!game.replay) {
      const earn = coinsForMove(prev, next, game.puzzle.goal, game.coined || []);
      if (earn.coins) {
        game.coined = [...(game.coined || []), ...earn.positions];
        progress.coins += earn.coins;
        updateCoins(earn.coins);
      }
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
  const { puzzle, coined, hints, replay } = game;
  startGame(puzzle);
  Object.assign(game, { coined, hints, replay });
  persistGame();
  renderGame();
}

function showHint() {
  const n = game.puzzle.goal.length;
  const h = strongHint(current(), game.puzzle.goal, data.puzzleGraph[n], allowedGraph(n));
  if (!h) return setMessage('Von hier gibt es keinen Weg – nimm einen Zug zurück.', 'error');
  const free = progress.tips > 0;
  const poor = !free && progress.coins < HINT_COST;
  openDialog(`
    <h2>Tipp nutzen?</h2>
    <p>Der Tipp verrät dir das <strong>komplette nächste Wort</strong> auf dem kürzesten Weg.</p>
    <p class="muted small">Mit Tipp gibt es höchstens ${medalStar('silber')} Silber.</p>
    <p class="muted">${free ? `Du hast ${progress.tips} Tipp${progress.tips > 1 ? 's' : ''} im Vorrat.` : `Kostet ${HINT_COST} 🪙 · Du hast ${progress.coins} 🪙.`}</p>
    ${poor ? `<p class="hint-poor">Dir fehlen noch ${HINT_COST - progress.coins} 🪙. Setz Buchstaben auf das Ziel, um Münzen zu sammeln.</p>` : ''}
    <div class="row"><button class="btn" value="no">Abbrechen</button>${poor ? '' : `<button class="btn primary" value="yes">${free ? 'Tipp einlösen' : `Für ${HINT_COST} 🪙 kaufen`}</button>`}</div>`,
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
    const left = h.remaining - 1;
    setMessage(`Tipp: ${upper(h.next)} – ändere Buchstabe ${h.index + 1} zu „${upper(h.letter)}“. ${left === 0 ? 'Dann bist du am Ziel!' : `Danach noch ${left} ${left === 1 ? 'Zug' : 'Züge'}.`}`);
    persistGame();
    renderGame();
  });
}

function giveUp() {
  openDialog(`
    <h2>Aufgeben?</h2>
    <p>Die Musterlösung wird angezeigt. Das Rätsel zählt nicht als gelöst${game.puzzle.isDaily ? ' und die Serie läuft nicht weiter' : ''}.</p>
    <div class="row"><button class="btn" value="no">Weiterspielen</button><button class="btn primary" value="yes">Aufgeben</button></div>`,
  (v) => {
    if (v !== 'yes') return;
    game.done = true;
    game.gaveUp = true;
    store.recordHistory(progress, historyEntry({ gaveUp: true }));
    persistGame();
    renderGame();
    resultDialog();
  });
}

function historyEntry(extra) {
  const p = game.puzzle;
  return { id: p.id, difficulty: p.isDaily ? 'mittel' : p.stage, daily: p.isDaily ? p.dailyDate : null, stage: p.stage || null, level: p.level || null, ...extra };
}

function finish() {
  game.done = true;
  const p = game.puzzle;
  const moves = game.ladder.length - 1;
  const m = medal(moves, p.optimum, game.hints);
  const previous = p.isDaily ? progress.dailyResults[p.dailyDate]?.medal || null : progress.levels[p.stage]?.[p.level]?.medal || null;
  const firstDaily = !!p.isDaily && progress.daily.lastSolved !== p.dailyDate;
  game.bonus = solveBonus(m, { firstDaily, previous });
  game.previous = previous;
  progress.coins += game.bonus.coins;
  store.recordSolve(progress, { stage: p.stage, level: p.level, moves, medal: m, daily: p.isDaily ? p.dailyDate : undefined });
  store.recordHistory(progress, historyEntry({ moves, optimum: p.optimum, medal: m, hints: game.hints }));
  persistGame();
  updateCoins(game.bonus.coins);
  setMessage('Geschafft!', 'success');
  renderGame();
  resultDialog(m);
}

function ladderHTML(words) {
  return `<ol class="mini">${words.map((w, i) => {
    const c = i ? changedIndex(words[i - 1], w) : -1;
    return `<li>${[...w].map((ch, j) => `<span class="${j === c ? 'changed' : ''}">${upper(ch)}</span>`).join('')}</li>`;
  }).join('')}</ol>`;
}

function resultDialog(m = null) {
  const { puzzle, ladder } = game;
  const moves = ladder.length - 1;
  const diff = moves - puzzle.optimum;
  const verdict = diff < 0 ? `${-diff} Zug${diff === -1 ? '' : 'e'} besser als das Optimum!` : diff === 0 ? 'perfekt!' : `+${diff}`;
  const head = game.gaveUp
    ? '<h2>Musterlösung</h2>'
    : `<h2>Geschafft!</h2>
       <div class="medal-big medal-${m}">★<span>${MEDALS[m].label}</span></div>
       ${game.previous && game.previous !== m ? `<p class="muted center">Bisher: ${medalStar(game.previous)} ${MEDALS[game.previous].label}</p>` : ''}
       <p>Deine Leiter: <strong>${moves}</strong> Züge · Optimum: <strong>${puzzle.optimum}</strong> – ${verdict}${game.hints ? ` · ${game.hints} Tipp${game.hints > 1 ? 's' : ''} (max. Silber)` : ''}</p>`;
  const bonus = !game.gaveUp && game.bonus?.coins
    ? `<p class="bonus">${game.bonus.items.map((b) => `<span class="chip gold">+${b.coins} 🪙 ${b.label}</span>`).join(' ')}</p>` : '';
  const streak = puzzle.isDaily && !game.gaveUp ? (() => { const n = store.currentStreak(progress, localDateString()); return `<p class="muted center">🔥 Serie: ${n} ${n === 1 ? 'Tag' : 'Tage'}</p>`; })() : '';
  const hasNext = puzzle.stage && puzzle.level < levelCount(puzzle.stage);
  openDialog(`
    ${head}${bonus}${streak}
    <div class="compare">
      ${game.gaveUp ? '' : `<div><h3>Deine</h3>${ladderHTML(ladder)}</div>`}
      <div><h3>Muster</h3>${ladderHTML(puzzle.solution)}</div>
    </div>
    <div class="row">
      <button class="btn" type="button" id="btn-share">📤 Teilen</button>
      <button class="btn" value="meanings">📖 Wörter</button>
    </div>
    <div class="row">
      <button class="btn" value="list">${puzzle.stage ? 'Level-Liste' : 'Übersicht'}</button>
      ${hasNext ? `<button class="btn primary" value="next">Level ${puzzle.level + 1} ›</button>` : ''}
    </div>`,
  (v) => {
    if (v === 'list') goBack();
    if (v === 'next') playLevel(puzzle.stage, puzzle.level + 1);
    if (v === 'meanings') meaningsDialog([...game.ladder, ...game.puzzle.solution], () => resultDialog(m));
  });
  $('btn-share').addEventListener('click', () => shareResult(m));
}

async function shareResult(m) {
  const { puzzle, ladder } = game;
  const title = puzzle.isDaily
    ? `Wortleiter · Tagesrätsel ${new Date(puzzle.dailyDate).toLocaleDateString('de-DE')}`
    : `Wortleiter · ${gameTitle(puzzle)}`;
  const text = shareText({
    title, moves: ladder.length - 1, optimum: puzzle.optimum, medal: m,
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

function meaningsDialog(list, back) {
  const words = [...new Set(list)];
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

// ---------- Münzen, Statistik ----------
function updateCoins(gain = 0) {
  $('coin-count').textContent = progress.coins;
  if (gain) {
    const b = $('btn-shop');
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
    b.dataset.gain = `+${gain}`;
  }
  const hb = $('btn-hint');
  if (hb) {
    hb.innerHTML = progress.tips > 0 ? `💡 Tipp <small>(${progress.tips})</small>` : `💡 Tipp <small>${HINT_COST}🪙</small>`;
    hb.classList.toggle('poor', progress.tips === 0 && progress.coins < HINT_COST);
  }
}

function coinsDialog() {
  openDialog(`
    <h2>🪙 ${progress.coins} Münzen</h2>
    <p class="muted small">Münzen gelten für alle Spiele der Spielekiste.</p>
    <ul class="coin-rules">
      <li><span class="chip gold">+1</span> für jeden Buchstaben, den du auf den richtigen Ziel-Buchstaben setzt (beim ersten Lösen)</li>
      <li><span class="chip gold">+${BONUS_PERFECT}</span> wenn du ein Level erstmals mit ${medalStar('gold')} Gold oder ${medalStar('platin')} Platin löst</li>
      <li><span class="chip gold">+${BONUS_DAILY}</span> für das Tagesrätsel</li>
      <li><span class="chip pink">−${HINT_COST}</span> für einen Tipp im Rätsel (verrät das nächste Wort)</li>
    </ul>
    <div class="row"><button class="btn primary" value="ok">Alles klar</button></div>`);
}

function renderStats() {
  const s = summarize(progress.history || []);
  const today = localDateString();
  const order = ['platin', 'gold', 'silber', 'bronze'];
  const max = Math.max(1, ...order.map((m) => s.medals[m]));
  const bar = (m) => `<div class="bar-row"><span>${medalStar(m)} ${MEDALS[m].label}</span><div class="bar"><div class="bar-${m}" style="width:${(s.medals[m] / max) * 100}%"></div></div><span>${s.medals[m]}</span></div>`;
  const rows = Object.entries(DIFFICULTIES).map(([k, d]) => {
    const r = progress.levels[k] || {};
    return `<tr><td>${STAGE_ICON[k]} ${d.label}</td><td>${Object.keys(r).length}/${levelCount(k)}</td><td>${stagePoints(r)}/${maxPoints(k)}</td></tr>`;
  }).join('');
  const recent = (progress.history || []).filter((h) => h.medal || h.gaveUp).slice(-10).reverse().map((h) => `
    <li><span>${h.daily ? `Tag ${new Date(h.daily).toLocaleDateString('de-DE')}` : `${DIFFICULTIES[h.stage]?.label || ''} · Level ${h.level}`}</span>
    <span>${h.gaveUp ? 'aufgegeben' : `${medalStar(h.medal)} ${h.moves}/${h.optimum}`}</span></li>`).join('');
  $('stats-body').innerHTML = `
    <section class="tiles">
      <div class="stat"><strong>${s.solved}</strong><span>gelöst</span></div>
      <div class="stat"><strong>${Math.round(s.perfectRate * 100)}%</strong><span>Gold+</span></div>
      <div class="stat"><strong>${store.currentStreak(progress, today)}</strong><span>Serie</span></div>
      <div class="stat"><strong>${progress.daily.bestStreak}</strong><span>Rekord</span></div>
    </section>
    <section class="card"><h2>Medaillen</h2>${order.map(bar).join('')}</section>
    <section class="card"><h2>Pro Stufe</h2>
      <table class="stat-table"><thead><tr><th></th><th>Level</th><th>Sterne</th></tr></thead><tbody>${rows}</tbody></table>
    </section>
    <section class="card"><h2>Zuletzt</h2>${recent ? `<ul class="recent">${recent}</ul>` : '<p class="muted">Noch keine Spiele.</p>'}</section>
    <section class="card"><p class="muted small">Gespielt: ${s.played} · Aufgegeben: ${s.gaveUp} · Münzen: ${progress.coins} 🪙</p></section>`;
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
      context: game ? `${game.puzzle.id}: ${game.puzzle.start}→${game.puzzle.goal}` : '',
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
    <div class="row"><button class="btn" value="copy">Kopieren</button><button class="btn primary" value="dl">Herunterladen</button><button class="btn ghost" value="close">Schließen</button></div>`,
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
  if (currentView === 'hub') return openTutorial({ openDialog, $ }, TUTORIALS.hub(), { title: 'Spielekiste' });
  const stage = currentGame === 'wk' ? (wk.game?.stage && currentView === 'wkgame' ? wk.game.stage : currentView === 'levels' ? currentStage : null) : null;
  openTutorial({ openDialog, $ }, TUTORIALS[currentGame](stage), { title: GAME_TITLE[currentGame] });
}

/** Beim ersten Öffnen eines Spiels die Anleitung zeigen. */
function firstVisit(gameKey) {
  progress.seenTut ||= {};
  if (progress.seenTut[gameKey]) return;
  progress.seenTut[gameKey] = true;
  store.saveProgress(progress);
  openTutorial({ openDialog, $ }, TUTORIALS[gameKey](), { title: GAME_TITLE[gameKey] });
}

// ---------- Tastatur ----------
function buildKeyboard(kb, onLetter) {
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
    if (ch) onLetter(ch);
  });
}

document.addEventListener('keydown', (e) => {
  if ($('dlg').open || e.target.tagName === 'INPUT') return;
  if (!$('view-wqgame').hidden) return wq.keydown(e);
  if (!$('view-wkgame').hidden) return wk.keydown(e);
  if (!$('view-smgame').hidden) return sm.keydown(e);
  if (!$('view-fggame').hidden) return fg.keydown(e);
  if (!$('view-wsgame').hidden) return ws.keydown(e);
  if (!$('view-bwgame').hidden) return bw.keydown(e);
  if (!$('view-wbgame').hidden) return wb.keydown(e);
  if (!$('view-crgame').hidden) return cr.keydown(e);
  if (!$('view-fegame').hidden) return fe.keydown(e);
  if (!$('view-kpgame').hidden) return kp.keydown(e);
  if (!game || $('view-game').hidden) return;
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
  buildKeyboard($('keyboard'), pressLetter);
  wq.wire();
  wk.wire();
  sm.wire();
  fg.wire();
  ws.wire();
  bw.wire();
  wb.wire();
  cr.wire();
  fe.wire();
  kp.wire();
  $('btn-open-kofferpacken').addEventListener('click', () => show('kp'));
  $('btn-open-cleverrechnen').addEventListener('click', () => show('cr'));
  $('btn-open-farbecho').addEventListener('click', () => show('fe'));
  $('btn-open-brueckenwort').addEventListener('click', () => show('bw'));
  $('btn-open-wortblitz').addEventListener('click', () => show('wb'));
  $('btn-open-wortsalat').addEventListener('click', () => show('ws'));
  $('btn-open-schaetzma').addEventListener('click', () => show('sm'));
  $('btn-open-fourgroups').addEventListener('click', () => show('fg'));
  $('btn-open-wortknacker').addEventListener('click', () => show('wk'));
  $('btn-open-wortquiz').addEventListener('click', () => show('wq'));
  $('btn-back').addEventListener('click', goBack);
  $('btn-help').addEventListener('click', helpDialog);
  $('btn-shop').addEventListener('click', coinsDialog);
  $('btn-open-wortleiter').addEventListener('click', () => show('wl'));
  $('btn-stats').addEventListener('click', () => show('stats'));
  $('btn-daily').addEventListener('click', playDaily);
  $('stages').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stage]');
    if (b) show('levels', { stage: b.dataset.stage });
  });
  $('level-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]');
    if (!b) return;
    const n = Number(b.dataset.level);
    if (currentGame === 'wq') wq.play(currentStage, n);
    else if (MODS[currentGame]) MODS[currentGame].play(currentStage, n);
    else playLevel(currentStage, n);
  });
  $('btn-undo').addEventListener('click', undo);
  $('btn-restart').addEventListener('click', restart);
  $('btn-hint').addEventListener('click', showHint);
  $('btn-giveup').addEventListener('click', giveUp);
  $('btn-report').addEventListener('click', reportDialog);
  $('btn-report-export').addEventListener('click', exportReports);
  $('btn-report-clear').addEventListener('click', () => {
    openDialog('<h2>Alle Meldungen löschen?</h2><div class="row"><button class="btn" value="no">Nein</button><button class="btn primary" value="yes">Löschen</button></div>',
      (v) => { if (v === 'yes') { store.clearReports(); renderWortleiter(); } });
  });
}

async function main() {
  wire();
  updateCoins();
  try {
    await Promise.all([loadData(), wq.load(), wk.load(), sm.load(), fg.load(), ws.load(), bw.load(), wb.load(), cr.load(), fe.load()]);
  } catch (err) {
    document.body.insertAdjacentHTML('beforeend', `<p class="message error">Daten konnten nicht geladen werden: ${err.message}</p>`);
    return;
  }
  const saved = progress.game;
  const savedWq = progress.wqGame;
  const savedWk = progress.wkGame;
  const savedSm = progress.smGame;
  const savedFg = progress.fgGame;
  const savedWs = progress.wsGame;
  const savedBw = progress.bwGame;
  const savedWb = progress.wbGame;
  const savedCr = progress.crGame;
  if (savedCr && !savedCr.done && (currentStage = savedCr.stage) && cr.resume(savedCr)) {
    // Clever-Rechnen-Aufgabe fortsetzen
  } else if (savedWb && !savedWb.done && (currentStage = savedWb.stage) && wb.resume(savedWb)) {
    // Wortblitz-Runde fortsetzen (pausiert)
  } else if (savedBw && !savedBw.done && (currentStage = savedBw.stage) && bw.resume(savedBw)) {
    // Brückenwort-Rätsel fortsetzen
  } else if (savedWs && !savedWs.done && (currentStage = savedWs.stage) && ws.resume(savedWs)) {
    // Wortsalat-Level fortsetzen
  } else if (savedFg && !savedFg.done && (currentStage = savedFg.stage) && fg.resume(savedFg)) {
    // 4-Groups-Rätsel fortsetzen
  } else if (savedSm && !savedSm.done && (currentStage = savedSm.stage) && sm.resume(savedSm)) {
    // Schätz-ma-Frage fortsetzen
  } else if (savedWk && !savedWk.done && (currentStage = savedWk.stage) && wk.resume(savedWk)) {
    // Wortknacker-Wort fortsetzen
  } else if (savedWq && !savedWq.done && (currentStage = savedWq.stage) && wq.resume(savedWq)) {
    // Wortquiz-Rätsel fortsetzen
  } else if (saved?.puzzle?.v === 2 && !saved.done && !(saved.puzzle.isDaily && saved.puzzle.dailyDate !== localDateString())) {
    if (saved.puzzle.stage) currentStage = saved.puzzle.stage;
    startGame(saved.puzzle, saved);
  } else {
    show('hub');
  }
  if (!progress.seenHelp2) {
    progress.seenHelp2 = true;
    store.saveProgress(progress);
    helpDialog();
  }
  if (installPrompt) $('btn-install').hidden = false;
  $('btn-install').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    installPrompt = null;
    $('btn-install').hidden = true;
  });
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch(() => {});
  }
}

const wq = createWortquiz({
  $, openDialog, store, meaningsDialog, buildKeyboard, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
  allowed: (n) => data.allowed[n] || new Set(),
});

const wk = createWortknacker({
  $, openDialog, store, meaningsDialog, buildKeyboard, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
  allowed: (n) => data.allowed[n] || new Set(),
});

const sm = createSchaetzma({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const fg = createFourGroups({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const ws = createWortsalat({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const bw = createBrueckenwort({
  $, openDialog, store, show, buildKeyboard,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const wb = createWortblitz({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const cr = createCleverRechnen({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const fe = createFarbecho({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

const kp = createKofferpacken({
  $, openDialog, store, show,
  updateCoins: (g) => updateCoins(g),
  progress: () => progress,
});

Object.assign(MODS, { wq, wk, sm, fg, ws, bw, wb, cr, fe, kp });

main();
