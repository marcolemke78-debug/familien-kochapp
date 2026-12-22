import { describe, expect, it } from "vitest";
import { applySubstitutions, computeNutrition, dailyPercent, ingredientGrams, isLowCarb, MICROS, rankCandidates, searchFragments, unitKey, type NutritionMapping } from "./nutrition";
import type { Ingredient } from "./ingredients";

// Nur erfundene Lebensmittel (siehe CLAUDE.md, Datenschutz)
const ing = (quantity: number | null, unit: string | null, name: string, quantityMax: number | null = null): Ingredient => ({ quantity, quantityMax, unit, name });
const food = { kcal: 200, protein: 10, fat: 5, carbs: 30, sugar: 4 }; // je 100 g
const mapping = (m: Partial<NutritionMapping> = {}): NutritionMapping => ({ blsCode: "X1", skip: false, grams: {}, food, ...m });

describe("unitKey", () => {
  it("Stück ohne Einheit, Stk. und Stück → leerer Schlüssel, Volumen → ml, sonst klein", () => {
    expect(unitKey(null)).toBe("");
    expect(unitKey("Stk.")).toBe("");
    expect(unitKey("Stück")).toBe("");
    expect(unitKey("dl")).toBe("ml");
    expect(unitKey("EL")).toBe("el");
    expect(unitKey("Zehen")).toBe("zehen");
  });
});

describe("ingredientGrams", () => {
  it("rechnet g, kg und mg fest um", () => {
    expect(ingredientGrams(ing(200, "g", "Zorbel"), {})).toBe(200);
    expect(ingredientGrams(ing(1.5, "kg", "Zorbel"), {})).toBe(1500);
    expect(ingredientGrams(ing(500, "mg", "Zorbel"), {})).toBe(0.5);
  });

  it("Volumen über Gramm je ml, auch für l und dl", () => {
    expect(ingredientGrams(ing(0.5, "l", "Quimbe"), { ml: 0.9 })).toBeCloseTo(450);
    expect(ingredientGrams(ing(2, "dl", "Quimbe"), { ml: 1 })).toBe(200);
  });

  it("Stück und Löffel über Gramm je Einheit, Spanne = Mittelwert", () => {
    expect(ingredientGrams(ing(3, null, "Plimm"), { "": 50 })).toBe(150);
    expect(ingredientGrams(ing(2, "EL", "Plimm"), { el: 10 })).toBe(20);
    expect(ingredientGrams(ing(2, null, "Plimm", 4), { "": 50 })).toBe(150);
  });

  it("null, wenn Menge oder Umrechnung fehlt", () => {
    expect(ingredientGrams(ing(null, null, "Plimm nach Geschmack"), { "": 1 })).toBeNull();
    expect(ingredientGrams(ing(2, "EL", "Plimm"), {})).toBeNull();
    expect(ingredientGrams(ing(1, "l", "Quimbe"), {})).toBeNull();
  });
});

describe("computeNutrition", () => {
  const ingredients = [ing(null, null, "Für den Teig"), ing(200, "g", "Zorbel"), ing(2, null, "Plimm"), ing(null, null, "Quimbe nach Geschmack")];
  ingredients[0].heading = true;

  it("summiert pro Portion und meldet fehlende Zutaten", () => {
    const mappings = new Map([
      ["zorbel", mapping()],
      ["plimm", mapping({ grams: { "": 100 } })],
    ]);
    const result = computeNutrition(ingredients, mappings, 4);
    // 200 g + 200 g = 400 g → 800 kcal / 4 Portionen
    expect(result.perServing).toEqual({ kcal: 200, protein: 10, fat: 5, carbs: 30, sugar: 4 });
    expect(result.missing).toEqual(["Quimbe nach Geschmack"]);
    expect(result.complete).toBe(false);
    expect(result.mapped).toBe(2);
  });

  it("„nicht mitrechnen“ zählt als erledigt, auch ohne Menge", () => {
    const mappings = new Map([
      ["zorbel", mapping()],
      ["plimm", mapping({ grams: { "": 100 } })],
      ["quimbe nach geschmack", mapping({ blsCode: null, skip: true, food: null })],
    ]);
    const result = computeNutrition(ingredients, mappings, 4);
    expect(result.complete).toBe(true);
    expect(result.missing).toEqual([]);
  });

  it("zugeordnet, aber Einheit nicht umrechenbar → fehlt", () => {
    const result = computeNutrition([ing(2, "EL", "Zorbel")], new Map([["zorbel", mapping()]]), 2);
    expect(result.missing).toEqual(["Zorbel"]);
    expect(result.complete).toBe(false);
  });

  it("Rezept ohne Zutaten ist nicht vollständig", () => {
    expect(computeNutrition([], new Map(), 2).complete).toBe(false);
  });
});

describe("isLowCarb", () => {
  it("nur vollständige Rezepte mit höchstens 20 g Kohlenhydraten pro Portion", () => {
    const values = { kcal: 0, protein: 0, fat: 0, carbs: 20, sugar: 0 };
    expect(isLowCarb({ perServing: values, micros: null, missing: [], complete: true, mapped: 1, meaningful: true })).toBe(true);
    expect(isLowCarb({ perServing: { ...values, carbs: 20.1 }, micros: null, missing: [], complete: true, mapped: 1, meaningful: true })).toBe(false);
    expect(isLowCarb({ perServing: { ...values, carbs: 5 }, micros: null, missing: ["Zorbel"], complete: false, mapped: 1, meaningful: true })).toBe(false);
  });
});

describe("searchFragments", () => {
  it("Wörter ohne Umlaute, Einzahl-Formen und Wortteile langer Wörter, ohne Füllwörter", () => {
    const fragments = searchFragments("Zorbelplimme mit Quimben");
    expect(fragments).toContain("zorbelplimme");
    expect(fragments).toContain("plimme"); // Wortende = Grundwort
    expect(fragments).toContain("zorbel"); // Wortanfang
    expect(fragments).toContain("quimbe"); // Einzahl
    expect(fragments).not.toContain("mit");
  });
});

describe("rankCandidates", () => {
  it("bevorzugt Einträge, die mehr vom Namen abdecken, bei Gleichstand den kürzeren Namen", () => {
    const rows = [
      { code: "A", name: "Plimme Kuchen mit Zorbel und Quimbe", search: "plimme kuchen mit zorbel und quimbe" },
      { code: "B", name: "Zorbel, roh", search: "zorbel roh" },
      { code: "C", name: "Quimbe", search: "quimbe" },
      { code: "D", name: "Zorbelplimme, gekocht", search: "zorbelplimme gekocht" },
    ];
    const ranked = rankCandidates("Zorbelplimme", rows, 3).map((r) => r.code);
    expect(ranked[0]).toBe("D");
    expect(ranked).not.toContain("C");
  });

  it("ganzes Wort schlägt Wortanfang, Wortanfang schlägt Wortteil", () => {
    const rows = [
      { code: "A", name: "Plimmzorbel", search: "plimmzorbel" },
      { code: "B", name: "Zorbelkuchen", search: "zorbelkuchen" },
      { code: "C", name: "Zorbel frisch, ungesüßt, pasteurisiert", search: "zorbel frisch ungesusst pasteurisiert" },
    ];
    expect(rankCandidates("Zorbel", rows).map((r) => r.code)).toEqual(["C", "B", "A"]);
  });

  it("findet getrennt geschriebene Namen und wertet Einzahl wie einen vollen Treffer", () => {
    const rows = [
      { code: "A", name: "Zorbelplimmekuchen", search: "zorbelplimmekuchen" },
      { code: "B", name: "Zorbel Plimme", search: "zorbel plimme" },
      { code: "C", name: "Quimbenauflauf mit Ei", search: "quimbenauflauf mit ei" },
      { code: "D", name: "Quimbe", search: "quimbe" },
    ];
    expect(rankCandidates("Zorbelplimme", rows)[0].code).toBe("B");
    expect(rankCandidates("Quimben", rows)[0].code).toBe("D");
  });
});

describe("Suche: Schreibweisen und Wortteile (Bug Brokkoli, 27.11.2026)", () => {
  it("sucht bei abweichender BLS-Schreibweise auch nach der BLS-Form", () => {
    expect(searchFragments("Brokkoli")).toContain("broccoli");
  });

  it("findet die BLS-Schreibweise und nicht Einträge, in denen nur ein Wortteil mitten im Wort steckt", () => {
    const rows = [
      { code: "A", name: "Printen schokoliert", search: "printen schokoliert" },
      { code: "B", name: "Broccoli roh", search: "broccoli roh" },
    ];
    expect(rankCandidates("Brokkoli", rows).map((r) => r.code)).toEqual(["B"]);
  });

  it("Wortteile zählen nur an einer Wortgrenze, nicht mitten im Wort", () => {
    const rows = [
      { code: "A", name: "Glumpkorbsaft", search: "glumpkorbsaft" }, // "korb" mitten im Wort
      { code: "B", name: "Schplimmer", search: "schplimmer" }, // "plimm" mitten im Wort
      { code: "C", name: "Glumpkorb", search: "glumpkorb" }, // Wortende
      { code: "D", name: "Plimmsuppe", search: "plimmsuppe" }, // Wortanfang
      { code: "E", name: "Glump Korb", search: "glump korb" }, // getrennt geschrieben, Wortende
      { code: "F", name: "Speiseplimm roh", search: "speiseplimm roh" }, // Wortanfang der Zutat = Wortende im BLS (Zwiebel|würfel ↔ Speise|zwiebel)
    ];
    const ranked = rankCandidates("Plimmkorb", rows).map((r) => r.code);
    expect(ranked).toEqual(expect.arrayContaining(["C", "D", "E", "F"]));
    expect(ranked).not.toContain("A");
    expect(ranked).not.toContain("B");
  });
});

describe("applySubstitutions", () => {
  const sub = (ingredientKey: string, replacement: string, userId = 1) => ({ ingredientKey, userId, replacement });

  it("ersetzt die Zeile durch den freigegebenen Ersatz mit eigener Menge", () => {
    const { ingredients, replaced } = applySubstitutions([ing(2, null, "Zorbeln"), ing(100, "g", "Quimben")], [sub("zorbeln", "150 g Plimme")]);
    expect(ingredients).toEqual([ing(150, "g", "Plimme"), ing(100, "g", "Quimben")]);
    expect(replaced).toEqual([{ from: "Zorbeln", to: "150 g Plimme" }]);
  });

  it("Ersatz ohne Menge übernimmt Menge und Einheit des Originals", () => {
    const { ingredients } = applySubstitutions([ing(2, "EL", "Zorbelmus", 3)], [sub("zorbelmus", "Plimmenmus")]);
    expect(ingredients).toEqual([ing(2, "EL", "Plimmenmus", 3)]);
  });

  it("Überschriften und Zutaten ohne Ersatz bleiben unverändert", () => {
    const heading: Ingredient = { quantity: null, quantityMax: null, unit: null, name: "Für den Teig", heading: true };
    const list = [heading, ing(1, null, "Quimbe")];
    expect(applySubstitutions(list, [sub("zorbeln", "Plimme")])).toEqual({ ingredients: list, replaced: [] });
  });

  it("mehrere Personen mit verschiedenem Ersatz: der Ersatz der Person mit der kleinsten ID zählt", () => {
    const { ingredients } = applySubstitutions([ing(2, null, "Zorbeln")], [sub("zorbeln", "3 Quimben", 7), sub("zorbeln", "1 Plimme", 2)]);
    expect(ingredients).toEqual([ing(1, null, "Plimme")]);
  });

  it("gleiche Zutat zweimal im Rezept wird beide Male ersetzt, aber nur einmal genannt", () => {
    const { ingredients, replaced } = applySubstitutions([ing(1, null, "Zorbel"), ing(2, null, "Zorbel")], [sub("zorbel", "Plimme")]);
    expect(ingredients.map((i) => i.name)).toEqual(["Plimme", "Plimme"]);
    expect(replaced).toHaveLength(1);
  });
});

describe("Mikronährwerte (Spec 11)", () => {
  const micros = { fiber: 4, magnesium: 50, calcium: 100, iron: 2, potassium: 300, vitaminC: 10, folate: 40, vitaminB12: 0.5 }; // je 100 g

  it("summiert die 8 Werte pro Portion wie die Makros", () => {
    const mappings = new Map([
      ["zorbel", mapping({ food: { ...food, micros } })],
      ["plimm", mapping({ grams: { "": 100 }, food: { ...food, micros } })],
    ]);
    const result = computeNutrition([ing(200, "g", "Zorbel"), ing(2, null, "Plimm")], mappings, 4);
    // 400 g gesamt → 4 × Wert je 100 g, geteilt durch 4 Portionen = Wert je 100 g
    expect(result.micros).toEqual(micros);
  });

  it("null, wenn ein gezählter Eintrag noch keine Mikro-Werte hat (vor dem Import)", () => {
    const mappings = new Map([
      ["zorbel", mapping({ food: { ...food, micros } })],
      ["plimm", mapping({ grams: { "": 100 } })],
    ]);
    expect(computeNutrition([ing(200, "g", "Zorbel"), ing(2, null, "Plimm")], mappings, 2).micros).toBeNull();
  });

  it("nicht mitrechnen und fehlende Zutaten stören die Mikros nicht", () => {
    const mappings = new Map([
      ["zorbel", mapping({ food: { ...food, micros } })],
      ["quimbe", mapping({ blsCode: null, skip: true, food: null })],
    ]);
    const result = computeNutrition([ing(100, "g", "Zorbel"), ing(1, null, "Quimbe"), ing(1, null, "Glumpf")], mappings, 1);
    expect(result.micros).toEqual(micros);
    expect(result.complete).toBe(false);
  });

  it("ohne gezählte Zutat keine Mikros", () => {
    expect(computeNutrition([], new Map(), 2).micros).toBeNull();
  });

  it("dailyPercent: Anteil am DGE-Referenzwert, gerundet", () => {
    expect(MICROS.map((m) => m.key)).toEqual(["fiber", "magnesium", "calcium", "iron", "potassium", "vitaminC", "folate", "vitaminB12"]);
    expect(dailyPercent("magnesium", 35)).toBe(10); // 350 mg
    expect(dailyPercent("iron", 8)).toBe(50); // 16 mg
    expect(dailyPercent("vitaminB12", 1)).toBe(25); // 4 µg
    expect(dailyPercent("fiber", 7.4)).toBe(25); // 30 g
  });
});

describe("computeNutrition: Ist das Ergebnis aussagekräftig?", () => {
  const known = { blsCode: "X", skip: false, grams: {}, food: { kcal: 20, protein: 1, fat: 0, carbs: 1, sugar: 0 } };
  const line = (name: string, quantity: number | null) => ({ quantity, quantityMax: null, unit: quantity === null ? null : "g", name });

  it("nein, wenn mindestens die Hälfte der Zutaten mit Menge fehlt", () => {
    const list = [line("Zorbel", 100), line("Plimm", 100), line("Fump", null)];
    expect(computeNutrition(list, new Map([["zorbel", known]]), 2).meaningful).toBe(false);
    expect(computeNutrition(list, new Map(), 2).meaningful).toBe(false);
  });

  it("ja, wenn nur wenig oder nur Gewürze ohne Menge fehlen", () => {
    const list = [line("Zorbel", 100), line("Plimm", 100), line("Fump", null), line("Murks", null)];
    expect(computeNutrition(list, new Map([["zorbel", known], ["plimm", known]]), 2).meaningful).toBe(true);
  });
});
