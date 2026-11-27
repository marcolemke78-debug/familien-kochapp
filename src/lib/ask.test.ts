import { describe, it, expect } from "vitest";
import { askUserText, allergenWarnings, noteInputSchema, questionSchema, ASK_SYSTEM_PROMPT } from "./ask";
import type { AllergenRule } from "./allergens";

// Erfundene Allergene und Rezepte, echte stehen nur in D1.
const rules: AllergenRule[] = [
  { id: 1, userId: 1, name: "Zorbel", synonyms: ["Plimm"], mode: "always" },
  { id: 2, userId: 2, name: "Quimbe", synonyms: [], mode: "raw_only" },
];
const names = new Map([
  [1, "Testperson A"],
  [2, "Testperson B"],
]);

describe("askUserText", () => {
  it("enthält Rezept und Frage, aber kein Allergie-Profil", () => {
    const text = askUserText(
      { title: "Testtopf", servings: 4, ingredients: ["500 g Testblatt", "1 Testzwiebel"], steps: ["Alles mischen.", "Kochen."] },
      "Geht auch TK-Testblatt?",
    );
    expect(text).toContain("Rezept: Testtopf");
    expect(text).toContain("Portionen: 4");
    expect(text).toContain("- 500 g Testblatt");
    expect(text).toContain("2. Kochen.");
    expect(text).toContain("Frage: Geht auch TK-Testblatt?");
    expect(text).not.toContain("Zorbel");
  });

  it("System-Prompt behandelt das Rezept nur als Material", () => {
    expect(ASK_SYSTEM_PROMPT).toContain("nur Material");
  });
});

describe("questionSchema", () => {
  it("trimmt und begrenzt die Länge", () => {
    expect(questionSchema.parse("  Geht das?  ")).toBe("Geht das?");
    expect(questionSchema.safeParse("ab").success).toBe(false);
    expect(questionSchema.safeParse("x".repeat(301)).success).toBe(false);
  });
});

describe("noteInputSchema", () => {
  it("akzeptiert Frage und Antwort in den Grenzen", () => {
    expect(noteInputSchema.parse({ question: " Geht das? ", answer: " Ja. " })).toEqual({ question: "Geht das?", answer: "Ja." });
  });

  it("lehnt leere oder zu lange Antworten ab", () => {
    expect(noteInputSchema.safeParse({ question: "Geht das?", answer: "  " }).success).toBe(false);
    expect(noteInputSchema.safeParse({ question: "Geht das?", answer: "x".repeat(4001) }).success).toBe(false);
  });
});

describe("allergenWarnings", () => {
  it("nennt Allergen und Person, wenn die Antwort einen Begriff aus einem Profil enthält", () => {
    expect(allergenWarnings("Statt Testblatt geht auch Plimm-Creme.", rules, names)).toEqual(["Zorbel (Testperson A)"]);
  });

  it("meldet auch nur-roh-Allergene, weil im Text unklar ist, ob roh", () => {
    expect(allergenWarnings("Dazu passen Quimben.", rules, names)).toEqual(["Quimbe (Testperson B)"]);
  });

  it("meldet jede Regel nur einmal und ist leer ohne Treffer", () => {
    expect(allergenWarnings("Zorbel, Zorbel und nochmal Zorbel", rules, names)).toEqual(["Zorbel (Testperson A)"]);
    expect(allergenWarnings("Nimm einfach mehr Testblatt.", rules, names)).toEqual([]);
    expect(allergenWarnings("Zorbel", [], names)).toEqual([]);
  });
});
