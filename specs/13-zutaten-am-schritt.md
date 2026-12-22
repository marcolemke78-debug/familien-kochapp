# 13 — Zutaten am Arbeitsschritt

**Status:** ✅ Fertig (von Marco live getestet, 22.12.2026)

## Ziel

Als kochende Person möchte ich über jedem Arbeitsschritt klein sehen, welche Zutaten in welcher Menge ich dafür brauche, damit ich am Handy nicht ständig zur Zutatenliste hochscrollen muss. Ändere ich die Portionen, rechnet sich auch die Zubereitung um.

## Abhängigkeiten

- Spec 02: Portionen-Regler und Küchen-Rundung
- Spec 05/10: TM6-, Heißluft- und Kombi-Schritte
- Spec 04: Claude-Anbindung (ADR-003)
- Spec 06: Allergie-Markierungen

## Entscheidungen (mit Marco, 22.12.2026)

- **Zuordnung durch Claude, einmal je Rezept und Version**, danach gespeichert. Ein reiner Wortabgleich fand live nur 438 von 509 Zutaten („alle übrigen Zutaten“).
- **Geteilte Zutaten:** Teilmenge mit Anteil, z. B. „75 g Zorbeln (½)“. Ohne klare Aufteilung im Text: „150 g Zorbeln (gesamt)“.
- **Gilt für alle Versionen:** Original, TM6, Heißluft, Kombi.
- **Mengen im Schritttext** werden mit umgerechnet, Zeiten, Temperaturen, Stufen und Maße nicht.
- **Auslöser:** Die Rezeptseite stößt die Zuordnung an, wenn keine passende gespeichert ist. So sind Import, Bearbeiten und Umrechnen ohne Sonderfall abgedeckt, und Speichern wird nie langsamer oder scheitert daran.
- **Fingerabdruck** aus Zutaten und Schritten: Passt er nicht mehr, wird die alte Zuordnung nicht angezeigt. Lieber keine Menge als eine falsche.

## Out of Scope

- Zuordnung von Hand korrigieren
- Garzeiten oder Einstellungen an die Portionen anpassen
- Ausgeschriebene Zahlen allgemein umrechnen (Ausnahme siehe Debrief: Gläser, Schalen und Ähnliches)
- Kochmodus (ein Schritt pro Bildschirm)

## Edge Cases

- Rezept geändert → alte Zuordnung ausgeblendet, neue wird geholt. Nur das Foto geändert → keine Kosten.
- KI-Fehler, Budget leer, kein Netz → Schritte bleiben normal lesbar, kleiner Hinweis mit „Nochmal versuchen“
- KI nennt unbekannte Zutaten oder Anteile über 100 % → verworfen bzw. „(gesamt)“
- „je 2 EL“, „pro Portion“ → bleibt fest, weil die Anzahl der Portionen mitwächst
- Teilmengen werden gerundet und ergeben zusammen wieder die Menge der Zutatenliste
- Zutat ohne passenden Schritt → steht unter den Schritten, damit nichts vergessen wird
- Allergie-Treffer → Warnzeichen auch am Schritt; an Claude gehen nur die Original-Zutaten, nie Profil oder Ersatz

## Akzeptanzkriterien

- [x] Migration `0012_step_ingredients.sql` (nur `CREATE TABLE`), lokal und live, Backup vorher
- [x] Zutaten mit Menge über jedem Schritt in allen vier Versionen
- [x] Portionen-Regler ändert Zutaten am Schritt und Mengen im Text
- [x] Logik per TDD, nur erfundene Begriffe
- [x] Alle vorhandenen Live-Rezepte zugeordnet
- [x] 375 px ohne Überlauf

## Validation

- Schema, UI, API (`rules/verification.md`), iPhone-Blick durch Marco

## Relevante Rules / Skills

- `rules/design-system.md`, `rules/code-conventions.md`, `superpowers:test-driven-development`

## Debrief

- **Live:** Backup vor der Migration, 47 Rezepte in 50 Versionen zugeordnet, 62 Cent, 28 Sekunden mit 6 parallelen Anfragen. 1 von 544 Zutaten ohne Schritt (ohne Mengenangabe).
- **Geprüft:** 375/768/1280 px ohne Überlauf (headless), Portionen-Regler lokal und live, alle Live-Seiten ohne fehlende Zuordnung. Eine Zuordnung von Hand korrigiert (Aufteilung stand im Text, die KI hatte „gesamt“ gewählt).
- **Grenzen:** Einzahl/Mehrzahl wird nicht angepasst („2 Plimmzwiebel“), wie in der Zutatenliste.
- **Nachtrag (Marco):** „Auf zwei Gläser verteilen“ geht mit den Portionen mit (`scaleVessels`), aber nur, wenn die Zahl genau der Portionenzahl des Rezepts entspricht. Schüsseln bleiben, darin wird gemischt.
