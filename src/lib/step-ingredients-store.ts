// Datenzugriff für die Zuordnung Zutat → Arbeitsschritt (Spec 13, Tabelle step_ingredients).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { StepMap, StepVersion } from "./step-ingredients";

async function db() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/** null = noch nicht zugeordnet oder veraltet (Zutaten oder Schritte wurden geändert) */
export async function getStepMap(recipeId: number, version: StepVersion, fingerprint: string): Promise<StepMap | null> {
  const row = await (await db())
    .prepare(`SELECT data FROM step_ingredients WHERE recipe_id = ?1 AND version = ?2 AND fingerprint = ?3`)
    .bind(recipeId, version, fingerprint)
    .first<{ data: string }>();
  return row ? (JSON.parse(row.data) as StepMap) : null;
}

export async function saveStepMap(recipeId: number, version: StepVersion, fingerprint: string, map: StepMap): Promise<void> {
  await (await db())
    .prepare(
      `INSERT INTO step_ingredients (recipe_id, version, fingerprint, data) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (recipe_id, version) DO UPDATE SET fingerprint = excluded.fingerprint, data = excluded.data, created_at = datetime('now')`,
    )
    .bind(recipeId, version, fingerprint, JSON.stringify(map))
    .run();
}
