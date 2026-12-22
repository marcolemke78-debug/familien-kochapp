// Lässt Claude die Zutaten den Arbeitsschritten zuordnen (Spec 13, nur auf dem Server).
// Datenschutz: Es gehen nur Titel, Original-Zutaten und Schritte raus, nie Allergie-Profil oder Ersatz.
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { CLAUDE_MODEL, NOT_CONFIGURED, TRY_AGAIN, claudeClient, claudeErrorMessage } from "./claude";
import type { Ingredient } from "./ingredients";
import { STEP_SYSTEM_PROMPT, stepOutputSchema, stepUserText, toStepMap, type StepMap, type StepOutput } from "./step-ingredients";

type Result = { ok: true; map: StepMap } | { ok: false; error: string };

export async function assignWithClaude(title: string, ingredients: Ingredient[], steps: string[]): Promise<Result> {
  const client = await claudeClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED };
  try {
    const response = await client.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // low reicht: zuordnen statt abwägen
      output_config: { effort: "low", format: betaZodOutputFormat(stepOutputSchema) },
      system: STEP_SYSTEM_PROMPT,
      messages: [{ role: "user", content: stepUserText(title, ingredients, steps) }],
    });
    if (response.stop_reason === "refusal") return { ok: false, error: "Dieses Rezept kann nicht zugeordnet werden." };
    if (response.stop_reason === "schema_enforcement_failed" || !response.parsed_output) return { ok: false, error: `Die Antwort war unvollständig. ${TRY_AGAIN}` };
    const map = toStepMap(response.parsed_output as StepOutput, ingredients, steps.length);
    // Gar nichts zugeordnet ist bei einem echten Rezept ein Fehler, nicht speichern
    if (map.every((uses) => uses.length === 0)) return { ok: false, error: `Die Antwort war unvollständig. ${TRY_AGAIN}` };
    return { ok: true, map };
  } catch (error) {
    return { ok: false, error: claudeErrorMessage(error) };
  }
}
