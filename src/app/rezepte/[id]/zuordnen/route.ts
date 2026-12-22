// Spec 13: ordnet die Zutaten den Arbeitsschritten zu, falls noch keine passende Zuordnung gespeichert ist.
// Route statt Server Action: Server Actions laufen nacheinander und würden "Zu Bring" oder "Einplanen" so lange aufhalten.
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { parseRecipeId } from "@/lib/recipe-input";
import { getCombo, getRecipe, getVariantSteps } from "@/lib/recipes";
import { fingerprint } from "@/lib/step-ingredients";
import { assignWithClaude } from "@/lib/step-ingredients-claude";
import { getStepMap, saveStepMap } from "@/lib/step-ingredients-store";

const bodySchema = z.object({ version: z.enum(["original", "tm6", "airfryer", "beide"]) });
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request, ctx: RouteContext<"/rezepte/[id]/zuordnen">) {
  // Fremde Webseiten sollen keine KI-Kosten auslösen können (bei Server Actions prüft Next.js das selbst)
  if (request.headers.get("sec-fetch-site") !== "same-origin") return fail(403, "Nicht erlaubt.");
  if (!(await getCurrentUser())) return fail(401, "Du bist nicht mehr angemeldet. Bitte lade die Seite neu.");

  const id = parseRecipeId((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (id === null || !body.success) return fail(400, "Unbekanntes Rezept.");
  const { version } = body.data;

  try {
    const recipe = await getRecipe(id);
    if (!recipe) return fail(404, "Dieses Rezept gibt es nicht mehr.");
    const steps =
      version === "original"
        ? recipe.steps
        : version === "beide"
          ? ((await getCombo(id))?.steps.map((s) => s.text) ?? [])
          : (await getVariantSteps(id, version)).map((s) => s.text);
    if (steps.length === 0) return fail(404, "Diese Version gibt es nicht mehr.");

    const print = await fingerprint(recipe.ingredients, steps);
    if (await getStepMap(id, version, print)) return Response.json({ ok: true }); // schon erledigt, z. B. auf einem anderen Gerät
    const result = await assignWithClaude(recipe.title, recipe.ingredients, steps);
    if (!result.ok) return fail(502, result.error);
    await saveStepMap(id, version, print, result.map);
    return Response.json({ ok: true });
  } catch {
    return fail(500, "Das hat nicht geklappt. Bitte versuch es noch einmal.");
  }
}
