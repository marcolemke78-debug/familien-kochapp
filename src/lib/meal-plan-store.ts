// Spec 09: Datenzugriff auf D1 für den Wochenplan und den Wochen-Export für Bring.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { EXPORT_MINUTES, newExportToken } from "./bring";
import { addDays, shoppingList, type PlanMeal } from "./meal-plan";
import type { Ingredient } from "./ingredients";
import { listAllergenData } from "./allergen-store";
import { listIngredientsForNutrition } from "./nutrition-store";
import { applySubstitutions } from "./nutrition";

export type PlanEntry = {
  id: number;
  date: string;
  meal: PlanMeal;
  recipeId: number | null; // null = Rezept wurde gelöscht
  title: string;
  servings: number; // geplante Portionen
  baseServings: number | null; // Portionen im Rezept, null = gelöscht
  photoKey: string | null;
};

async function db() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/** Alle Einträge der Woche ab Montag start */
export async function listWeek(start: string): Promise<PlanEntry[]> {
  const { results } = await (
    await db()
  )
    .prepare(
      `SELECT p.id, p.plan_date, p.meal, p.recipe_id, COALESCE(r.title, p.recipe_title) AS title, p.servings, r.servings AS base_servings, r.photo_key
       FROM meal_plan p LEFT JOIN recipes r ON r.id = p.recipe_id
       WHERE p.plan_date BETWEEN ?1 AND ?2 ORDER BY p.plan_date`,
    )
    .bind(start, addDays(start, 6))
    .all<{
      id: number;
      plan_date: string;
      meal: PlanMeal;
      recipe_id: number | null;
      title: string;
      servings: number;
      base_servings: number | null;
      photo_key: string | null;
    }>();
  return results.map((r) => ({
    id: r.id,
    date: r.plan_date,
    meal: r.meal,
    recipeId: r.recipe_id,
    title: r.title,
    servings: r.servings,
    baseServings: r.base_servings,
    photoKey: r.photo_key,
  }));
}

/** Rezept einplanen. Ist Tag + Mahlzeit schon belegt, wird der Eintrag ersetzt. false = Rezept fehlt */
export async function planRecipe(date: string, meal: PlanMeal, recipeId: number, servings: number, userId: number): Promise<boolean> {
  const result = await (
    await db()
  )
    .prepare(
      `INSERT INTO meal_plan (plan_date, meal, recipe_id, recipe_title, servings, created_by)
       SELECT ?1, ?2, id, title, ?4, ?5 FROM recipes WHERE id = ?3
       ON CONFLICT (plan_date, meal) DO UPDATE SET
         recipe_id = excluded.recipe_id, recipe_title = excluded.recipe_title, servings = excluded.servings,
         created_by = excluded.created_by, created_at = datetime('now')`,
    )
    .bind(date, meal, recipeId, servings, userId)
    .run();
  return result.meta.changes > 0;
}

/** Jede Person der Familie darf jeden Eintrag entfernen. false = nichts gelöscht */
export async function removeEntry(id: number): Promise<boolean> {
  const result = await (await db()).prepare(`DELETE FROM meal_plan WHERE id = ?1`).bind(id).run();
  return result.meta.changes > 0;
}

/** Export-Adresse für die Woche anlegen, abgelaufene dabei wegräumen */
export async function createWeekExport(start: string): Promise<string> {
  const database = await db();
  const token = newExportToken();
  await database.batch([
    database.prepare(`DELETE FROM bring_week_exports WHERE expires_at <= datetime('now')`),
    database
      .prepare(`INSERT INTO bring_week_exports (token, week_start, expires_at) VALUES (?1, ?2, datetime('now', ?3))`)
      .bind(token, start, `+${EXPORT_MINUTES} minutes`),
  ]);
  return token;
}

/** Wochenstart zur Export-Adresse, null wenn unbekannt oder abgelaufen */
export async function findWeekExport(token: string): Promise<string | null> {
  const row = await (
    await db()
  )
    .prepare(`SELECT week_start FROM bring_week_exports WHERE token = ?1 AND expires_at > datetime('now')`)
    .bind(token)
    .first<{ week_start: string }>();
  return row?.week_start ?? null;
}

/**
 * Einkaufsliste zu den Einträgen einer Woche, mit freigegebenem Ersatz (ein Topf für alle, wie beim einzelnen Rezept).
 * Gelöschte Rezepte fallen weg. Lädt alle Zutaten gebündelt: feste Zahl an D1-Abfragen, egal wie voll die Woche ist.
 */
export async function weekShoppingList(entries: PlanEntry[]): Promise<Ingredient[]> {
  const planned = entries.filter((e) => e.recipeId !== null && e.baseServings !== null);
  if (planned.length === 0) return [];
  const [ingredients, { approved }] = await Promise.all([listIngredientsForNutrition(), listAllergenData()]);
  return shoppingList(
    planned.map((e) => {
      const id = e.recipeId as number;
      return {
        ingredients: applySubstitutions(ingredients.get(id) ?? [], approved.get(id) ?? []).ingredients,
        baseServings: e.baseServings as number,
        servings: e.servings,
      };
    }),
  );
}
