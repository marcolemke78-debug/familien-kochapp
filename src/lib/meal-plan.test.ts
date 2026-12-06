import { describe, expect, it } from "vitest";
import { addDays, formatDay, isIsoDate, isPlanMeal, shoppingList, todayInBerlin, weekDays, weekStart, weekTitle } from "./meal-plan";
import type { Ingredient } from "./ingredients";

// Nur erfundene Lebensmittel (siehe CLAUDE.md, Datenschutz)
const ing = (quantity: number | null, unit: string | null, name: string, quantityMax: number | null = null): Ingredient => ({
  quantity,
  quantityMax,
  unit,
  name,
});
const heading: Ingredient = { quantity: null, quantityMax: null, unit: null, name: "Für die Soße", heading: true };

describe("Datum", () => {
  it("erkennt nur echte Tage im Format JJJJ-MM-TT", () => {
    expect(isIsoDate("2026-12-07")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("7.12.2026")).toBe(false);
    expect(isIsoDate("2026-12-07x")).toBe(false);
  });

  it("Wochenstart ist der Montag, auch über Monats- und Jahresgrenzen", () => {
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Montag
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sonntag
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // Freitag
  });

  it("addDays und weekDays", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-12-07", -7)).toBe("2026-11-30");
    expect(weekDays("2026-12-07")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  it("heute zählt in deutscher Zeit, nicht in UTC", () => {
    // Montag 00:30 in Berlin = Sonntag 23:30 UTC
    expect(todayInBerlin(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
    // Sommerzeit: 23:30 UTC = 01:30 in Berlin
    expect(todayInBerlin(new Date("2026-07-05T23:30:00Z"))).toBe("2026-07-06");
  });

  it("Anzeige", () => {
    expect(formatDay("2026-12-07")).toBe("Mo, 07.12.");
    expect(formatDay("2026-12-13")).toBe("So, 13.12.");
    expect(weekTitle("2026-12-28")).toBe("28.12.–03.01.");
  });

  it("Mahlzeiten", () => {
    expect(isPlanMeal("abend")).toBe(true);
    expect(isPlanMeal("backen")).toBe(false);
  });
});

describe("shoppingList", () => {
  it("rechnet jedes Rezept auf die geplanten Portionen um und lässt Überschriften weg", () => {
    const list = shoppingList([{ ingredients: [heading, ing(200, "g", "Zorbeln")], baseServings: 4, servings: 2 }]);
    expect(list).toEqual([ing(100, "g", "Zorbeln")]);
  });

  it("gleiches Rezept zweimal: Mengen werden zusammengezählt", () => {
    const entry = { ingredients: [ing(200, "g", "Zorbeln"), ing(1, null, "Plimme")], baseServings: 2, servings: 2 };
    expect(shoppingList([entry, entry])).toEqual([ing(400, "g", "Zorbeln"), ing(2, null, "Plimme")]);
  });

  it("gleiche Zutat in Groß-/Kleinschreibung und mit Umlaut-Varianten zählt zusammen", () => {
    const list = shoppingList([
      { ingredients: [ing(1, "EL", "Quimbe-Öl")], baseServings: 1, servings: 1 },
      { ingredients: [ing(2, "EL", "quimbe öl")], baseServings: 1, servings: 1 },
    ]);
    expect(list).toEqual([ing(3, "EL", "Quimbe-Öl")]);
  });

  it("verschiedene Einheiten bleiben getrennte Zeilen", () => {
    const list = shoppingList([
      { ingredients: [ing(1, "Bund", "Wexkraut")], baseServings: 1, servings: 1 },
      { ingredients: [ing(50, "g", "Wexkraut")], baseServings: 1, servings: 1 },
    ]);
    expect(list).toEqual([ing(1, "Bund", "Wexkraut"), ing(50, "g", "Wexkraut")]);
  });

  it("Spannen: Untergrenzen und Obergrenzen getrennt addiert", () => {
    const list = shoppingList([
      { ingredients: [ing(2, null, "Plimmen", 3)], baseServings: 1, servings: 1 },
      { ingredients: [ing(1, null, "Plimmen")], baseServings: 1, servings: 1 },
    ]);
    expect(list).toEqual([ing(3, null, "Plimmen", 4)]);
  });

  it("Zutat ohne Menge nur einmal, und gar nicht, wenn es sie mit Menge gibt", () => {
    const list = shoppingList([
      { ingredients: [ing(null, null, "Quimbe nach Geschmack"), ing(null, null, "Wexkraut")], baseServings: 1, servings: 1 },
      { ingredients: [ing(null, null, "Quimbe nach Geschmack"), ing(10, "g", "Wexkraut")], baseServings: 1, servings: 1 },
    ]);
    expect(list).toEqual([ing(null, null, "Quimbe nach Geschmack"), ing(10, "g", "Wexkraut")]);
  });

  it("Summe ohne Rechenrauschen", () => {
    const list = shoppingList([
      { ingredients: [ing(0.1, "l", "Zorbelsaft")], baseServings: 1, servings: 1 },
      { ingredients: [ing(0.2, "l", "Zorbelsaft")], baseServings: 1, servings: 1 },
    ]);
    expect(list[0].quantity).toBe(0.3);
  });

  it("leere Woche ergibt leere Liste", () => {
    expect(shoppingList([])).toEqual([]);
  });
});
