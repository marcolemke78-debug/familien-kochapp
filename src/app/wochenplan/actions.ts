"use server";
// Spec 09: Rezept einplanen, Eintrag entfernen, Woche an Bring schicken.
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { bringDeeplinkUrl } from "@/lib/bring";
import { isIsoDate, isPlanMeal, weekStart, type PlanMeal } from "@/lib/meal-plan";
import { createWeekExport, listWeek, planRecipe, removeEntry, weekShoppingList } from "@/lib/meal-plan-store";

export type PlanResult = { ok: true } | { ok: false; error: string };
export type WeekBringResult = { ok: true; url: string } | { ok: false; error: string };

const NOT_LOGGED_IN = "Du bist nicht mehr angemeldet. Bitte lade die Seite neu.";
const FAILED = "Das hat nicht geklappt. Bitte versuch es noch einmal.";

const isoDate = z.string().refine(isIsoDate);
const planSchema = z.object({
  date: isoDate,
  meal: z.custom<PlanMeal>((v) => typeof v === "string" && isPlanMeal(v)),
  recipeId: z.number().int().positive(),
  servings: z.number().int().min(1).max(50),
});

export async function planRecipeAction(input: { date: string; meal: string; recipeId: number; servings: number }): Promise<PlanResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: NOT_LOGGED_IN };
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Ungültige Angabe." };
  try {
    const { date, meal, recipeId, servings } = parsed.data;
    if (!(await planRecipe(date, meal, recipeId, servings, user.id))) return { ok: false, error: "Dieses Rezept gibt es nicht mehr." };
    revalidatePath("/wochenplan");
    return { ok: true };
  } catch {
    return { ok: false, error: FAILED };
  }
}

export async function removeEntryAction(id: number): Promise<PlanResult> {
  if (!(await getCurrentUser())) return { ok: false, error: NOT_LOGGED_IN };
  if (!z.number().int().positive().safeParse(id).success) return { ok: false, error: "Ungültige Angabe." };
  try {
    await removeEntry(id); // schon weg ist auch ok
    revalidatePath("/wochenplan");
    return { ok: true };
  } catch {
    return { ok: false, error: FAILED };
  }
}

export async function createWeekBringLink(start: string): Promise<WeekBringResult> {
  if (!(await getCurrentUser())) return { ok: false, error: NOT_LOGGED_IN };
  if (!isoDate.safeParse(start).success || weekStart(start) !== start) return { ok: false, error: "Ungültige Angabe." };
  try {
    if ((await weekShoppingList(await listWeek(start))).length === 0)
      return { ok: false, error: "In dieser Woche ist noch nichts eingeplant." };
    const token = await createWeekExport(start);
    const host = (await headers()).get("host") ?? "";
    const protocol = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https";
    // Mengen sind schon auf die geplanten Portionen gerechnet, Bring soll nichts mehr umrechnen
    return { ok: true, url: bringDeeplinkUrl(`${protocol}://${host}/bring/${token}`, 1, 1) };
  } catch {
    return { ok: false, error: FAILED };
  }
}
