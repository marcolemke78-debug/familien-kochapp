// Spec 07: Nährwerte pro Portion. Reine Logik ohne Datenbank.
// Werte je 100 g kommen aus dem BLS 4.0 (Max Rubner-Institut, CC BY 4.0), die Zuordnung aus ingredient_nutrition.
import { ingredientKey, termForms, tokenize, type ApprovedSubstitution } from "./allergens";
import { parseIngredientLine, type Ingredient } from "./ingredients";

export type NutrientValues = { kcal: number; protein: number; fat: number; carbs: number; sugar: number };

// Spec 11: Mikronährwerte aus dem BLS 4.0. ref = DGE-Referenzwert pro Tag, Erwachsene 25–<51 J.
// (dge.de/wissenschaft/referenzwerte, gelesen 27.11.2026); unterscheiden sich Frauen und Männer, gilt der höhere Wert.
export const MICROS = [
  { key: "fiber", label: "Ballaststoffe", unit: "g", ref: 30 },
  { key: "magnesium", label: "Magnesium", unit: "mg", ref: 350 },
  { key: "calcium", label: "Calcium", unit: "mg", ref: 1000 },
  { key: "iron", label: "Eisen", unit: "mg", ref: 16 },
  { key: "potassium", label: "Kalium", unit: "mg", ref: 4000 },
  { key: "vitaminC", label: "Vitamin C", unit: "mg", ref: 110 },
  { key: "folate", label: "Folat", unit: "µg", ref: 300 },
  { key: "vitaminB12", label: "Vitamin B12", unit: "µg", ref: 4 },
] as const;
export type MicroKey = (typeof MICROS)[number]["key"];
export type MicroValues = Record<MicroKey, number>;

/** Anteil am DGE-Referenzwert pro Tag in Prozent, ganzzahlig gerundet */
export function dailyPercent(key: MicroKey, value: number): number {
  const ref = MICROS.find((m) => m.key === key)!.ref;
  return Math.round((value / ref) * 100);
}

// Werte je 100 g. micros fehlt (null), solange der BLS-Import ohne Mikro-Spalten lief.
export type FoodValues = NutrientValues & { micros?: MicroValues | null };

export type NutritionMapping = {
  blsCode: string | null;
  skip: boolean; // "nicht mitrechnen" (Wasser, Salz nach Geschmack)
  grams: Record<string, number>; // Gramm je Einheit, Schlüssel aus unitKey()
  food: FoodValues | null; // Werte je 100 g des BLS-Eintrags
};

export type NutritionResult = {
  perServing: NutrientValues;
  micros: MicroValues | null; // pro Portion; null, wenn ein gezählter Eintrag keine Mikro-Werte hat
  missing: string[]; // Zutaten, die (noch) nicht gerechnet werden können
  complete: boolean;
  mapped: number; // Zutaten mit gespeicherter Zuordnung
  meaningful: boolean; // false, wenn mindestens die Hälfte der Zutaten mit Menge fehlt: Dann wäre "mind. 16 kcal" irreführend
};

export const LOW_CARB_MAX_CARBS = 20; // g pro Portion, mit Marco festgelegt (Spec 07)

const NUTRIENTS = ["kcal", "protein", "fat", "carbs", "sugar"] as const;
const FIXED_GRAMS: Record<string, number> = { g: 1, mg: 0.001, kg: 1000 };
const ML: Record<string, number> = { ml: 1, cl: 10, dl: 100, l: 1000 };
const PIECE = new Set(["", "stk", "stuck", "stück"]);

/** Schlüssel für "Gramm je Einheit": "" = Stück, "ml" für alle Volumen, sonst die Einheit klein */
export function unitKey(unit: string | null): string {
  const u = (unit ?? "").toLowerCase().replace(/\.$/, "");
  if (PIECE.has(u)) return "";
  if (u in ML) return "ml";
  return u;
}

/** Menge in Gramm, oder null, wenn Menge oder Umrechnung fehlt. Spanne "2–3" = Mittelwert. */
export function ingredientGrams(ingredient: Ingredient, grams: Record<string, number>): number | null {
  if (ingredient.quantity === null) return null;
  const amount = ingredient.quantityMax === null ? ingredient.quantity : (ingredient.quantity + ingredient.quantityMax) / 2;
  const u = (ingredient.unit ?? "").toLowerCase();
  if (u in FIXED_GRAMS) return amount * FIXED_GRAMS[u];
  const perUnit = grams[unitKey(ingredient.unit)];
  if (perUnit === undefined || !(perUnit > 0)) return null;
  return u in ML ? amount * ML[u] * perUnit : amount * perUnit;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeNutrition(ingredients: Ingredient[], mappings: Map<string, NutritionMapping>, servings: number): NutritionResult {
  const total: NutrientValues = { kcal: 0, protein: 0, fat: 0, carbs: 0, sugar: 0 };
  const microTotal = Object.fromEntries(MICROS.map((m) => [m.key, 0])) as MicroValues;
  let microsKnown = true;
  let summed = 0;
  const missing: string[] = [];
  let mapped = 0;
  let counted = 0;
  let measured = 0;
  let measuredMissing = 0;
  for (const ing of ingredients) {
    if (ing.heading) continue;
    counted++;
    if (ing.quantity !== null) measured++;
    const m = mappings.get(ingredientKey(ing.name));
    if (m) mapped++;
    if (m?.skip) continue;
    const g = m?.food ? ingredientGrams(ing, m.grams) : null;
    if (!m?.food || g === null) {
      missing.push(ing.name);
      if (ing.quantity !== null) measuredMissing++;
      continue;
    }
    for (const n of NUTRIENTS) total[n] += (m.food[n] * g) / 100;
    summed++;
    const micros = m.food.micros;
    if (!micros) microsKnown = false;
    else for (const { key } of MICROS) microTotal[key] += (micros[key] * g) / 100;
  }
  const portions = servings > 0 ? servings : 1;
  const perServing = Object.fromEntries(NUTRIENTS.map((n) => [n, round1(total[n] / portions)])) as NutrientValues;
  const micros =
    microsKnown && summed > 0 ? (Object.fromEntries(MICROS.map(({ key }) => [key, round1(microTotal[key] / portions)])) as MicroValues) : null;
  return { perServing, micros, missing, complete: counted > 0 && missing.length === 0, mapped, meaningful: mapped > 0 && (measured === 0 || measuredMissing < measured / 2) };
}

/**
 * Freigegebenen Ersatz einrechnen: Gekocht wird ein Topf für alle, also gilt der Ersatz für das ganze Rezept.
 * Ersatz mit Menge ("150 g Joghurt") ersetzt die Zeile, Ersatz ohne Menge übernimmt Menge und Einheit des Originals.
 * Haben mehrere Personen verschiedenen Ersatz für dieselbe Zutat, zählt der mit der kleinsten Personen-ID.
 */
export function applySubstitutions(
  ingredients: Ingredient[],
  approved: ApprovedSubstitution[],
): { ingredients: Ingredient[]; replaced: { from: string; to: string }[] } {
  const byKey = new Map<string, ApprovedSubstitution>();
  for (const s of [...approved].sort((a, b) => a.userId - b.userId)) {
    if (!byKey.has(s.ingredientKey)) byKey.set(s.ingredientKey, s);
  }
  const replaced: { from: string; to: string }[] = [];
  const seen = new Set<string>();
  const result = ingredients.map((ing) => {
    if (ing.heading) return ing;
    const key = ingredientKey(ing.name);
    const sub = byKey.get(key);
    if (!sub) return ing;
    if (!seen.has(key)) {
      seen.add(key);
      replaced.push({ from: ing.name, to: sub.replacement });
    }
    const parsed = parseIngredientLine(sub.replacement);
    if (parsed.quantity === null) return { quantity: ing.quantity, quantityMax: ing.quantityMax, unit: ing.unit, name: parsed.name };
    return { quantity: parsed.quantity, quantityMax: parsed.quantityMax, unit: parsed.unit, name: parsed.name };
  });
  return { ingredients: result, replaced };
}

export function isLowCarb(result: NutritionResult): boolean {
  return result.complete && result.perServing.carbs <= LOW_CARB_MAX_CARBS;
}

// Wörter, die bei der Suche nur stören
const STOPWORDS = new Set(["mit", "und", "oder", "von", "aus", "fur", "der", "die", "das", "ein", "eine", "etwa", "nach", "geschmack", "zum", "zur", "frisch", "frische", "klein", "gross", "evtl"]);
const MIN_FRAGMENT = 4;
const MIN_SPLIT_LENGTH = 7; // ab dieser Länge auch Wortanfänge/-enden suchen (zusammengesetzte Wörter)

// Der BLS schreibt manche Zutat anders als deutsche Rezepte. Nur echte Lücken (geprüft gegen BLS 4.0, 27.11.2026).
const BLS_SPELLINGS: Record<string, string> = { brokkoli: "broccoli" };

/** Wort plus BLS-Schreibweise, falls abweichend */
function tokenVariants(token: string): string[] {
  const variant = BLS_SPELLINGS[token];
  return variant ? [token, variant] : [token];
}

// "any" = ganzes Wort (auch mitten in Zusammensetzungen), "part" = Wortanfang/-ende der Zutat ("Dinkel…", "…mehl")
type Fragment = { text: string; at: "any" | "part" };

function tokenFragments(token: string): Fragment[] {
  const out = new Map<string, Fragment>();
  for (const variant of tokenVariants(token)) {
    for (const f of termForms(variant)) if (f.length >= MIN_FRAGMENT || f === variant) out.set(f, { text: f, at: "any" });
    if (variant.length >= MIN_SPLIT_LENGTH) {
      for (let len = MIN_FRAGMENT; len < variant.length; len++) {
        for (const f of [variant.slice(0, len), variant.slice(-len)]) if (!out.has(f)) out.set(f, { text: f, at: "part" });
      }
    }
  }
  return [...out.values()];
}

/**
 * Ein Wortteil zählt nur, wenn er im BLS-Namen an einer Wortgrenze anliegt (vorne oder hinten):
 * "zwiebel" passt zu "Speisezwiebel", "koli" aber nicht zu "schokoliert". Getrennt geschriebene Namen ("Hafer Flocken") zählen zusammen.
 */
function fragmentMatches(f: Fragment, words: string[], compact: string): boolean {
  if (f.at === "any") return compact.includes(f.text);
  return words.some((_, i) => words.slice(i).join("").startsWith(f.text) || words.slice(0, i + 1).join("").endsWith(f.text));
}

function searchTokens(name: string): string[] {
  return tokenize(name).filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !STOPWORDS.has(t));
}

/** Suchbegriffe für die BLS-Suche (SQL LIKE auf bls_foods.search ohne Leerzeichen) */
export function searchFragments(name: string): string[] {
  return [...new Set(searchTokens(name).flatMap((t) => tokenFragments(t).map((f) => f.text)))];
}

export type BlsRow = { code: string; name: string; search: string };

/**
 * Sortiert BLS-Treffer: je Wort zählt der längste gefundene Wortteil (Anteil am Wort),
 * bei Gleichstand gewinnt der kürzere, allgemeinere Name. Ohne Treffer fällt ein Eintrag weg.
 */
export function rankCandidates<T extends BlsRow>(name: string, rows: T[], limit = 20): T[] {
  const tokens = searchTokens(name).map((t) => ({ t, forms: new Set(tokenVariants(t).flatMap(termForms)), fragments: tokenFragments(t) }));
  return rows
    .map((row) => {
      const words = row.search.split(" ");
      const compact = words.join(""); // "Hafer Flocken" ↔ "Haferflocken"
      const firstWord = words[0];
      const head = tokenize(row.name.split(",")[0]).join(""); // Name bis zum ersten Komma, ohne Leerzeichen
      let score = 0;
      for (const { t, forms, fragments } of tokens) {
        // Einzahl/Mehrzahl gilt als ganzes Wort, sonst zählt der Anteil des längsten Wortteils
        const best = Math.max(
          0,
          ...fragments.filter((f) => fragmentMatches(f, words, compact)).map((f) => (forms.has(f.text) ? t.length : f.text.length)),
        );
        score += Math.min(best, t.length) / t.length;
        // Der BLS nennt das Grundlebensmittel zuerst: Bonus, wenn der Name damit beginnt ("Milch fettarm" vor "Buttermilch"),
        // noch mehr, wenn das erste Wort bzw. der Teil vor dem Komma genau die Zutat ist ("Hafer Flocken")
        if ([...forms].some((f) => compact.startsWith(f))) score += 0.5;
        if (forms.has(firstWord) || forms.has(head)) score += 0.5;
      }
      return { row, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.row.name.length - b.row.name.length)
    .slice(0, limit)
    .map((x) => x.row);
}
