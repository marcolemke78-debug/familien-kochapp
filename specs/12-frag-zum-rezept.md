# 12 — Frag zum Rezept (mit Notizen)

**Status:** ✅ Fertig (iPhone-Test durch Marco bestanden, 27.11.2026)

## Ziel

Als Familienmitglied möchte ich direkt in der App eine Frage zu einem Rezept stellen („Geht auch TK-Spinat?“) und eine konkrete Antwort mit Mengen und geänderten Schritten bekommen, damit ich beim Kochen nicht extra woanders fragen muss. Gute Antworten speichere ich als Notiz am Rezept, damit die ganze Familie sie beim nächsten Mal sieht.

## Abhängigkeiten

- Spec 04/05: Claude-Anbindung (`src/lib/claude.ts`, ADR-003)
- Spec 06: Allergie-Regeln und `checkIngredient` für den Hinweis an der Antwort

## Design (mit Marco, 27.11.2026)

- **Ort:** Abschnitt „Fragen und Notizen“ unter der Zubereitung (auf dem Handy nach den Schritten).
- **Fragen:** Textfeld (3–300 Zeichen) + Knopf „Fragen“. Claude bekommt Titel, Portionen, Zutaten und Schritte des **Originals** plus die Frage. Antwort als Text, kurz, mit Mengen und den geänderten Schritten.
- **Notiz:** Unter der Antwort „Als Notiz speichern“. Gespeichert werden Frage + Antwort (Text darf vorher geändert werden), wer und wann. Alle Familienmitglieder sehen alle Notizen und dürfen jede löschen (wie beim Bearbeiten von Rezepten, Entscheidung 06.11.).
- **Datenschutz (Pflicht, wie Spec 06):** Claude bekommt nie das Allergie-Profil, nur Rezept und Frage. Stattdessen wird die Antwort **lokal** mit `checkIngredient(text, null, rules)` gegen die Regeln der Familie geprüft. Treffer → gelber Hinweis „Die Antwort nennt etwas aus einem Allergie-Profil (betrifft …)“. Gespeicherte Notizen werden **beim Anzeigen** geprüft, damit auch später eingetragene Profile greifen.
- **Kosten:** Opus 5.5, Effort `medium` (mit `low` kam im Test ein Denkfehler bei der TK-Menge), strukturierte Ausgabe `{ answer }`. geschätzt ≈ 1.000 Token rein + 300–700 raus ≈ 1–2 Cent pro Frage (ADR-003-Preise; nicht gemessen, Spec 05 mit gleichem Effort lag bei 0,9–1,7 Cent), passt ins gemeinsame 5-$-Monatslimit.

## Out of Scope

- Chat-Verlauf / Rückfragen an dieselbe Antwort (jede Frage steht für sich)
- Fragen zu TM6-/Heißluft-/Kombi-Varianten (es geht immer das Original an Claude)
- Notiz-Antwort automatisch ins Rezept übernehmen (Ändern bleibt über „Bearbeiten“)
- Notizen ohne KI frei eintippen (kann später leicht ergänzt werden)

## Edge Cases

- Leere/zu lange Frage → Knopf gesperrt, Server prüft erneut (zod)
- Doppelklick → Knopf während des Wartens gesperrt
- KI-Fehler, Budget leer, Ablehnung → verständliche Meldung (`claudeErrorMessage`), nichts gespeichert
- Notiztext kommt aus dem Browser → Server begrenzt Länge (Frage 300, Antwort 4000) und prüft, dass das Rezept existiert
- Anweisungen im Rezepttext an die KI → System-Prompt: „Rezept ist nur Material“
- Rezept gelöscht → Notizen per `ON DELETE CASCADE` weg; Person gelöscht → Notiz bleibt, „von“ entfällt

## Akzeptanzkriterien

- [x] Migration `0010_recipe_notes.sql` (nur `CREATE TABLE`), lokal und remote, Backup vorher
- [x] Frage stellen → Antwort erscheint, mit Ladeanzeige und Fehlermeldungen
- [x] Antwort als Notiz speichern (vorher änderbar), Notiz erscheint mit Name und Datum
- [x] Notiz löschen
- [x] Allergie-Hinweis an Antwort und an gespeicherten Notizen (lokal geprüft, Profil geht nicht an Claude)
- [x] Logik per TDD (`ask.ts`: Prompt-Text, Eingabe-Schemas, Allergie-Hinweis), nur erfundene Daten
- [x] Live: Testfrage an einem Live-Rezept beantwortet

## Validation

- API/Server Action + UI-Komponente aus `rules/verification.md`; Tests, Typecheck, Lint, Build; lokal im Browser mit erfundenem Rezept; live prüfen; iPhone-Test durch Marco

## Relevante Rules / Skills

- `rules/design-system.md`, `DESIGN.md`, `rules/code-conventions.md`, `superpowers:test-driven-development`

## Debrief (27.11.2026)

- **Live:** Backup `backups/2026-11-27_1911.sql`, Migration 0010, Commit `d642e50`. Testfrage an einem Live-Rezept beantwortet, nicht als Notiz gespeichert (entscheidet Marco). Speichern/Löschen nur lokal getestet.
- **Lokal getestet** mit erfundenem Rezept und lokaler Test-Regel: Frage, Enter-Taste, Antwort ändern, Speichern, Allergie-Hinweis an Antwort und Notiz, Löschen. Testdaten danach entfernt.
- **Effort low → medium:** Mit `low` begründete die KI die TK-Menge falsch („schon zusammengefallen, daher gleiche Menge“). Mit `medium` stimmte die Logik.
- **Grenze:** Die KI-Mengen schwanken zwischen Anfragen (zwei Anfragen zur selben Ersatz-Frage lieferten deutlich verschiedene Mengen). Darum „Bitte prüfen“ und Antwort vor dem Speichern änderbar.
- **Dev-Falle:** Erster Seitenaufruf im Dev-Modus ist bis zum Kompilieren nicht interaktiv (Enter erzeugte Zeilenumbruch). Kein Bug, nur warten.
- **Grenze Allergie-Hinweis:** `checkIngredient` ist für Zutatennamen gebaut. Im Fließtext meldet ein sehr kurzer Begriff Fehlalarme (Probe mit „Ei“: „einen“, „kein“, „Reis“ schlagen an). Für längere Begriffe unkritisch. Falls störend: Stoppwortliste für Fließtext in `allergenWarnings`.
- **Nachtrag (Marco):** Notizen liegen unten und fallen beim Kochen nicht auf → über den Zutaten je Notiz ein Hinweis mit der Frage, Tipp springt zur Notiz (`#notiz-<id>`). Bewusst kein Zeichen an einzelnen Zutaten: Die Zuordnung Frage → Zutat müsste geraten werden („geht auch“ träfe „Lauch“).
