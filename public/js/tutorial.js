// Blätterbare Spielanleitungen. Jede Seite: Bild (Beispiel-Kästchen), Titel, Text.
import { HINT_COST } from './logic/economy.js';
import { QUIZ_HINT_POSITION, QUIZ_HINT_WORD, QUIZ_BONUS_CLEAN } from './logic/quiz.js';
import { KNACKER_HINT_COST, KNACKER_COINS, KNACKER_STAGES, SILVER_MAX } from './logic/knacker.js';
import { SCHAETZ_COINS, SCHAETZ_HINT_COST } from './logic/schaetz.js';
import { GROUP_COINS, GROUP_HINT_COST } from './logic/groups.js';
import { BRUECKE_HINT_LETTER, BRUECKE_HINT_SOLVE, BRUECKE_COINS, BRUECKE_GOLD_BONUS } from './logic/bruecke.js';
import { BLITZ_STAGES, BLITZ_COINS, BLITZ_FULL_BONUS } from './logic/blitz.js';
import { RECHNEN_COINS, RECHNEN_HINT_COST, RECHNEN_SILBER, RECHNEN_BRONZE } from './logic/rechnen.js';
import { ECHO_STAGES } from './logic/echo.js';
import { KOFFER_STAGES } from './logic/koffer.js';
import { SALAT_HINT_FIRST, SALAT_HINT_WORD, SALAT_BONUS_GOLD, SALAT_BONUS_MAX } from './logic/salat.js';

const UP = (ch) => (ch === 'ß' ? 'ẞ' : ch.toUpperCase());

/**
 * Eine Reihe Beispiel-Kästchen. `marks` hat pro Buchstabe ein Zeichen:
 * g grün · y gelb · x grau · c geändert · m passt · s ausgewählt · p Stelle markiert · e leer · . normal
 * Großes Zeichen (G, Y, C …) = mit kleiner Animation hervorgehoben.
 */
export function demoRow(word, marks = '', label = '') {
  const cls = { g: 'wk-green', y: 'wk-yellow', x: 'wk-grey', c: 'changed', m: 'match', s: 'selected', p: 'target-pos', e: 'blank' };
  const tiles = [...word].map((ch, i) => {
    const m = marks[i] || '.';
    const c = cls[m.toLowerCase()] || '';
    const pop = m !== m.toLowerCase() ? ' pop' : '';
    return `<span class="tile demo-tile ${c}${pop}" style="--d:${i}">${ch === '_' ? '' : UP(ch)}</span>`;
  }).join('');
  return `<div class="demo-row">${label ? `<span class="demo-label">${label}</span>` : ''}${tiles}</div>`;
}

/** Beispiel-Karten für 4 Groups: marks pro Karte, s = ausgewählt. */
function demoCards(words, marks) {
  return `<div class="demo-cards">${words.map((w, i) => `<span class="fg-card${marks[i] === 's' ? ' selected' : ''}">${w}</span>`).join('')}</div>`;
}

const hexes = (letters, marks = '') => `<div class="demo-hexes">${[...letters].map((ch, i) => `<span class="${{ s: 'sel', f: 'found', h: 'hint' }[marks[i]] || ''}">${ch}</span>`).join('')}</div>`;

const clue = (t) => `<div class="demo-clue">${t}</div>`;
const arrow = '<div class="demo-arrow">↓</div>';
const medal = (m, t) => `<div class="demo-medal"><span class="medal-star medal-${m}">★</span><span>${t}</span></div>`;

export const TUTORIALS = {
  hub: () => [
    { icon: '🎲', title: 'Willkommen in der Spielekiste', html: '<p>Kleine Rätsel für zwischendurch – offline, werbefrei und kostenlos.</p>',
      visual: '<div class="demo-games"><span>🪜<b>Wortleiter</b></span><span>🧩<b>Wortquiz</b></span><span>🔐<b>Wortknacker</b></span><span>🤔<b>Schätz-ma</b></span><span>🗂️<b>4 Groups</b></span><span>🥗<b>Wortsalat</b></span><span>🌉<b>Brückenwort</b></span><span>⚡<b>Wortblitz</b></span><span>🧮<b>Clever-Rechnen</b></span><span>🎨<b>Farbecho</b></span><span>🧳<b>Kofferpacken</b></span></div>' },
    { icon: '🪙', title: 'Münzen für alle Spiele', html: '<p>Beim Lösen sammelst du Münzen. Sie gelten in <strong>jedem</strong> Spiel – zum Beispiel für Tipps, wenn du festhängst.</p><p class="muted small">Tippe oben auf die Münzen, um zu sehen, wofür es welche gibt.</p>',
      visual: '<div class="demo-coin">🪙 <b>+5</b></div>' },
    { icon: '⭐', title: 'Sterne sammeln', html: '<p>Jedes Spiel hat Stufen mit vielen Rätseln. Für gelöste Rätsel gibt es Sterne oder Häkchen – je besser, desto mehr.</p>',
      visual: `<div class="demo-medals">${medal('gold', 'Gold')}${medal('silber', 'Silber')}${medal('bronze', 'Bronze')}</div>` },
    { icon: '📱', title: 'Alles bleibt bei dir', html: '<p>Dein Fortschritt wird nur auf diesem Gerät gespeichert. Du kannst jederzeit aufhören und später weitermachen.</p><p class="muted small">Das <strong>?</strong> oben erklärt dir jedes Spiel Schritt für Schritt.</p>',
      visual: '<div class="demo-coin">💾</div>' },
  ],

  wl: () => [
    { icon: '🪜', title: 'Vom Start zum Ziel', html: '<p>Verwandle das <strong>Startwort</strong> Schritt für Schritt in das <strong>Zielwort</strong>.</p>',
      visual: demoRow('kalt', '....', 'Start') + arrow + demoRow('held', 'mmmm', 'Ziel') },
    { icon: '✏️', title: 'Ein Buchstabe pro Zug', html: '<p>Pro Zug änderst du <strong>genau einen</strong> Buchstaben. Nichts hinzufügen, nichts wegnehmen, nichts umstellen.</p>',
      visual: demoRow('kalt') + arrow + demoRow('halt', 'C...') + arrow + demoRow('hall', '...C') },
    { icon: '📖', title: 'Nur echte Wörter', html: '<p>Jedes Zwischenwort muss ein deutsches Wort sein – auch gebeugte Formen wie HUNDE oder GING zählen.</p><p class="muted small">Ä, Ö, Ü und ß sind eigene Buchstaben.</p>',
      visual: demoRow('hall') + arrow + demoRow('hell', '.C..') + '<p class="demo-ok">✓ HELL ist ein Wort</p>' },
    { icon: '👆', title: 'So tippst du', html: '<p>Tippe auf den Buchstaben, den du ändern willst, und dann auf der Tastatur den neuen.</p>',
      visual: demoRow('hell', '...S') + '<div class="demo-keys"><span>B</span><span>K</span><span class="hl">D</span><span>M</span></div>' + arrow + demoRow('held', '...C') },
    { icon: '🎨', title: 'Die Farben', html: '<p>So siehst du sofort, wie weit du bist:</p>',
      visual: `<div class="demo-legend"><div>${demoRow('h', 'm')}<span>Buchstabe passt schon zum Ziel</span></div><div>${demoRow('a', 'c')}<span>In diesem Zug geändert</span></div></div>` + demoRow('hall', 'mc..') },
    { icon: '🏅', title: 'Medaillen', html: '<p>Das <strong>Optimum</strong> ist der kürzeste bekannte Weg.</p>',
      visual: `<div class="demo-medals col">${medal('platin', 'Platin – weniger Züge als das Optimum (4 ⭐)')}${medal('gold', 'Gold – genau das Optimum (3 ⭐)')}${medal('silber', 'Silber – 1 Zug mehr (2 ⭐)')}${medal('bronze', 'Bronze – sonst (1 ⭐)')}</div>` },
    { icon: '💡', title: 'Tipps und Münzen', html: `<p>+1 🪙 für jeden Buchstaben, den du auf den richtigen Ziel-Buchstaben setzt.</p><p>Hängst du fest, zeigt ein Tipp für <strong>${HINT_COST} 🪙</strong> das nächste Wort – dann gibt es höchstens Silber.</p>`,
      visual: '<div class="demo-coin">💡 <b>' + HINT_COST + ' 🪙</b></div>' },
    { icon: '📅', title: 'Tagesrätsel und Level', html: '<p>Jeden Tag gibt es ein neues <strong>Tagesrätsel</strong> – löse es täglich für eine Serie 🔥.</p><p>Dazu kommen 4 Stufen mit je 100 Level, alle frei spielbar.</p>',
      visual: '<div class="demo-coin">🔥 <b>7</b></div>' },
  ],

  wq: () => [
    { icon: '🧩', title: 'Wortquiz', html: '<p>Eine Wortkette mit Hinweisen: Jede Lösung ist ein neues Wort, das sich vom vorherigen in <strong>genau einem</strong> Buchstaben unterscheidet.</p>',
      visual: demoRow('hund', '....', 'Start') },
    { icon: '💬', title: 'Hinweis lösen', html: '<p>Über der Tastatur steht ein Hinweis – ein Rätsel, eine Redewendung oder ein Lückentext.</p>',
      visual: demoRow('hund') + clue('Ein Ball ist …') + demoRow('rund', 'C...') },
    { icon: '🔗', title: 'Kette weiterbauen', html: '<p>Das gelöste Wort ist der Start für den nächsten Hinweis. So geht es weiter bis zum Ende der Kette.</p>',
      visual: demoRow('rund') + clue('Damit isst und sprichst du') + demoRow('mund', 'C...') },
    { icon: '📍', title: 'Welche Stelle?', html: '<p>Auf <strong>Einfach</strong> ist die Stelle markiert, die sich ändert. Auf Mittel und Schwer musst du sie selbst finden.</p>',
      visual: demoRow('mund', '.p..') + clue('Er leuchtet nachts am Himmel') + demoRow('mond', '.C..') },
    { icon: '🔁', title: 'Unbegrenzt raten', html: '<p>Falsche Versuche kosten nichts. Die Meldung verrät, ob es gar kein Wort war oder nur nicht zum Hinweis passt.</p>',
      visual: '<p class="demo-bad">Gültiges Wort – passt aber nicht zum Hinweis.</p>' },
    { icon: '💡', title: 'Tipps', html: `<p>📍 <strong>Stelle zeigen</strong> für ${QUIZ_HINT_POSITION} 🪙</p><p>💡 <strong>Wort aufdecken</strong> für ${QUIZ_HINT_WORD} 🪙 – nach gekaufter Stelle nur noch ${QUIZ_HINT_WORD - QUIZ_HINT_POSITION} 🪙.</p>`, visual: '' },
    { icon: '⭐', title: 'Sterne und Münzen', html: `<p>Jedes gelöste Rätsel gibt einen goldenen Stern.</p><p>+1 🪙 pro Wort und +${QUIZ_BONUS_CLEAN} 🪙 für ein Rätsel ohne Tipp – beim ersten Lösen.</p>`,
      visual: `<div class="demo-medals">${medal('gold', 'Geschafft!')}</div>` },
  ],

  wk: (stage) => {
    const gold = stage ? KNACKER_STAGES[stage].gold : null;
    return [
      { icon: '🔐', title: 'Wortknacker', html: '<p>Errate das geheime Wort. Die leeren Kästchen zeigen, wie viele Buchstaben es hat.</p>',
        visual: demoRow('____', 'eeee') },
      { icon: '⌨️', title: 'Wort raten', html: '<p>Tippe ein beliebiges gültiges Wort und drücke <strong>✓ Prüfen</strong>. Ungültige Wörter zählen nicht als Versuch.</p>',
        visual: demoRow('hund', '....') },
      { icon: '🎨', title: 'Die Farben', html: `<div class="demo-legend"><div>${demoRow('h', 'g')}<span>richtig und an der richtigen Stelle</span></div><div>${demoRow('u', 'y')}<span>kommt vor, aber woanders</span></div><div>${demoRow('n', 'x')}<span>kommt nicht vor</span></div></div>`,
        visual: demoRow('hund', 'GYXX') + '<p class="muted small center">Lösung: HAUS</p>' },
      { icon: '✌️', title: 'Doppelte Buchstaben', html: '<p>Ein Buchstabe wird nur so oft markiert, wie er im Wort vorkommt. WAND hat nur ein N – also ist nur eines grün.</p>',
        visual: demoRow('wann', 'gggX') + '<p class="muted small center">Lösung: WAND</p>' },
      { icon: '📌', title: 'Grün bleibt stehen', html: '<p>Gefundene grüne Buchstaben stehen in der nächsten Reihe schon fest drin. Du füllst nur noch die Lücken.</p>',
        visual: demoRow('hund', 'gyxx') + demoRow('h___', 'Geee') },
      { icon: '🏅', title: 'Medaillen', html: `<p>Du hast unbegrenzt viele Versuche – je weniger, desto besser.${gold ? '' : ' Auf Leicht gibt es Gold nur bis 3 Versuche.'}</p>`,
        visual: `<div class="demo-medals col">${medal('gold', `Gold – bis ${gold ?? 4} Versuche (+${KNACKER_COINS.gold} 🪙)`)}${medal('silber', `Silber – bis ${SILVER_MAX} Versuche (+${KNACKER_COINS.silber} 🪙)`)}${medal('bronze', `Bronze – ab ${SILVER_MAX + 1} Versuchen (+${KNACKER_COINS.bronze} 🪙)`)}</div>` },
      { icon: '💡', title: 'Tipp und Aufgeben', html: `<p>Für <strong>${KNACKER_HINT_COST} 🪙</strong> wird ein fehlender Buchstabe grün aufgedeckt – dann höchstens Silber.</p><p>Wer aufgibt, sieht das Wort, bekommt aber <strong>keinen Stern</strong>. Das erste Ergebnis zählt endgültig.</p>`,
        visual: demoRow('hau_', 'gggE') },
    ];
  },
  sm: () => [
    { icon: '🤔', title: 'Schätz-ma', html: '<p>Hier geht es um verrückte Zahlen und Fakten. Niemand muss es genau wissen – <strong>schätzen</strong> reicht!</p>',
      visual: '<div class="demo-q">Wie hoch ist der Eiffelturm?</div>' },
    { icon: '🔢', title: 'Zahl eintippen', html: '<p>Tippe deine Schätzung auf dem Zahlenblock ein. Die Einheit steht schon daneben. Mit <strong>000</strong> geht es bei großen Zahlen schneller.</p>',
      visual: '<div class="demo-num">300 <small>m</small></div><div class="demo-keys"><span>7</span><span>8</span><span>9</span><span class="hl">000</span></div>' },
    { icon: '🎯', title: 'Nur ein Versuch', html: '<p>Mit <strong>✓ Schätzen</strong> ist dein Tipp endgültig. Danach siehst du die richtige Zahl – und einen Aha-Fakt dazu.</p>',
      visual: '<div class="demo-compare"><span>Richtig <b>330 m</b></span><span>Dein Tipp <b>300 m</b></span></div><p class="muted small center">9,1 % daneben</p>' },
    { icon: '🏅', title: 'Medaillen', html: '<p>Je näher dran, desto besser:</p>',
      visual: `<div class="demo-medals col">${medal('gold', `Gold – unter 10 % daneben (+${SCHAETZ_COINS.gold} 🪙)`)}${medal('silber', `Silber – bis 20 % (+${SCHAETZ_COINS.silber} 🪙)`)}${medal('bronze', `Bronze – bis 50 % (+${SCHAETZ_COINS.bronze} 🪙)`)}</div><p class="muted small center">Weiter weg: keine Medaille</p>` },
    { icon: '⚡', title: 'Schwer ist fairer', html: '<p>Auf <strong>Schwer</strong> geht es um riesige Zahlen. Darum gilt: Gold unter 20 %, Silber bis 40 %, Bronze, solange du höchstens um den <strong>Faktor 2</strong> daneben liegst.</p>',
      visual: '<div class="demo-num">20 <small>Billiarden</small></div>' },
    { icon: '💡', title: 'Der schräge Tipp', html: `<p>Für <strong>${SCHAETZ_HINT_COST} 🪙</strong> bekommst du einen Vergleich, der beim Schätzen hilft. Die Medaille bleibt trotzdem drin.</p>`,
      visual: '<div class="demo-clue">Etwa dreieinhalb Fußballfelder – hochkant übereinander.</div>' },
  ],

  fg: () => [
    { icon: '🗂️', title: '4 Groups', html: '<p>16 Wörter liegen auf dem Tisch. Sie bilden <strong>vier Gruppen à vier</strong> – jede mit einem gemeinsamen Thema.</p>',
      visual: demoCards(['SEGEL', 'WIND', 'BLAU', 'KNOTEN', 'ROSE', 'TULPE', 'NELKE', 'LILIE'], '') },
    { icon: '👆', title: 'Vier antippen', html: '<p>Tippe die vier Wörter an, die deiner Meinung nach zusammengehören, und drücke <strong>✓ Prüfen</strong>.</p>',
      visual: demoCards(['SEGEL', 'WIND', 'BLAU', 'KNOTEN', 'ROSE', 'TULPE', 'NELKE', 'LILIE'], 'ssss') },
    { icon: '✅', title: 'Richtig!', html: '<p>Stimmt die Gruppe, werden die Karten grün und verschwinden. Oben steht dann, welches Thema es war.</p>',
      visual: '<div class="fg-bar demo-bar"><strong>Rund ums Meer</strong><span>SEGEL · WIND · BLAU · KNOTEN</span></div>' },
    { icon: '🤏', title: 'Knapp daneben', html: '<p>Falsch geraten kostet nichts. Sind 3 von 4 richtig, sagen wir dir das.</p><p class="muted small">Achtung: Manche Wörter passen scheinbar in mehrere Gruppen – die Lösung ist aber immer eindeutig.</p>',
      visual: '<p class="demo-bad">Knapp! 3 von 4 sind richtig.</p>' },
    { icon: '📶', title: 'Drei Stufen', html: '<p><strong>Leicht:</strong> klare Kategorien.<br><strong>Mittel:</strong> ein bisschen nachdenken.<br><strong>Schwer:</strong> um die Ecke gedacht – oft mit Wortspielen.</p>', visual: '' },
    { icon: '🪙', title: 'Münzen und Tipps', html: `<p>Jedes gelöste Rätsel bringt <strong>${GROUP_COINS} 🪙</strong> – egal wie viele Versuche du brauchst.</p><p>Für ${GROUP_HINT_COST} 🪙 verrät ein Tipp den Namen einer offenen Gruppe. Wer aufgibt, sieht die Lösung, bekommt aber keine Münzen.</p>`,
      visual: '<div class="demo-coin">🪙 <b>+' + GROUP_COINS + '</b></div>' },
  ],
  ws: () => [
    { icon: '🥗', title: 'Wortsalat', html: '<p>Im Wabenfeld stecken mehrere Wörter, die sich <strong>überkreuzen</strong> – ein Buchstabe kann zu mehreren Wörtern gehören. Manche Buchstaben gehören zu gar keinem.</p><p class="muted small">Oben siehst du, wie viele Wörter gesucht werden.</p>',
      visual: hexes('HUNDBAUM') },
    { icon: '👉', title: 'Wischen', html: '<p>Wische mit dem Finger von Buchstabe zu Buchstabe – immer nur zu <strong>direkten Nachbarn</strong>. Beim Loslassen wird das Wort geprüft.</p><p class="muted small">Zurückwischen nimmt den letzten Buchstaben wieder weg.</p>',
      visual: hexes('HUND', 'ssss') + '<p class="demo-ok">HUND</p>' },
    { icon: '👆', title: 'Oder tippen', html: '<p>Lieber tippen? Tippe die Buchstaben nacheinander an und drücke <strong>✓ Prüfen</strong>. ✕ Leeren fängt neu an.</p>', visual: hexes('BAUM', 'ss') },
    { icon: '🎨', title: 'Gefunden!', html: '<p>Ein gefundenes Wort erscheint oben in der Liste und leuchtet kurz im Feld auf. Die Buchstaben bleiben frei – du kannst sie gleich für das nächste Wort nutzen.</p>',
      visual: hexes('HUNDBAUM', 'ffff') },
    { icon: '⭐', title: 'Bonuswörter', html: `<p>Findest du ein anderes echtes Wort, ist das ein <strong>Bonuswort</strong>: +1 🪙 (bis ${SALAT_BONUS_MAX} pro Level). </p>`, visual: '<p class="demo-ok">⭐ Bonuswort BAU +1 🪙</p>' },
    { icon: '💡', title: 'Tipps', html: `<p>💡 <strong>Anfang</strong> für ${SALAT_HINT_FIRST} 🪙: Der erste Buchstabe eines Wortes leuchtet auf.</p><p>🔍 <strong>Wort</strong> für ${SALAT_HINT_WORD} 🪙: Ein ganzes Wort wird aufgedeckt.</p>`, visual: hexes('BAUM', 'h') },
    { icon: '🏅', title: 'Medaillen und Münzen', html: `<p>+1 🪙 für jedes selbst gefundene Wort, +${SALAT_BONUS_GOLD} 🪙 extra für Gold – beim ersten Lösen.</p>`,
      visual: `<div class="demo-medals col">${medal('gold', 'Gold – ohne Tipp')}${medal('silber', 'Silber – mit 1 Tipp')}${medal('bronze', 'Bronze – mit mehr Tipps')}</div>` },
  ],
  bw: () => [
    { icon: '🌉', title: 'Brückenwort', html: '<p>Gesucht ist das Wort in der Mitte. Es bildet mit dem Wort davor <strong>und</strong> mit dem Wort danach je ein zusammengesetztes Wort.</p>',
      visual: '<div class="demo-bridge"><b>HAUS</b> + ' + demoRow('___', 'eee') + ' + <b>SCHLOSS</b></div>' },
    { icon: '✅', title: 'Gelöst!', html: '<p>HAUS + <strong>TÜR</strong> = Haustür, <strong>TÜR</strong> + SCHLOSS = Türschloss.</p><p class="muted small">Die Kästchen zeigen, wie viele Buchstaben das Wort hat.</p>',
      visual: demoRow('tür', 'GGG') },
    { icon: '🔗', title: 'Fugen-Buchstaben', html: '<p>Manchmal kommt beim Zusammensetzen ein Buchstabe dazu: Sonne<strong>n</strong>blume. Den musst du nicht eintippen – nur das Wort selbst.</p>',
      visual: '<div class="demo-bridge"><b>SONNE</b> + ' + demoRow('blume', '') + ' + <b>TOPF</b></div>' },
    { icon: '🤔', title: 'Auch richtig', html: '<p>Passt ein anderes Wort genauso, zählt es auch. Fehlt dir eine Lösung, die passen müsste? Über <strong>⚑ Melden</strong> kannst du sie vorschlagen.</p>' },
    { icon: '💡', title: 'Tipps', html: `<p>💡 <strong>Buchstabe</strong> für ${BRUECKE_HINT_LETTER} 🪙 deckt einen Buchstaben auf.</p><p>🔍 <strong>Lösung</strong> für ${BRUECKE_HINT_SOLVE} 🪙 löst das Rätsel auf – dann Bronze ohne Münzen.</p>`, visual: demoRow('t__', 'Gee') },
    { icon: '🏅', title: 'Medaillen und Münzen', html: `<p>Raten kostet nichts – probier ruhig! +${BRUECKE_COINS} 🪙 beim ersten Lösen, +${BRUECKE_GOLD_BONUS} 🪙 extra für Gold.</p>`,
      visual: `<div class="demo-medals col">${medal('gold', 'Gold – ohne Tipp')}${medal('silber', 'Silber – mit 1 Tipp')}${medal('bronze', 'Bronze – mehr Tipps')}</div>` },
  ],
  wb: () => [
    { icon: '⚡', title: 'Wortblitz', html: `<p>Bilde aus den Buchstaben <strong>so viele Wörter wie möglich</strong> – bevor die Zeit abläuft. Jeder Buchstabe darf pro Wort einmal benutzt werden.</p><p class="muted small">Leicht ${BLITZ_STAGES.leicht.letters} Buchstaben · Mittel ${BLITZ_STAGES.mittel.letters} · Schwer ${BLITZ_STAGES.schwer.letters}</p>`,
      visual: '<div class="demo-wb"><span>H</span><span>A</span><span>N</span><span>T</span><span>E</span><span>L</span></div>' },
    { icon: '👆', title: 'Tippen und prüfen', html: '<p>Tippe die Buchstaben nacheinander an und drücke <strong>✓ Prüfen</strong>. ⌫ nimmt den letzten zurück, 🔀 mischt neu.</p><p class="muted small">Es zählt jedes echte Wort ab 3 Buchstaben – auch Mehrzahl und Verbformen.</p>',
      visual: '<div class="demo-wb"><span class="used">H</span><span class="used">A</span><span>N</span><span>T</span><span>E</span><span class="used">L</span></div><p class="demo-ok">HAL… → HALT</p>' },
    { icon: '🔢', title: 'Punkte', html: `<p>Lange Wörter lohnen sich: 3 Buchstaben = 1, 4 = 2, 5 = 4, 6 = 6, ab 7 = 10 Punkte.</p><p>⚡ <strong>Volltreffer:</strong> Ein Wort aus allen Buchstaben bringt +${BLITZ_FULL_BONUS} extra.</p>`,
      visual: '<p class="demo-ok">⚡ Volltreffer! HANTEL +11</p>' },
    { icon: '🏅', title: 'Medaillen', html: `<p>Für Bronze, Silber und Gold brauchst du eine bestimmte Punktzahl – sie steht während der Runde oben. Münzen: Bronze ${BLITZ_COINS.bronze}, Silber ${BLITZ_COINS.silber}, Gold ${BLITZ_COINS.gold} 🪙.</p><p class="muted small">Du kannst jedes Level so oft spielen, wie du willst. Bei einer besseren Medaille gibt es die Differenz an Münzen.</p>`,
      visual: `<div class="demo-medals col">${medal('gold', 'Gold')}${medal('silber', 'Silber')}${medal('bronze', 'Bronze')}</div>` },
    { icon: '⏸', title: 'Pause', html: '<p>Die Uhr startet erst mit <strong>▶ Starten</strong>. Verlässt du die App, hält sie an – die Buchstaben werden so lange verdeckt.</p><p>Nach der Runde siehst du nur, <strong>wie viele</strong> Wörter es noch gibt. Mit 👁 <strong>Alle Lösungen zeigen</strong> siehst du sie alle – danach ist das Level aber nicht mehr spielbar.</p>' },
  ],
  cr: () => [
    { icon: '🧮', title: 'Clever-Rechnen', html: '<p>Triff die <strong>Zielzahl</strong> mit den gegebenen Zahlen. Jede Zahl darfst du <strong>höchstens einmal</strong> benutzen – du musst aber nicht alle nehmen.</p><p class="muted small">Jede Aufgabe ist genau lösbar.</p>',
      visual: '<div class="demo-cr"><b>Ziel 178</b><div><span>7</span><span>25</span><span>3</span><span>2</span><span>9</span><span>1</span></div></div>' },
    { icon: '👆', title: 'So rechnest du', html: '<p>Tippe eine Zahl, dann <strong>+ − × ÷</strong>, dann die zweite Zahl. Das Ergebnis wird eine neue Zahl, mit der du weiterrechnen kannst. ↶ nimmt einen Schritt zurück.</p>',
      visual: '<div class="demo-cr"><div><span class="sel">7</span><span>×</span><span>25</span></div><p class="demo-ok">7 × 25 = 175</p></div>' },
    { icon: '🔢', title: 'Nur ganze Zahlen', html: '<p>Es gibt keine Brüche und nichts unter 1: Minus nur, wenn das Ergebnis größer als 0 ist, Geteilt nur, wenn es glatt aufgeht.</p><p>Bei <strong>Schwer</strong> gibt es zusätzlich <strong>x²</strong> und <strong>√</strong> – tippe eine Zahl an und dann x² oder √.</p>',
      visual: '<p class="demo-ok">√36 = 6 · 7² = 49</p>' },
    { icon: '✅', title: 'Punkt vor Strich', html: '<p>Triffst du genau, siehst du deinen Weg als Formel – Punkt vor Strich, Klammern nur wo nötig.</p>',
      visual: '<p class="demo-ok">7 × 25 + 3 = 178<br>(7 + 3) × 25 = 250</p>' },
    { icon: '🏅', title: 'Medaillen', html: `<p>Genau getroffen: Gold. Nicht genau? Mit <strong>✓ Abgeben</strong> zählt dein nächstes Ergebnis: bis ${RECHNEN_SILBER} daneben Silber, bis ${RECHNEN_BRONZE} Bronze.</p><p>💡 <strong>Tipp</strong> für ${RECHNEN_HINT_COST} 🪙 zeigt den ersten Schritt – dann höchstens Silber.</p><p class="muted small">Münzen: Bronze ${RECHNEN_COINS.bronze}, Silber ${RECHNEN_COINS.silber}, Gold ${RECHNEN_COINS.gold} 🪙. Nochmal spielen geht immer – bei Verbesserung gibt es die Differenz.</p>`,
      visual: `<div class="demo-medals col">${medal('gold', 'Gold – genau')}${medal('silber', `Silber – bis ${RECHNEN_SILBER} daneben`)}${medal('bronze', `Bronze – bis ${RECHNEN_BRONZE} daneben`)}</div>` },
  ],
  fe: () => [
    { icon: '🎨', title: 'Farbecho', html: '<p>Die Felder leuchten nacheinander auf. Tippe sie danach in <strong>derselben Reihenfolge</strong> nach.</p>',
      visual: '<div class="demo-fe"><span style="--c:#ef4444" class="lit">●</span><span style="--c:#3b82f6">▲</span><span style="--c:#22c55e">■</span><span style="--c:#facc15" class="lit">◆</span></div>' },
    { icon: '📈', title: 'Immer länger', html: '<p>Jede Runde kommt ein Feld dazu – und es wird ein bisschen schneller. Beim ersten Fehler ist Schluss. Deine Punkte: die längste Folge, die du geschafft hast.</p>' },
    { icon: '🔊', title: 'Töne', html: '<p>Jedes Feld hat einen eigenen Ton – das hilft beim Merken. Mit 🔊 / 🔇 schaltest du sie an oder aus.</p><p class="muted small">Die Symbole auf den Feldern helfen, wenn Farben schwer zu unterscheiden sind.</p>' },
    { icon: '🏅', title: 'Rekorde und Münzen', html: `<p>Jede Stufe hat ihren eigenen Rekord. Für jedes Feld über deinem alten Rekord gibt es +1 🪙.</p><p class="muted small">Leicht ${ECHO_STAGES.leicht.fields} Felder · Mittel ${ECHO_STAGES.mittel.fields} · Schwer ${ECHO_STAGES.schwer.fields}</p>`,
      visual: `<div class="demo-medals col">${['gold', 'silber', 'bronze'].map((m) => medal(m, `Leicht ab ${ECHO_STAGES.leicht.medals[m]} Feldern`)).join('')}</div>` },
  ],
  kp: () => [
    { icon: '🧳', title: 'Kofferpacken', html: '<p>„Ich packe meinen Koffer und nehme mit …“ – du und die App packt <strong>abwechselnd</strong> ein Teil ein.</p><p>Die App fängt an. Ihr neues Teil siehst du nur kurz – merk es dir!</p>',
      visual: '<div class="demo-kp"><span>👕</span><span>🧦</span><span>🧸</span><span class="q">?</span></div>' },
    { icon: '🔁', title: 'Erst wiederholen …', html: '<p>Bevor du etwas einpackst, tippst du den <strong>ganzen Koffer</strong> in der richtigen Reihenfolge an – vom ersten bis zum letzten Teil.</p>',
      visual: '<p class="demo-ok">👕 → 🧦 → 🧸 ✓</p>' },
    { icon: '➕', title: '… dann einpacken', html: '<p>Danach packst du selbst ein neues Teil dazu. Dann wiederholt die App alles und legt wieder eins drauf.</p><p class="muted small">Jedes Teil passt nur einmal in den Koffer.</p>' },
    { icon: '🏅', title: 'Rekorde und Münzen', html: `<p>Beim ersten Fehler ist Schluss. Deine Punkte: wie viele Teile im Koffer sind. Für jedes Teil über deinem alten Rekord gibt es +1 🪙.</p><p class="muted small">Leicht ${KOFFER_STAGES.leicht.items} Gegenstände · Mittel ${KOFFER_STAGES.mittel.items} · Schwer ${KOFFER_STAGES.schwer.items} (mit ähnlichen Teilen). 🔊 liest vor, was die App einpackt.</p>`,
      visual: `<div class="demo-medals col">${['gold', 'silber', 'bronze'].map((m) => medal(m, `Leicht ab ${KOFFER_STAGES.leicht.medals[m]} Teilen`)).join('')}</div>` },
  ],
};

/**
 * Öffnet eine Anleitung zum Durchblättern im gemeinsamen Dialog.
 * @param {{openDialog: Function, $: Function}} ctx
 */
export function openTutorial(ctx, pages, { title = '', onDone } = {}) {
  let i = 0;
  let dir = 1;
  ctx.openDialog('<div class="tut" id="tut"></div>', () => onDone?.());
  const box = ctx.$('tut');

  function render() {
    const p = pages[i];
    const last = i === pages.length - 1;
    box.innerHTML = `
      <div class="tut-top">${title ? `<span class="tut-game">${title}</span>` : '<span></span>'}<button type="button" class="tut-skip" data-act="close">${last ? '' : 'Überspringen'}</button></div>
      <div class="tut-page ${dir > 0 ? 'in-right' : 'in-left'}">
        <div class="tut-icon">${p.icon}</div>
        <h2>${p.title}</h2>
        ${p.visual ? `<div class="tut-visual">${p.visual}</div>` : ''}
        <div class="tut-text">${p.html}</div>
      </div>
      <div class="tut-dots">${pages.map((_, k) => `<button type="button" class="tut-dot${k === i ? ' on' : ''}" data-go="${k}" aria-label="Seite ${k + 1}"></button>`).join('')}</div>
      <div class="row tut-nav">
        <button type="button" class="btn" data-act="prev" ${i === 0 ? 'disabled' : ''}>‹ Zurück</button>
        <button type="button" class="btn primary" data-act="${last ? 'close' : 'next'}">${last ? 'Los geht’s!' : 'Weiter ›'}</button>
      </div>`;
  }

  function go(n) {
    if (n < 0 || n >= pages.length || n === i) return;
    dir = n > i ? 1 : -1;
    i = n;
    render();
  }

  box.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-go]');
    if (!t) return;
    if (t.dataset.go) return go(Number(t.dataset.go));
    if (t.dataset.act === 'next') go(i + 1);
    if (t.dataset.act === 'prev') go(i - 1);
    if (t.dataset.act === 'close') ctx.$('dlg').close('ok');
  });
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(i + 1);
    if (e.key === 'ArrowLeft') go(i - 1);
  });
  render();
}
