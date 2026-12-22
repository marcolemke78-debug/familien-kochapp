// Spec 12: Frage zum Rezept an Claude (nur auf dem Server). Aufbau wie substitute-claude.ts.
// Allergene werden NICHT mitgeschickt.
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { CLAUDE_MODEL, NOT_CONFIGURED, TRY_AGAIN, claudeClient, claudeErrorMessage } from "./claude";
import { ASK_SYSTEM_PROMPT, askOutputSchema, askUserText, type RecipeForQuestion } from "./ask";

export async function askClaude(
  recipe: RecipeForQuestion,
  question: string,
): Promise<{ ok: true; answer: string } | { ok: false; error: string }> {
  const client = await claudeClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED };
  try {
    const response = await client.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // medium: Mengen umrechnen braucht etwas Abwägung (mit low kamen Denkfehler), ≈ 1–2 Cent pro Frage (Spec 12)
      output_config: { effort: "medium", format: betaZodOutputFormat(askOutputSchema) },
      system: ASK_SYSTEM_PROMPT,
      messages: [{ role: "user", content: askUserText(recipe, question) }],
    });
    if (response.stop_reason === "refusal") return { ok: false, error: "Darauf gibt es leider keine Antwort." };
    const answer = response.parsed_output?.answer.trim();
    if (response.stop_reason === "schema_enforcement_failed" || !answer) return { ok: false, error: `Die Antwort war unvollständig. ${TRY_AGAIN}` };
    return { ok: true, answer };
  } catch (error) {
    return { ok: false, error: claudeErrorMessage(error) };
  }
}
