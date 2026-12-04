#!/usr/bin/env node
// Baut die Wortlisten für Wortleiter.
//
// Quellen (in data/raw, per `npm run fetch-words` geladen):
//   index.dic / index.aff  – igerman98 (hunspell de_DE), GPL-2/3, Björn Jacke
//   de_full.txt            – hermitdave/FrequencyWords (OpenSubtitles 2018), CC BY-SA 4.0
//
// Ausgabe (public/words):
//   allowed-<n>.json  – alle gültigen Wörter der Länge n (Zugprüfung)
//   puzzle-<n>.json   – häufige Wörter der Länge n (Musterlösung)
//   base-<n>.json     – Teilmenge von puzzle: Grundformen (nur Start/Ziel)
//   meta.json         – Zahlen + Quellen/Lizenzen
//
// Eigennamen-Erkennung: Im Deutschen sind Nomen großgeschrieben, daher reicht
// Großschreibung nicht. Hunspell-Einträge, die nur das Genitiv-Flag S oder gar
// kein Flag tragen (Anna/S, Klaus, Lkw/S), sind fast ausnahmslos Namen oder
// Abkürzungen. Einträge mit Plural-/Kasus-/Kompositions-Flags (Hund/EPSTm,
// Zebra/Sm) gelten als Nomen. Restfehler (z. B. Orte wie Iran/Sm) werden über
// data/manual/blacklist.txt entfernt, fehlende Wörter über whitelist.txt ergänzt.

import { readFileSync, writeFileSync, mkdtempSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data/raw');
const MANUAL = join(ROOT, 'data/manual');
const OUT = join(ROOT, 'public/words');

export const MIN_LEN = 3;
export const MAX_LEN = 8;
// Mindesthäufigkeit (Vorkommen in OpenSubtitles) für die Rätsel-Liste, je Länge.
const PUZZLE_MIN_COUNT = { 3: 1000, 4: 300, 5: 200, 6: 200, 7: 150, 8: 100 };

const VALID = /^[a-zäöüß]+$/;
const BARE_FORBIDDEN_FLAGS = new Set(['h', 'o', 'd']); // NEEDAFFIX, ONLYINCOMPOUND, FORBIDDEN
const PROPER_FLAGS_ONLY = new Set(['S']); // nur Genitiv-s → Name/Abkürzung

function readList(file) {
  if (!existsSync(file)) return new Set();
  return new Set(
    readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.replace(/#.*/, '').trim().toLowerCase())
      .filter(Boolean),
  );
}

function parseDic(text) {
  const lines = text.split('\n').slice(1);
  const entries = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || raw.startsWith('\t') || line.startsWith('#')) continue;
    const slash = line.indexOf('/');
    const word = slash === -1 ? line : line.slice(0, slash);
    const flags = slash === -1 ? '' : line.slice(slash + 1).split(/\s/)[0];
    entries.push({ word, flags, raw: line });
  }
  return entries;
}

export function classify({ word, flags }) {
  if (!/^[A-Za-zÄÖÜäöüß]+$/.test(word)) return 'skip';
  const first = word[0];
  const rest = word.slice(1);
  if (rest !== rest.toLowerCase()) return 'skip'; // USA, iPhone, McDonald
  if (first === first.toLowerCase()) return 'lower';
  const f = [...flags];
  if (f.every((c) => PROPER_FLAGS_ONLY.has(c))) return 'proper';
  return 'noun';
}

function expand(entries, aff) {
  const dir = mkdtempSync(join(tmpdir(), 'wl-'));
  const dic = join(dir, 'x.dic');
  writeFileSync(dic, `${entries.length}\n${entries.map((e) => e.raw).join('\n')}\n`);
  const out = execFileSync('unmunch', [dic, aff], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
  const bareForbidden = new Set(entries.filter((e) => [...e.flags].some((c) => BARE_FORBIDDEN_FLAGS.has(c))).map((e) => e.word));
  const forms = new Set();
  for (const f of out.split('\n')) {
    if (!f || bareForbidden.has(f)) continue;
    const w = f.toLowerCase();
    if (w.length >= MIN_LEN && w.length <= MAX_LEN && VALID.test(w)) forms.add(w);
  }
  return forms;
}

function loadFrequencies(file) {
  const freq = new Map();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [w, c] = line.split(' ');
    if (!w) continue;
    const word = w.toLowerCase();
    if (word.length < MIN_LEN || word.length > MAX_LEN || !VALID.test(word)) continue;
    freq.set(word, (freq.get(word) || 0) + Number(c));
  }
  return freq;
}

function main() {
  const aff = join(RAW, 'index.aff');
  const entries = parseDic(readFileSync(join(RAW, 'index.dic'), 'utf8'));
  const groups = { lower: [], noun: [], proper: [], skip: [] };
  for (const e of entries) groups[classify(e)].push(e);

  // Grundformen = Wörterbuch-Stämme selbst (Infinitive, Singular, Positiv).
  const baseForms = new Set(
    [...groups.lower, ...groups.noun]
      .filter((e) => ![...e.flags].some((c) => BARE_FORBIDDEN_FLAGS.has(c)))
      .map((e) => e.word.toLowerCase()),
  );
  const lowerForms = expand(groups.lower, aff);
  const nounForms = expand(groups.noun, aff);
  const properForms = expand(groups.proper, aff);

  const blacklist = readList(join(MANUAL, 'blacklist.txt')); // komplett verboten
  const puzzleBlock = readList(join(MANUAL, 'puzzle-blacklist.txt')); // erlaubt, aber nie im Rätsel
  const whitelist = readList(join(MANUAL, 'whitelist.txt')); // fehlende gültige Wörter

  const allowed = new Set([...lowerForms, ...nounForms, ...whitelist]);
  for (const w of blacklist) allowed.delete(w);
  // Ein Wort, das nur als Eigenname existiert, ist nicht erlaubt. Formen, die
  // auch als normales Wort vorkommen (z. B. "rose"), bleiben erhalten.
  const properOnly = [...properForms].filter((w) => !allowed.has(w));

  const freq = loadFrequencies(join(RAW, 'de_full.txt'));
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

  const meta = { generated: new Date().toISOString(), lengths: {}, sources: [
    { name: 'igerman98 (hunspell de_DE)', license: 'GPL-2.0 or GPL-3.0', author: 'Björn Jacke' },
    { name: 'FrequencyWords (OpenSubtitles 2018)', license: 'CC BY-SA 4.0', author: 'Hermit Dave' },
  ] };

  for (let n = MIN_LEN; n <= MAX_LEN; n++) {
    const all = [...allowed].filter((w) => w.length === n).sort((a, b) => a.localeCompare(b, 'de'));
    const puzzle = all
      .filter((w) => (freq.get(w) || 0) >= PUZZLE_MIN_COUNT[n] && !puzzleBlock.has(w))
      .sort((a, b) => freq.get(b) - freq.get(a));
    writeFileSync(join(OUT, `allowed-${n}.json`), JSON.stringify(all));
    puzzle.sort((a, b) => a.localeCompare(b, 'de'));
    const base = puzzle.filter((w) => baseForms.has(w));
    writeFileSync(join(OUT, `puzzle-${n}.json`), JSON.stringify(puzzle));
    writeFileSync(join(OUT, `base-${n}.json`), JSON.stringify(base));
    meta.lengths[n] = { allowed: all.length, puzzle: puzzle.length, base: base.length };
  }
  writeFileSync(join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));
  writeFileSync(join(ROOT, 'data/excluded-proper.txt'), properOnly.sort().join('\n') + '\n');

  console.log('Einträge:', Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])));
  console.log('Längen:', meta.lengths);
  console.log('Als Eigenname ausgeschlossen (3–8 Bst.):', properOnly.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
