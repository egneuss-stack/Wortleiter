# Spielekiste · Wortleiter

Spielesammlung als Offline-PWA (Vanilla JS, kein Backend). Spiele: Wortleiter, Wortquiz und Wortknacker.

## Level
- `public/levels.json`: 4 Stufen (Leicht, Normal, Mittel, Schwer) × 100 Level, steigend schwerer, plus 365 Tagesrätsel.
- Level sind **eingefroren**: `npm run build:levels` behält gültige Level und ersetzt nur Level, die durch Änderungen an den Wortlisten ungültig wurden.
- Pro Stufe kommt jedes Start-/Zielwort höchstens einmal vor, jedes Wortpaar insgesamt höchstens einmal.
- Medaillen: Platin (unter Optimum) 4, Gold (Optimum) 3, Silber (+1) 2, Bronze 1 Punkt; mit Tipp höchstens Silber.

## Wortquiz
- Rätsel stehen in `data/wortquiz/{einfach,mittel,schwer}.json` als `[start, [wort, hinweis], …]` (eigene Hinweistexte).
- `npm run build:quiz` prüft jede Kette (genau ein Buchstabe pro Schritt, Wort in der Wortliste, nichts doppelt) und schreibt `public/quiz.json`.
- `node scripts/check-quiz.mjs data/wortquiz/mittel.json` zeigt zu jedem Schritt die verwechselbaren Nachbarwörter – zum Prüfen auf mehrdeutige Hinweise.
- Tipps: Stelle 10 🪙, Wort 25 🪙 (nach gekaufter Stelle 15 🪙). +1 🪙 pro Wort, +3 🪙 ohne Tipp – nur beim ersten Lösen.

## Wortknacker
- Lösungswörter in `data/wortknacker/woerter.json` (Leicht 4, Normal 5, Schwer 6 Buchstaben, je 40).
- `npm run build:knacker` prüft sie und schreibt `public/knacker.json`.
- Färbung: erst grün (richtige Stelle), dann gelb nur so oft, wie der Buchstabe noch im Wort übrig ist.
- Unbegrenzte Versuche: Gold bis 4 (Leicht: bis 3), Silber bis 6, Bronze ab 7; Tipp (20 🪙) → höchstens Silber. Erstes Ergebnis zählt endgültig.

## Struktur
- `public/js/logic/ladder.js`: reine Wortlogik (Zugprüfung, Graph mit Wildcard-Buckets, BFS, Tipp, Medaillen)
- `public/js/logic/generator.js`: Rätsel-Generator, Schwierigkeitsstufen, Sortierung, Tagesrätsel-Index
- `public/js/storage.js`: localStorage (Fortschritt, Serie, Meldungen), alles mit try/catch
- `public/js/app.js`: UI (Spielekiste, Wortleiter)
- `public/js/wortquiz.js` + `logic/quiz.js`: Wortquiz
- `public/js/wortknacker.js` + `logic/knacker.js`: Wortknacker
- `public/js/tutorial.js`: Anleitungen zum Durchblättern (?-Knopf, beim ersten Öffnen eines Spiels automatisch)
- `public/js/logic/economy.js`: Münzen, Bonus, Teilen-Text, Statistik
- `scripts/`: Build der Wortlisten, Level (`generate-levels.mjs`) und des Service Workers
- `data/manual/`: Korrekturlisten (whitelist, blacklist, puzzle-blacklist)

## Befehle
    npm run fetch-words   # Rohquellen laden (braucht curl)
    npm run build         # Wortlisten (braucht hunspell-tools/unmunch) + Level + sw.js
    npm test
    npm run serve         # http://localhost:8080

## Gemeldete Wörter einpflegen
In der App unter „Gemeldete Wörter → Exportieren“ den Text kopieren, die Wörter in
`data/manual/whitelist.txt` bzw. `blacklist.txt` übernehmen und dann `npm run build` ausführen.

## Lizenz
GPL-3.0-or-later. Wortdaten: igerman98 (Björn Jacke, GPL-2/3) und FrequencyWords/OpenSubtitles (Hermit Dave, CC BY-SA 4.0).
