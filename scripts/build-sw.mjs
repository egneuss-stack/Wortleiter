#!/usr/bin/env node
// Erzeugt public/sw.js mit Precache-Liste und Inhalts-Hash als Version.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
// Nur was die App lädt: Wortlisten für 4 und 5 Buchstaben, dazu allowed-6 für Wortknacker.
// Die 7-/8-Listen braucht nur der Wortsalat-Generator (Bonuswörter stehen fertig in wortsalat.json).
const SKIP = [/^sw\.js$/, /^words\/.*-3\.json$/, /^words\/(puzzle|base)-6\.json$/, /^words\/.*-[78]\.json$/, /^words\/meta\.json$/];

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [relative(PUB, p).split('\\').join('/')];
  });
}

const files = walk(PUB).filter((f) => !SKIP.some((r) => r.test(f))).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(PUB, f)));
const assets = ['./', ...files.map((f) => `./${f}`)];
const sw = readFileSync(join(ROOT, 'scripts/sw-template.js'), 'utf8')
  .replace('__VERSION__', hash.digest('hex').slice(0, 12))
  .replace('__ASSETS__', JSON.stringify(assets, null, 2));
writeFileSync(join(PUB, 'sw.js'), sw);
console.log(`sw.js: ${assets.length} Dateien im Precache`);
