# 09 — Wochenplan

**Status:** 🚧 Gebaut, wartet auf iPhone- und Bring-Test (06.12.2026). Zuvor zurückgestellt (06.11.2026), am 06.12. von Marco freigegeben.

## Ziel

Als Familienmitglied möchte ich Rezepte auf Wochentage und Mahlzeiten legen und die ganze Woche auf einmal zu Bring schicken, damit Planung und Einkauf zusammenpassen.

## Abhängigkeiten

- Spec 02 (Rezepte), Spec 08 (Bring)

## Out of Scope

- Automatische Wochenvorschläge per KI
- Mehrere parallele Pläne, Vorlagen-Wochen

## Edge Cases

- Gleiches Rezept zweimal in der Woche: Zutaten werden für Bring zusammengezählt
- Rezept gelöscht, aber eingeplant: Eintrag zeigt „Rezept entfernt“ statt Fehler
- Zwei Personen planen gleichzeitig: letzter Stand gewinnt, keine Dubletten pro Tag+Mahlzeit (UNIQUE)

## Akzeptanzkriterien

- [x] Migration `meal_plan` (Datum, Mahlzeit, recipe_id, Portionen), `0011_meal_plan.sql`
- [x] Wochenansicht (Handy: Liste je Tag, iPad/Mac: Raster), `/wochenplan`, Kalender im Header
- [x] Rezept einplanen aus der Rezeptseite („Einplanen“ unter „Zu Bring“)
- [x] „Woche zu Bring“ fasst Zutaten zusammen (lokal per curl geprüft, Bring selbst nur live)
- [ ] iPhone-Test (Handy-Layout, Einplanen-Sheet) und echter Bring-Import einer vollen Woche

## Tasks

- [x] Vor dem Bau mit Marco klären, ob der Plan wirklich gebraucht wird (06.12.: ja)
- [x] Datenmodell, Ansicht, Zusammenfassung per TDD (`src/lib/meal-plan.test.ts`, 14 Tests)

## Validation

- Schema, UI (`rules/verification.md`), Mobile-Check

## Relevante Rules / Skills

- `rules/design-system.md`, `superpowers:test-driven-development`

## Debrief

- **Weg:** ADR-006. Ein Platz pro Tag + Mahlzeit (Upsert), gelöschte Rezepte bleiben als „Rezept entfernt“ (`ON DELETE SET NULL` + gemerkter Titel). „Woche zu Bring“ als Sammel-Rezept „Einkauf TT.MM.–TT.MM.“ unter `/bring/<token>`, Mengen vorgerechnet, Bring rechnet nicht um.
- **Zusammenzählen:** gleiche Zutat (Name wie `ingredientKey`) + gleiche Einheit. Verschiedene Einheiten bleiben eigene Zeilen. Zutat ohne Menge nur einmal, und gar nicht, wenn es sie mit Menge gibt.
- **Geprüft lokal:** Rechnung (2 Einträge, 4 + 2 Portionen), Löschfall, Upsert, Screenshots 768/1280. Bei 375 px (iframe) passte der Header mit drittem Knopf nicht → Schriftzug unter 400 px ausgeblendet. Wochenplan und Einplanen-Sheet bei 375 px nicht gesehen (Headless lädt sie im iframe nicht fertig) → iPhone-Test bei Marco. Zutaten der Woche werden gebündelt geladen (feste Zahl an D1-Abfragen).
- **Offen:** Ob Bring sehr lange Listen annimmt, ist nicht belegt → mit einer vollen Woche live testen.
