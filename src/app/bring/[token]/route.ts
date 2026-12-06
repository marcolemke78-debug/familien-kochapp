// Spec 08: Rezeptseite für Bring, ohne Login (Cloudflare Access: Bypass nur für /bring/*).
// Enthält nur Titel, Portionen und Zutaten (mit freigegebenem Ersatz), kein Foto, keine Allergien.
// Ungültige oder abgelaufene Adressen: 404 ohne Hinweis, ob es das Rezept gibt.
import type { NextRequest } from "next/server";
import { isExportToken, recipeJsonLd } from "@/lib/bring";
import { findExport } from "@/lib/bring-store";
import { getRecipe } from "@/lib/recipes";
import { listApprovedSubstitutions } from "@/lib/allergen-store";
import { applySubstitutions } from "@/lib/nutrition";
import { formatIngredient, type Ingredient } from "@/lib/ingredients";
import { weekTitle } from "@/lib/meal-plan";
import { findWeekExport, listWeek, weekShoppingList } from "@/lib/meal-plan-store";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(_req: NextRequest, ctx: RouteContext<"/bring/[token]">) {
  const { token } = await ctx.params;
  const notFound = () =>
    new Response("Nicht gefunden", { status: 404, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  if (!isExportToken(token)) return notFound();

  try {
    const recipeId = await findExport(token);
    if (recipeId !== null) {
      const recipe = await getRecipe(recipeId);
      if (!recipe) return notFound();
      const { ingredients } = applySubstitutions(recipe.ingredients, await listApprovedSubstitutions(recipe.id));
      return page(recipe.title, recipe.servings, ingredients);
    }
    // Spec 09: Einkauf der ganzen Woche. Nur neutraler Titel und Summen, keine Rezepte, Tage oder Allergien.
    // Mengen sind schon auf die geplanten Portionen gerechnet, darum 1 "Portion".
    const start = await findWeekExport(token);
    if (start === null) return notFound();
    const items = await weekShoppingList(await listWeek(start));
    if (items.length === 0) return notFound();
    return page(`Einkauf ${weekTitle(start)}`, 1, items);
  } catch {
    return new Response("Fehler", { status: 500, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
}

function page(title: string, servings: number, ingredients: Ingredient[]): Response {
  const items = ingredients.filter((i) => !i.heading);
  const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<script type="application/ld+json">${recipeJsonLd(title, servings, ingredients)}</script>
</head><body>
<h1>${escapeHtml(title)}</h1>
<p>${servings} ${servings === 1 ? "Portion" : "Portionen"}</p>
<ul>${items.map((i) => `<li>${escapeHtml(formatIngredient(i))}</li>`).join("")}</ul>
</body></html>`;
  return new Response(html, { headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
}
