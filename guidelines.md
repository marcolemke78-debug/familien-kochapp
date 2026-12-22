# Architektur-Entscheidungen (ADRs)

Format pro Eintrag: Kontext / Entscheidung / Warum / Alternativen.

---

## ADR-001 — Stack-Entscheidung

**Datum:** 30.10.2026

**Kontext:** Projekt-Setup, Auswahl Framework + Backend + Deployment.

**Entscheidung:** Next.js 16 (App Router) + React 19 + TypeScript strict, Tailwind v4 + shadcn/ui, Supabase (Auth + Postgres + RLS), Vercel (Hobby Tier), npm.

**Warum:**
- Next.js 16 App Router ist aktueller Standard für Full-Stack-React.
- Supabase liefert Auth + DB + RLS aus einer Hand, Free Tier reicht für Einsteiger-Projekte.
- Vercel = Zero-Config-Deployment für Next.js.
- shadcn = Komponenten als Copy-Code (kein Lib-Bloat).
- TypeScript strict verhindert ganze Bug-Kategorien.

**Alternativen:**
- T3-Stack (tRPC + Prisma) — verworfen, mehr Komplexität als nötig
- Remix — verworfen, kleinere Community
- SvelteKit — verworfen, weniger LLM-Trainingsdaten verfügbar
- Eigener Express-Backend — verworfen, mehr Wartungslast

---

## ADR-002 — Cloudflare statt Supabase und Vercel

**Datum:** 30.10.2026

**Kontext:** Das Supabase-Gratislimit (2 aktive Projekte) ist belegt, beide Projekte müssen aktiv bleiben. Das Cloudflare-Konto existiert bereits (KOIN).

**Entscheidung:** Next.js 16 über `@opennextjs/cloudflare` auf Cloudflare Workers, D1 als Datenbank, R2 für Fotos, Cloudflare Access als Login. Node 22 (`/opt/homebrew/opt/node@22/bin`, nicht global verlinkt).

**Warum:** Kostenlos im Familienumfang, kein Pausieren bei Nichtnutzung, kein eigenes Login-System. Lokal geprüft: Startseite läuft, 980 KB gzip bei 3 MB Limit.

**Wichtig:** `cacheComponents` und `partialPrefetching` bleiben aus. Mit ihnen hängt der Worker und liefert HTTP 500.

**Alternativen:** Supabase Pro (rund 25 $ im Monat), Supabase-Konto eines anderen Familienmitglieds, statisch plus Functions wie KOIN (Rückfallweg).

---

## ADR-003 — KI-Modell und Kosten für den Rezept-Import

**Datum:** 07.11.2026

**Kontext:** Spec 04 liest Rezepte aus Fotos, Screenshots und PDFs. Budget: Monatslimit 5 $ in der Anthropic-Console (Guthaben kommt aus dem Max-Plan), gemeinsam für Spec 04, 05 und 06.

**Entscheidung:** `claude-opus-5-5` mit `output_config.effort: "low"`, strukturierter Ausgabe (JSON-Schema, Prüfung mit zod) und `fallbacks: "default"` (Beta `server-side-fallback-2026-07-01`), damit eine Ablehnung automatisch auf ein Ersatzmodell geht. Aufruf über `@anthropic-ai/sdk` im Worker, Schlüssel nur als Worker-Secret `ANTHROPIC_API_KEY`. Bilder werden vor dem Upload im Browser auf ca. 1600 px lange Kante verkleinert (`resize-image.ts`), Limit 10 MB und 10 PDF-Seiten.

**Kosten (Schätzung):** Opus 5.5 kostet 4 $ pro 1 Mio. Eingabe-Token und 20 $ pro 1 Mio. Ausgabe-Token. Ein Import mit zwei Screenshots ≈ 5.500 Token rein und 2.000 raus ≈ 6–7 Cent, also rund 75 Imports im Monat. Gemessen am 07.11.2026 (2 Fotos, 1600 px): 6.979 Token rein, 499 raus, 7,9 Sekunden = **3,8 Cent**, also gut 130 Imports mit 5 $.

**Nachtrag Spec 05 (07.11.2026):** Die Umrechnung läuft mit Effort `medium` (Garzeiten und Temperaturen brauchen mehr Abwägung als Abschreiben), nur Text: gemessen 0,9–1,7 Cent pro Umrechnung. Gemeinsame Anbindung in `src/lib/claude.ts`.

**Nachtrag 22.12.2026, Wechsel auf `claude-opus-5-6`:** gleicher Preis wie Opus 5.5, Effort je Funktion unverändert. Neu ist der Abbruchgrund `schema_enforcement_failed` (Antwort passt nicht zum JSON-Schema): Alle 7 Aufrufe verwerfen die Antwort dann und bitten um einen neuen Versuch. Dafür nötig: `@anthropic-ai/sdk` ab 1.24.0. Opus 5.6 setzt 30 Tage Datenspeicherung bei Anthropic voraus. Gemessen mit einem erfundenen Rezept: Import 1,6–2,0 Cent (1 Seite), Umrechnung 2,2–4,0 Cent, Kombi 4,9 Cent, Frage 1,5 Cent, Ersatz, Synonyme und Nährwert-Zuordnung je unter 1 Cent.

**Alternativen:** Sonnet 5.5 (~3 Cent, ~150 Imports), Haiku 5.5 (~0,2 Cent, schwächer bei unscharfen Fotos und Handschrift). Wechsel ist eine Zeile (Modell-ID), falls das Budget knapp wird.

---

## ADR-004 — Nährwertdaten aus dem BLS 4.0

**Datum:** 07.11.2026 (Vorschlag, Speicherort mit Marco bestätigen)

**Kontext:** Spec 07 braucht Nährwerte je Lebensmittel. Der Bundeslebensmittelschlüssel (BLS) war früher kostenpflichtig, Version 4.0 ist seit Dezember 2025 offen.

**Lizenz (geprüft auf blsdb.de/download):** CC BY 4.0. Nutzung, Weitergabe und Bearbeitung erlaubt, auch in einem öffentlichen Repo. Pflicht: Max Rubner-Institut als Herausgeber nennen. Zitat: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Karlsruhe, DOI 10.25826/Data20251217-134202-0.

**Entscheidung (Vorschlag):** Die Rohdaten (ZIP `BLS_4_0_2025_DE.zip`) kommen nicht ins Repo, damit es klein bleibt. Ein Importskript lädt die Datei, liest nur die benötigten Spalten und schreibt sie in eine D1-Tabelle. Quelle und Version stehen im Skript. Die Namensnennung erscheint in der App (Fußzeile der Nährwert-Anzeige) und in der README.

**Alternativen:** Datei ins Repo (erlaubt, aber unnötig groß); Open Food Facts (Produktdaten statt Grundlebensmittel, ODbL mit Share-Alike).

---

## ADR-005 — Einkaufsliste über Bring per kurzlebiger Export-Adresse

**Datum:** 08.11.2026

**Kontext:** Spec 08. Bring bietet für Rezepte einen Import über `api.getbring.com/rest/bringrecipes/deeplink?url=…&source=web&baseQuantity=…&requestedQuantity=…` (Bring Import Dev Guide, Web-to-App). Die Schnittstelle antwortet sofort mit einer Weiterleitung auf einen App-Link (`getbring.onelink.me/…`). Die Rezeptseite liest Bring erst beim Import, sie muss dann ohne Login erreichbar sein (schema.org `Recipe`). Hinter Cloudflare Access geht das nicht. localhost-Adressen lehnt Bring mit 403 ab, darum lässt sich der Weg nur live testen.

**Entscheidung:** „Zu Bring“ legt in D1 (`bring_exports`) ein Zufalls-Token an, gültig 10 Minuten. Die Route `/bring/<token>` liefert nur Titel, Portionen und Zutaten (JSON-LD und schlichtes HTML), kein Foto, keine Allergien, `noindex`, `no-store`. Freigegebener Ersatz ist eingerechnet (ein Topf für alle, wie bei den Nährwerten). Bring rechnet die Portionen selbst um. In Cloudflare Access hat nur der Pfad `/bring/` eine eigene Anwendung mit Regel „Bypass“. Ohne Login gibt es nur die Bring-Route. Abgelaufene Tokens räumt der nächste Export weg. Fallback „Liste teilen“ (Web Share API, sonst Zwischenablage).

**Alternativen:** Inoffizielle Bring-API mit Passwort-Login (Zugangsdaten gehören nicht in die App, Out of Scope); Export-Datei im öffentlichen R2-Bucket (mehr Aufwand fürs Aufräumen, kein Vorteil); signierte URL ohne Tabelle (bräuchte ein weiteres Secret).

**Datenschutz:** Bring bekommt Titel und Zutatenliste der exportierten Rezepte. Die Token sind 128 Bit zufällig und nach 10 Minuten wertlos.

---

## ADR-006 — Wochenplan und „Woche zu Bring“

**Datum:** 06.12.2026

**Kontext:** Spec 09. Bring importiert über den Deeplink immer genau eine Rezeptseite (ADR-005). Eine ganze Woche geht nur als ein Sammel-„Rezept“.

**Entscheidung:** Tabelle `meal_plan` mit `UNIQUE (plan_date, meal)`: Einplanen ist ein Upsert, der letzte Stand gewinnt. Mahlzeiten im Plan: Frühstück, Mittag, Abend, Zwischendurch (eigene Liste, ohne „Kuchen und Backen“). `recipe_id` ist `ON DELETE SET NULL`, dazu wird der Titel beim Einplanen gemerkt, damit ein gelöschtes Rezept als „Rezept entfernt“ stehen bleibt. „Woche zu Bring“ nutzt die neue Tabelle `bring_week_exports` (gleiche 10-Minuten-Token) unter derselben Route `/bring/<token>`, weil nur `/bring/` den Access-Bypass hat. Die App rechnet die Mengen selbst vor (Portionen je Eintrag, freigegebener Ersatz, gleiche Zutat + gleiche Einheit wird addiert, verschiedene Einheiten bleiben getrennt). Bring bekommt `baseQuantity = requestedQuantity = 1` und rechnet nichts mehr um. Wochenstart ist Montag, „heute“ gilt in Europe/Berlin.

**Alternativen:** Spalte in `bring_exports` ergänzen (die ist `recipe_id NOT NULL`, ein Umbau wäre ein Tabellen-Neubau); ein Deeplink je Rezept (mehrere Bring-Dialoge hintereinander); Einheiten umrechnen (g ↔ Bund geht nicht zuverlässig, YAGNI).

**Datenschutz:** Die Export-Seite zeigt nur einen neutralen Titel („Einkauf 07.12.–13.12.“) und die Summenzeilen, keine Rezepttitel, Tage oder Allergien.

---

## ADR-007 — Zutaten am Arbeitsschritt

**Datum:** 22.12.2026

**Kontext:** Spec 13. Die Rezepte speichern Zutaten und Schritte getrennt, ohne Verbindung. Ein Wortabgleich fand 438 von 509 Zutaten.

**Entscheidung:** Claude (Effort `low`) liefert je Schritt die Nummern der Zutaten und den Anteil an der Gesamtmenge, nie fertige Mengen. Gerechnet wird in der App, darum funktioniert der Portionen-Regler ohne neue KI-Anfrage. Gespeichert als JSON je Rezept und Version mit SHA-256 über Zutaten und Schritte. Passt die Prüfsumme nicht, gilt die Zuordnung als fehlend, und die Rezeptseite holt sie im Hintergrund neu (`POST /rezepte/[id]/zuordnen`). Speichern bleibt dadurch unverändert schnell. Route statt Server Action, weil Server Actions nacheinander laufen und andere Knöpfe blockieren würden. Gemessen: rund 1,2 Cent je Version.

**Alternativen:** Wortabgleich (kostenlos, aber lückenhaft); Zuordnung beim Speichern (macht Speichern langsam und fehleranfällig); Verknüpfung über Zeilen-IDs (die ändern sich bei jedem Bearbeiten).

**Datenschutz:** An Claude gehen nur Titel, Original-Zutaten und Schritte. Allergie-Warnzeichen am Schritt setzt die App selbst.

---

## ADR-008 — Dateien über Route Handler hochladen, nicht per Server Action

**Datum:** 22.12.2026

**Kontext:** Manche Fotos ließen sich nicht speichern („Da ist etwas angebrannt“, kein Aufruf im Worker-Log). Ursache: Cloudflares Firewall durchsucht Server-Action-Anfragen (Header `Next-Action`) nach Angriffsmustern und antwortet mit 403, bevor der Worker etwas sieht. Als Auslöser gemessen: die drei Zeichen `'$F`. In Bilddaten stehen sie manchmal zufällig, bei 300 KB Zufallsdaten in 3 von 68 Dateien. Dieselbe Datei scheitert dann jedes Mal, neu komprimiert klappt sie meist.

**Entscheidung:** Dateien gehen über Route Handler ohne `Next-Action`: `POST /fotos` (liefert den R2-Schlüssel, den `saveRecipe` speichert) und `POST /rezepte/import/lesen`. Beide prüfen `sec-fetch-site` und Login selbst. Zeigt nach dem Speichern kein Rezept auf das neue Foto, löscht `saveRecipe` es wieder. Gemessen: 60 von 60 Dateien voller `'$F` kamen ohne den Header durch.

**Alternativen:** Base64 in der Server Action (getestet und verworfen: die Firewall decodiert Base64 teilweise, 19 von 40 Testdateien blockiert); Firewall-Regel abschalten (schwächt den Schutz, nicht näher geprüft); Fotos neu komprimieren, bis es klappt (Glückssache, bei PDFs unmöglich).

**Merke:** Neue Funktionen mit Datei-Upload immer als Route Handler bauen.

---

<!-- Weitere ADRs hier einfügen -->
