# Wortleiter

Deutsche Wortleiter als Offline-PWA (Vanilla JS, kein Backend).

## Struktur
- `public/js/logic/ladder.js`: reine Wortlogik (Zugprüfung, Graph mit Wildcard-Buckets, BFS, Tipp, Sterne)
- `public/js/logic/generator.js`: Rätsel-Generator, Schwierigkeitsstufen, Tagesrätsel-Seed
- `public/js/storage.js`: localStorage (Fortschritt, Serie, Meldungen), alles mit try/catch
- `public/js/app.js`: UI
- `scripts/`: Build der Wortlisten, Rätsel und des Service Workers
- `data/manual/`: Korrekturlisten (whitelist, blacklist, puzzle-blacklist)

## Befehle
    npm run fetch-words   # Rohquellen laden (braucht curl)
    npm run build         # Wortlisten (braucht hunspell-tools/unmunch) + Rätsel + sw.js
    npm test
    npm run serve         # http://localhost:8080

## Gemeldete Wörter einpflegen
In der App unter „Gemeldete Wörter → Exportieren“ den Text kopieren, die Wörter in
`data/manual/whitelist.txt` bzw. `blacklist.txt` übernehmen und dann `npm run build` ausführen.

## Lizenz
GPL-3.0-or-later. Wortdaten: igerman98 (Björn Jacke, GPL-2/3) und FrequencyWords/OpenSubtitles (Hermit Dave, CC BY-SA 4.0).
