# Spielekiste · Wortleiter

Spielesammlung als Offline-PWA (Vanilla JS, kein Backend). Erstes Spiel: deutsche Wortleiter.

## Level
- `public/levels.json`: 4 Stufen (Leicht, Normal, Mittel, Schwer) × 100 Level, steigend schwerer, plus 365 Tagesrätsel.
- Level sind **eingefroren**: `npm run build:levels` behält gültige Level und ersetzt nur Level, die durch Änderungen an den Wortlisten ungültig wurden.
- Pro Stufe kommt jedes Start-/Zielwort höchstens einmal vor, jedes Wortpaar insgesamt höchstens einmal.
- Medaillen: Platin (unter Optimum) 4, Gold (Optimum) 3, Silber (+1) 2, Bronze 1 Punkt; mit Tipp höchstens Silber.

## Struktur
- `public/js/logic/ladder.js`: reine Wortlogik (Zugprüfung, Graph mit Wildcard-Buckets, BFS, Tipp, Medaillen)
- `public/js/logic/generator.js`: Rätsel-Generator, Schwierigkeitsstufen, Sortierung, Tagesrätsel-Index
- `public/js/storage.js`: localStorage (Fortschritt, Serie, Meldungen), alles mit try/catch
- `public/js/app.js`: UI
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
