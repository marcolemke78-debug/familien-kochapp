// Spec 09: Wochenplan. Reine Logik ohne Datenbank: Datumsrechnung und Einkaufsliste der Woche.
// Datum immer als Text "JJJJ-MM-TT" (wie in D1), gerechnet wird in UTC, damit keine Zeitzone dazwischenfunkt.
import { ingredientKey } from "./allergens";
import type { Ingredient } from "./ingredients";
import { scaleIngredient } from "./scale";

// Mahlzeiten im Plan. Die Werte stehen so auch in der CHECK-Regel von migrations/0011_meal_plan.sql.
export const PLAN_MEALS = [
  { value: "fruehstueck", label: "Frühstück" },
  { value: "mittag", label: "Mittag" },
  { value: "abend", label: "Abend" },
  { value: "zwischendurch", label: "Zwischendurch" },
] as const;
export type PlanMeal = (typeof PLAN_MEALS)[number]["value"];

export function isPlanMeal(value: string): value is PlanMeal {
  return PLAN_MEALS.some((m) => m.value === value);
}

export function mealLabel(value: PlanMeal): string {
  return PLAN_MEALS.find((m) => m.value === value)?.label ?? value;
}

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);

/** true nur für echte Tage im Format JJJJ-MM-TT (also nicht "2026-02-30") */
export function isIsoDate(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(toDate(text).getTime()) && toIso(toDate(text)) === text;
}

export function addDays(iso: string, days: number): string {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** Montag der Woche, in der der Tag liegt */
export function weekStart(iso: string): string {
  const weekday = (toDate(iso).getUTCDay() + 6) % 7; // Montag = 0 … Sonntag = 6
  return addDays(iso, -weekday);
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Heutiges Datum in deutscher Zeit. Der Worker läuft in UTC und hätte montags kurz nach Mitternacht sonst noch Sonntag. */
export function todayInBerlin(now: Date = new Date()): string {
  // formatToParts statt format: unabhängig davon, wie ein Browser das Datum zusammensetzt
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

/** "Mo, 07.12." */
export function formatDay(iso: string): string {
  return `${WEEKDAYS[toDate(iso).getUTCDay()]}, ${dayMonth(iso)}`;
}

/** "07.12.–13.12." */
export function weekTitle(start: string): string {
  return `${dayMonth(start)}–${dayMonth(addDays(start, 6))}`;
}

export type ShoppingEntry = { ingredients: Ingredient[]; baseServings: number; servings: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Einkaufsliste der Woche: jedes Rezept auf die geplanten Portionen umrechnen, dann gleiche Zutaten
 * (gleicher Name, gleiche Einheit) zusammenzählen. Verschiedene Einheiten bleiben getrennte Zeilen.
 * Zutaten ohne Menge stehen nur einmal drin, und gar nicht, wenn es sie auch mit Menge gibt.
 */
export function shoppingList(entries: ShoppingEntry[]): Ingredient[] {
  const merged = new Map<string, Ingredient>();
  const withoutAmount = new Map<string, Ingredient>();

  for (const { ingredients, baseServings, servings } of entries) {
    for (const original of ingredients) {
      if (original.heading) continue;
      const item = scaleIngredient(original, servings / baseServings);
      const name = ingredientKey(item.name);
      if (item.quantity === null) {
        if (!withoutAmount.has(name)) withoutAmount.set(name, { quantity: null, quantityMax: null, unit: null, name: item.name });
        continue;
      }
      const key = `${name}|${(item.unit ?? "").toLowerCase()}`;
      const prev = merged.get(key);
      if (!prev || prev.quantity === null) {
        merged.set(key, { quantity: item.quantity, quantityMax: item.quantityMax, unit: item.unit, name: item.name });
        continue;
      }
      const hasRange = prev.quantityMax !== null || item.quantityMax !== null;
      merged.set(key, {
        ...prev,
        quantity: round2(prev.quantity + item.quantity),
        quantityMax: hasRange ? round2((prev.quantityMax ?? prev.quantity) + (item.quantityMax ?? item.quantity)) : null,
      });
    }
  }

  const withAmountNames = new Set([...merged.keys()].map((k) => k.split("|")[0]));
  const rest = [...withoutAmount].filter(([name]) => !withAmountNames.has(name)).map(([, item]) => item);
  // Reihenfolge: wie zuerst aufgetaucht. Mengen-Zeilen und Zeilen ohne Menge getrennt gesammelt, darum hier wieder einsortiert.
  const order = new Map<string, number>();
  let i = 0;
  for (const { ingredients } of entries) {
    for (const ing of ingredients) if (!ing.heading && !order.has(ingredientKey(ing.name))) order.set(ingredientKey(ing.name), i++);
  }
  return [...merged.values(), ...rest].sort((a, b) => (order.get(ingredientKey(a.name)) ?? 0) - (order.get(ingredientKey(b.name)) ?? 0));
}
