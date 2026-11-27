import { describe, it, expect } from "vitest";
import { parseFilters, buildFilterSql, filterHref, hasFilters, EMPTY_FILTERS } from "./recipe-query";
import { cooksWithoutDevice } from "./recipe-meta";

describe("parseFilters", () => {
  it("liest Mahlzeit, Merkmal, Gerät und Suchtext aus der URL", () => {
    expect(parseFilters({ mahlzeit: "abend,fruehstueck", merkmal: "schnell", geraet: "airfryer", naehrwert: "lowcarb", q: "  Nudeln " })).toEqual({
      meals: ["abend", "fruehstueck"],
      traits: ["schnell"],
      devices: ["airfryer"],
      nutrition: ["lowcarb"],
      q: "Nudeln",
    });
  });

  it("ignoriert unbekannte Werte und doppelte Angaben ohne Fehler", () => {
    expect(parseFilters({ mahlzeit: "abend,gibtsnicht,abend", merkmal: "schnell", geraet: "mikrowelle", foo: "bar" })).toEqual({
      meals: ["abend"],
      traits: ["schnell"],
      devices: [],
      nutrition: [],
      q: "",
    });
  });

  it("verträgt mehrfach angegebene Parameter und Unsinn", () => {
    expect(parseFilters({ mahlzeit: ["abend", "backen"], q: ["a", "b"] })).toMatchObject({ meals: ["abend", "backen"], q: "a" });
    expect(parseFilters({ merkmal: "abend" }).traits).toEqual([]); // Mahlzeit im falschen Feld
    expect(parseFilters({ q: "x".repeat(500) }).q).toHaveLength(100);
  });
});

describe("buildFilterSql", () => {
  it("liefert ohne Filter keine Bedingung", () => {
    expect(buildFilterSql(EMPTY_FILTERS)).toEqual({ where: "", params: [] });
  });

  it("verknüpft Gruppen mit UND und Werte innerhalb einer Gruppe mit ODER", () => {
    const { where, params } = buildFilterSql({ meals: ["abend", "backen"], traits: ["schnell"], devices: ["tm6"], nutrition: [], q: "" });
    expect(where.match(/ AND /g)?.length).toBeGreaterThanOrEqual(2);
    expect(where).toContain("IN (?, ?)");
    expect(params).toEqual(["abend", "backen", "schnell", "tm6"]);
  });

  it("sucht in Titel und Zutaten, auch mit großem Anfangsbuchstaben bei Umlauten", () => {
    const { where, params } = buildFilterSql({ meals: [], traits: [], devices: [], nutrition: [], q: "öl" });
    expect(where).toContain("LIKE");
    expect(params).toEqual(["%öl%", "%Öl%", "%öl%", "%Öl%"]);
  });

  it("behandelt % und _ im Suchtext als normale Zeichen und baut nie Nutzertext ins SQL ein", () => {
    const { where, params } = buildFilterSql({ meals: [], traits: [], devices: [], nutrition: [], q: "50%_'; DROP TABLE recipes;--" });
    expect(where).not.toContain("DROP");
    expect(params[0]).toBe("%50\\%\\_'; drop table recipes;--%"); // kleingeschrieben, Platzhalter entschärft
  });
});

describe("filterHref", () => {
  it("schaltet einen Chip an und aus und behält die übrigen Filter", () => {
    const current = { meals: ["abend" as const], traits: [], devices: [], nutrition: [], q: "nudel" };
    expect(filterHref(current, "devices", "tm6")).toBe("/?mahlzeit=abend&geraet=tm6&q=nudel");
    expect(filterHref(current, "nutrition", "lowcarb")).toBe("/?mahlzeit=abend&naehrwert=lowcarb&q=nudel");
    expect(filterHref(current, "meals", "abend")).toBe("/?q=nudel");
    expect(filterHref(EMPTY_FILTERS, "meals", "abend")).toBe("/?mahlzeit=abend");
  });

  it("erkennt, ob Filter aktiv sind", () => {
    expect(hasFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasFilters({ ...EMPTY_FILTERS, q: "x" })).toBe(true);
    expect(hasFilters({ ...EMPTY_FILTERS, nutrition: ["lowcarb"] })).toBe(true);
  });
});

describe("Herd & Ofen (Spec 11)", () => {
  it("liest geraet=ohne aus der URL", () => {
    expect(parseFilters({ geraet: "ohne,tm6" }).devices).toEqual(["ohne", "tm6"]);
  });

  it("filtert Rezepte ohne Original-Gerät, KI-Varianten zählen nicht als Gerät", () => {
    const { where, params } = buildFilterSql({ ...EMPTY_FILTERS, devices: ["ohne"] });
    expect(where).toContain("NOT EXISTS (SELECT 1 FROM recipe_devices d WHERE d.recipe_id = r.id AND d.converted_at IS NULL)");
    expect(params).toEqual([]);
  });

  it("verknüpft ohne Gerät und TM6 mit ODER", () => {
    const { where, params } = buildFilterSql({ ...EMPTY_FILTERS, devices: ["ohne", "tm6"] });
    expect(where).toMatch(/\(EXISTS .* OR NOT EXISTS .*\)/);
    expect(params).toEqual(["tm6"]);
  });

  it("cooksWithoutDevice: nur Rezepte ohne Original-Geräteangabe", () => {
    expect(cooksWithoutDevice([])).toBe(true);
    expect(cooksWithoutDevice([{ convertedAt: "2026-11-27 10:00:00" }])).toBe(true); // nur KI-Variante
    expect(cooksWithoutDevice([{ convertedAt: null }])).toBe(false);
  });
});
