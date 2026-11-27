# 11 — „Klassisch“ und Mikronährwerte

**Status:** ✅ Fertig (iPhone-Test durch Marco offen)

## Ziel

Als Familienmitglied möchte ich auf einen Blick sehen, ob ein Rezept TM6, Heißluftfritteuse oder keins von beiden braucht, und danach filtern. Außerdem möchte ich zu jedem Rezept wichtige Mikronährwerte sehen, damit wir gezielt nährstoffreich kochen können.

## Abhängigkeiten

- Spec 02/05: `recipe_devices` (Original-Angabe = `converted_at IS NULL`, KI-Variante = `converted_at` gesetzt)
- Spec 07: Nährwerte aus BLS 4.0, Zuordnung je Zutat

## Design (mit Marco, 27.11.2026)

- **„Klassisch“:** Ein Rezept ohne Original-Geräteangabe (kein `recipe_devices`-Eintrag mit `converted_at IS NULL`) bekommt automatisch die Pille „Klassisch“ auf Karte und Rezeptseite. KI-Varianten ändern daran nichts: Das Original geht dann ohne Gerät, die Variante zusätzlich im TM6/in der Heißluft.
- **Filter:** Chip „Klassisch“ (URL `geraet=ohne`) in der Geräte-Gruppe, ODER-verknüpft mit TM6/Heißluft wie bisher.
- **Mikronährwerte (8):** Ballaststoffe (FIBT), Magnesium (MG), Calcium (CA), Eisen (FE), Kalium (K), Vitamin C (VITC), Folat-Äquivalent (FOL), Vitamin B12 (VITB12) aus BLS 4.0. Neue, nullable Spalten in `bls_foods` (Migration `0009_micros.sql`, nur `ADD COLUMN`), befüllt per erweitertem `scripts/import-bls.mjs` (Upsert wie bisher).
- **Anzeige:** In der Nährwert-Karte aufklappbar „Mehr Nährwerte“ (`<details>`, ohne JS): Menge pro Portion und Balken „% vom Tagesbedarf“. Referenz: DGE-Referenzwerte Erwachsene 25–<51 J. (dge.de, gelesen 27.11.2026); unterscheiden sich Frauen und Männer, gilt der höhere Wert (Magnesium 350 mg, Eisen 16 mg, Vitamin C 110 mg). Ballaststoffe 30 g, Calcium 1000 mg, Kalium 4000 mg, Folat 300 µg, B12 4 µg.
- **Rechnen:** wie Spec 07, frisch aus Zutaten + Zuordnungen. Fehlen bei einem gezählten BLS-Eintrag die Mikro-Werte (vor dem Import), wird der Abschnitt nicht gezeigt.

## Out of Scope

- Werte je Person/Geschlecht, Tagesbilanz
- Weitere Mikronährstoffe (Vitamin D, Zink, Jod …)
- Geräte von Hand wählen („Herd“, „Backofen“ getrennt)

## Edge Cases

- Rezept nur mit KI-Variante: „Klassisch“ + TM6-Pille
- Unvollständige Zuordnung: Mikros wie Makros mit „mind.“-Hinweis (gleicher Hinweis „Unvollständig“ gilt)
- BLS-Wert „-“, „TR“, „<LOD“: als 0 (wie bei den Makros)

## Akzeptanzkriterien

- [x] Pille „Klassisch“ auf Karte und Rezeptseite bei Rezepten ohne Original-Gerät
- [x] Filter „Klassisch“ (auch kombiniert mit TM6/Heißluft)
- [x] Migration 0009 + Import, lokal und remote, Backup vorher
- [x] Rezeptseite: „Mehr Nährwerte“ mit 8 Werten und % Tagesbedarf, Quelle DGE genannt
- [x] Logik per TDD (`recipe-query`, `nutrition`)

## Validation

- Tests, Typecheck, Lint, Build; lokal im Browser; Stichprobe 1 Rezept von Hand nachgerechnet; live prüfen

## Debrief (27.11.2026)

- **Live:** Backup `backups/2026-11-27_1733.sql`, Migration 0009, BLS-Upsert remote (7140 Zeilen, 0 leere Mikro-Werte). Live: 21 Rezepte „Klassisch“ + 3 TM6/Heißluft = 24.
- **Stichprobe:** Testrezept lokal (400 g Broccoli, 2 Portionen) → Magnesium 54 mg = 2 × 27 mg je 100 g, stimmt.
- **Offen:** „Klassisch“ steht auch an kalten Overnights (brauchen weder Herd noch Ofen). Falls störend: Label auf „Ohne Gerät“ ändern (nur `NO_DEVICE.short`).
- **Build:** `next build` bricht einmalig mit Next.js-Sicherheitshinweis ab, zweiter Lauf geht durch. Upgrade mit Marco klären, nicht ungefragt.
- **27.11. umbenannt:** „Herd & Ofen“ → „Klassisch“ (Marco), weil auch kalte Overnights darunter fallen; Symbol Kochmütze statt Flamme.
