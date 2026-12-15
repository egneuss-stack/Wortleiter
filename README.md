# Spielekiste · Wortleiter

Spielesammlung als Offline-PWA (Vanilla JS, kein Backend). Spiele: Wortleiter, Wortquiz, Wortknacker, Schätz-ma, 4 Groups, Wortsalat, Brückenwort, Wortblitz, Clever-Rechnen, Farbecho und Kofferpacken. Die Startseite ist ein App-Raster (3 pro Reihe, roter Punkt = laufende Runde).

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

## Schätz-ma
- Fragen in `data/schaetzma/{leicht,mittel,schwer}.json` (je 40): `q` Frage, `a` Lösung (ganze Zahl), `u` Einheit, `hint` schräger Vergleich, `fact` Aha-Fakt.
- `npm run build:schaetz` prüft sie und schreibt `public/schaetzma.json`.
- Ein Versuch. Leicht/Mittel: Gold < 10 %, Silber ≤ 20 %, Bronze ≤ 50 % Abweichung. Schwer: Gold < 20 %, Silber ≤ 40 %, Bronze bis Faktor 2. Münzen 5/3/1, Tipp 5 🪙 (ohne Medaillen-Grenze).

## 4 Groups
- Rätsel in `data/4groups/{leicht,mittel,schwer}.json` (je 20): `g` = 4 × [Name, 4 Wörter], `alt` = Fallen-Wörter, die scheinbar auch in andere Gruppen (Index) passen.
- `npm run build:groups` prüft 16 verschiedene Wörter, keine doppelten Gruppen und mit `alt` **genau eine** mögliche Aufteilung; schreibt `public/fourgroups.json`.
- Unbegrenzte Versuche, Hinweis „3 von 4“. 7 🪙 beim ersten Lösen; Tipp (3 🪙) verrät einen Gruppennamen; Aufgeben zeigt die Lösung ohne Münzen.

## Wortsalat
- Gesuchte Wörter: handverlesene Nomen in `data/wortsalat/nomen.txt`.
- `npm run build:salat` erzeugt `public/wortsalat.json` (je Stufe 50 Level, fester Zufalls-Seed): Wabenraster Leicht 3×4 / Mittel 4×5 / Schwer 5×6 / Mega 6×9 mit 4 / 6 / 8 / 12 gesuchten Wörtern (Mega: nicht schwerer, nur größer, Wörter mit 4–7 Buchstaben), die sich **überkreuzen** (gemeinsame Waben mit gleichem Buchstaben); freie Waben bekommen Füllbuchstaben. Buchstaben werden beim Finden nicht verbraucht. Bonuswort ist jedes gültige Wort aus `public/words/allowed-3…8.json` (auch gebeugte Formen) + Nomenliste, das sich im Raster wischen lässt. Die Level-Auswahl (Verwerfen zu wortreicher Raster) nutzt weiter nur die Grundformen, damit bestehende Level unverändert bleiben.
- Medaille nach Tipps (0 Gold, 1 Silber, sonst Bronze); +1 🪙 je selbst gefundenem Wort, +3 bei Gold, Bonuswörter +1 (max. 5 pro Level). Tipps: Anfangsbuchstabe 10 🪙, Wort 25 🪙.


## Brückenwort
- Rätsel von Hand in `data/brueckenwort/{leicht,mittel,schwer}.txt` (je 40), Format `links | Lösung | rechts | Alternativen`; `(n)` markiert Fugen-Buchstaben (Sonne(n) | blume(n) | topf).
- `npm run build:bruecke` prüft Längen (Leicht 3–5, Mittel 4–6, Schwer 3–8), doppelte Lösungen und dass Alternativen gleich lang sind (die Kästchen geben die Länge vor), und schreibt `public/brueckenwort.json`.
- Unbegrenzt raten; Medaille nach Tipps (0 Gold, 1 Silber, sonst Bronze). Buchstabe aufdecken 5 🪙, Lösung zeigen 20 🪙 (Bronze, keine Münzen). +3 🪙 beim ersten Lösen, +2 bei Gold. Meldungen (Typ `bruecke`) erscheinen im Export.

## Wortblitz
- `npm run build:blitz` erzeugt `public/wortblitz.json`: je Stufe 30 Level aus den Buchstaben eines Nomens aus `data/wortsalat/nomen.txt` (Leicht 6 Buchstaben/120 s, Mittel 7/90 s, Schwer 8/75 s). Gültig ist jedes Wort aus `allowed-3…8` (Liste pro Level vorberechnet).
- Punkte 3=1, 4=2, 5=4, 6=6, ab 7=10, +5 für ein Wort aus allen Buchstaben. Medaillengrenzen: 20/40/60 % der Punkte, die mit häufigen Wörtern (Grundformen) möglich sind, mit Obergrenzen je Stufe – erste Schätzung, nach Praxis nachjustieren.
- Münzen nach Medaille (1/3/5), beim Wiederholen nur die Differenz. Gespeichert wird die beste Runde (Punkte, Medaille, Wörter) – auf dem Startbildschirm und klein auf der Level-Kachel. Die Uhr startet erst mit ▶ Starten und pausiert beim Verlassen der App (Buchstaben verdeckt).
- Nach der Runde nur die Anzahl der übrigen Wörter. „👁 Alle Lösungen zeigen“ deckt alle Wörter auf und sperrt das Level dauerhaft (Medaille bleibt). Nach Rundenende sind die Knöpfe 1,5 s gesperrt.

## Clever-Rechnen
- `npm run build:rechnen` erzeugt `public/rechnen.json`: je Stufe 40 Aufgaben. Leicht: 6 Zahlen 1–10, Ziel 10–99. Mittel: 5 kleine + 1 große (25/50/75/100), Ziel 100–499. Schwer: 4 kleine + 1 Quadratzahl (16…81), Ziel 100–999, mit x² und √.
- Jede Zielzahl ist per vollständiger Suche (`solveAll`) als exakt erreichbar geprüft; gespeichert wird ein kürzester Weg als Formel (Punkt vor Strich, minimale Klammern) und als Schritte. Schwer: Die Zielzahl ist mit + − × ÷ allein **nicht** erreichbar, x²/√ werden also gebraucht. (Mit 6 Zahlen wäre praktisch jede Zahl auch ohne erreichbar – deshalb 5.)
- Nur natürliche Zahlen (kein Ergebnis ≤ 0, Division nur glatt, Zwischenergebnisse ≤ 10 000). Gold = genau, Silber ≤ 5 daneben, Bronze ≤ 10. Tipp (5 🪙) zeigt den ersten Schritt, dann höchstens Silber. Münzen 1/3/5, beim Wiederholen die Differenz.

## Farbecho
- Merkspiel: Folge nachtippen, +1 Feld pro Runde, etwas schneller. Leicht 4 / Mittel 6 / Schwer 9 Felder, eigener Rekord je Stufe; +1 🪙 je Feld über dem alten Rekord. Medaillen Leicht 5/8/12, Mittel 4/7/10, Schwer 4/6/9.
- Töne per WebAudio (🔊/🔇 gespeichert), Symbole auf den Feldern für Farbenblinde. Beim Verlassen pausiert die Runde und zeigt die Folge danach erneut.

## Kofferpacken
- „Ich packe meinen Koffer“: App und Spieler packen abwechselnd ein Teil ein; vorher wird der ganze Koffer in Reihenfolge angetippt. Das neue Teil der App ist 2 s zu sehen (Sprechblase + Kachel leuchtet), optional vorgelesen (Web Speech, nur mit deutscher Stimme).
- Gegenstände in `logic/koffer.js`: Leicht 12, Mittel 20, Schwer 30 (mit ähnlichen Teilen: Schuhe, Brillen, Taschen). Jedes Teil nur einmal. Punkte = Teile im Koffer nach dem letzten eigenen Zug; Rekord je Stufe, +1 🪙 je Teil darüber. Medaillen Leicht 5/8/10, Mittel 6/9/13, Schwer 5/8/11.

## Struktur
- `public/js/logic/ladder.js`: reine Wortlogik (Zugprüfung, Graph mit Wildcard-Buckets, BFS, Tipp, Medaillen)
- `public/js/logic/generator.js`: Rätsel-Generator, Schwierigkeitsstufen, Sortierung, Tagesrätsel-Index
- `public/js/storage.js`: localStorage (Fortschritt, Serie, Meldungen), alles mit try/catch
- `public/js/app.js`: UI (Spielekiste, Wortleiter)
- `public/js/wortquiz.js` + `logic/quiz.js`: Wortquiz
- `public/js/wortknacker.js` + `logic/knacker.js`: Wortknacker
- `public/js/schaetzma.js` + `logic/schaetz.js`: Schätz-ma
- `public/js/fourgroups.js` + `logic/groups.js`: 4 Groups
- `public/js/wortsalat.js` + `logic/salat.js`: Wortsalat
- `public/js/brueckenwort.js`, `wortblitz.js`, `cleverrechnen.js`, `farbecho.js`, `kofferpacken.js` + `logic/bruecke.js`, `blitz.js`, `rechnen.js`, `echo.js`, `koffer.js`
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
