# Changelog

Chronologisches Protokoll der Änderungen am Projekt. Wird nach jedem Feature (Phase 4) ergänzt.

Format pro Eintrag:
```
## YYYY-MM-DD — <Feature/Änderung>

- Was wurde gemacht
- Warum
- Was hat das beeinflusst
```

---

## 2026-11-06 — Spec 01: Grundgerüst, Design, Login

- shadcn/ui (base-nova), Airbnb-Theme aus `./DESIGN.md` mit Dark Mode nach Systemeinstellung, Schrift Plus Jakarta Sans, Knöpfe mindestens 44 px.
- Primärfarbe `#e00b41` statt `#ff385c`, weil `#ff385c` mit weißer Schrift nur 3,4:1 Kontrast erreicht (`#e00b41`: 4,7:1).
- D1-Tabelle `users`, Login über Cloudflare Access (Worker-Access, Policy „Familie“ mit E-Mail-Code). `src/lib/access.ts` prüft das JWT selbst (jose, 10 Tests).
- R2-Bucket `familien-kochapp-fotos` (EU) angelegt, für Spec 02.
- Live: https://familien-kochapp.marcolemke78.workers.dev, getestet auf Mac (Chrome) und iPad (Safari).

## 2026-11-07 — Spec 02: Rezepte mit Bild, Portionen, Geräte-Status

- D1-Migration `0002_recipes.sql`: `recipes`, `ingredients`, `steps`, `recipe_tags`, `recipe_devices` (CASCADE beim Löschen).
- Liste als Fotokarten, Rezeptseite mit Portionen-Stepper (Küchen-Rundung), Geräte-Badges und „Haben wir getestet“, Formular für Neu/Bearbeiten (Zeilen hinzufügen, verschieben, mehrzeilig einfügen), Löschen mit eigenem Dialog.
- Fotos: Browser verkleinert auf 1600 px JPEG (auch HEIC), Server prüft Magic Bytes, R2-Ablage, Auslieferung nur mit Login über `/fotos/[key]`.
- Zutatenzeile wird automatisch zerlegt („1 ½ EL“, „2–3 Zehen“, „1.500 g“). Alle Kind-Daten gehen per `json_each` in je eine Abfrage (D1-Grenzen: 50 Abfragen, 100 Parameter).
- Doppelklick-Schutz über `client_id` (UNIQUE). Eingabefelder 16 px, damit iOS nicht zoomt.
- Review durch zweiten Agenten: 2 Parser-Fehler und 4 Hinweise behoben. 41 Tests.

## 2026-11-07 — Spec 03: Filter und Suche

- Filterleiste über der Rezeptliste: Chips für Mahlzeit, Merkmale und Gerät, Suchfeld für Titel und Zutaten.
- Alles steht in der URL (`?mahlzeit=abend,backen&merkmal=schnell&geraet=tm6&q=nudel`), Chips sind Links, Suche über `next/form`. Kein eigenes Client-JavaScript.
- UND zwischen Gruppen, ODER innerhalb einer Gruppe, gefiltert in D1 (`src/lib/recipe-query.ts`, 11 Tests). Unbekannte Werte werden ignoriert.
- Leerzustand „Nichts gefunden“ mit „Filter zurücksetzen“. Auf dem Handy steht „✕ n Filter löschen“ vorn in der wischbaren Leiste.

## 2026-11-07 — Spec 04: Import per Foto, Screenshot oder PDF (live, auf dem iPhone getestet)

- ADR-003: `claude-opus-5-5`, Effort `low`, strukturierte Ausgabe (zod), `fallbacks: "default"`. Erster echter Test mit 2 Fotos: 7,9 s, 6.979 + 499 Token = 3,8 Cent.
- Migration `0003_import.sql`: `ingredients.is_heading` (Zutatengruppen wie „Für die Soße:“) und `recipes.source_note` (freie Quelle neben dem Link). Im Formular wird eine Zeile mit Doppelpunkt am Ende und ohne Menge zur Überschrift.
- `src/lib/import.ts` (Dateiprüfung per Magic Bytes, max. 4 Fotos oder 1 PDF mit 10 Seiten / 10 MB, Prompt, Schema, `toDraft` entfernt Links und hält Formulargrenzen ein), `src/lib/import-claude.ts` (Aufruf, Fehlermeldungen pro Fehlerart).
- Seite `/rezepte/import` (Datei wählen / Foto aufnehmen, Fortschritt mit Sekunden, Entwurf im normalen Formular, Quelle dann Pflicht, eigenes Foto optional als Rezeptfoto). Einstieg als Karte auf „Neues Rezept“.
- Server-Action-Limit 6 → 11 MB (PDFs). Worker-Paket 1.390 KB gzip (vorher 980 KB, SDK).

## 2026-11-07 — Spec 05: Rezept für TM6 oder Heißluftfritteuse umrechnen (live, auf dem iPhone getestet)

- Migration `0004_device_variants.sql`: `recipe_devices.converted_at`, Tabelle `device_steps` (Schritt-Text + Einstellungen als JSON, CASCADE über `recipe_devices`).
- `src/lib/convert.ts` (11 Tests): TM6- und Heißluft-Einstellungen, Grenzwerte (Fehler/Warnungen), Anzeige („5 Min. · 100 °C · Stufe 1“), Zeit-Eingabe „1:30“, Prompt mit unserem Gerät (Ninja FlexDrawer AF500EU), Schema.
- Gemeinsame Claude-Anbindung `src/lib/claude.ts` (Import und Umrechnung), `convert-claude.ts` mit Effort `medium`. Kosten 0,9–1,7 Cent je Umrechnung.
- Rezeptseite: Knöpfe „Für TM6/Heißluft umrechnen“ und „neu umrechnen“, Vorschau-Editor (Text + Auswahlfelder, Prüfung beim Tippen), Umschalter Original/TM6/Heißluft (`?geraet=`), Hinweis „Original wurde geändert“. Getestete Versionen werden nur nach Bestätigung ersetzt.
- Badge-Text „KI-Vorschlag“ → „von KI umgerechnet“.

## 2026-11-27 — Spec 12: Frag zum Rezept mit Notizen

- Abschnitt „Fragen und Notizen“ auf jeder Rezeptseite: Frage an Claude (Original-Rezept, Effort medium), Antwort änderbar, als Notiz für die Familie speicherbar und löschbar. Tabelle `recipe_notes` (Migration 0010).
- Datenschutz wie Spec 06: Das Allergie-Profil geht nicht an Claude, die Antwort wird lokal gegen die Profile geprüft (Hinweis, kein Filter).

## 2026-12-22 — KI-Modell: Opus 5.5 → Opus 5.6

- `CLAUDE_MODEL` in `src/lib/claude.ts` auf `claude-opus-5-6`, `@anthropic-ai/sdk` 1.6.0 → 1.24.0.
- Neuer Abbruchgrund `schema_enforcement_failed` in allen 7 KI-Aufrufen abgefangen.
- Das neue SDK schickt erlaubte Werte (z. B. TM6-Stufen) als echte Schema-Regel statt nur als Beschreibung.
- Jede KI-Funktion einmal echt getestet, Kosten in ADR-003.

## 2026-12-22 — Spec 13: Zutaten am Arbeitsschritt

- Über jedem Schritt stehen die Zutaten mit Menge (Original, TM6, Heißluft, Kombi), geteilte Mengen mit Anteil. Der Portionen-Regler rechnet auch die Zubereitung um, Zeiten und Temperaturen bleiben.
- Claude ordnet einmal je Rezept und Version zu (Tabelle `step_ingredients`, Migration 0012). Eine Prüfsumme über Zutaten und Schritte blendet veraltete Zuordnungen aus.
- Alle 47 Live-Rezepte (50 Versionen) zugeordnet, Kosten 62 Cent.
- Nachtrag: „Auf zwei Gläser verteilen“ passt sich den Portionen an. Die Nährwert-Karte zeigt keine Zahl mehr, solange mindestens die Hälfte der Zutaten mit Menge nicht zugeordnet ist (vorher z. B. „mind. 16 kcal“ bei frisch importierten Rezepten).
