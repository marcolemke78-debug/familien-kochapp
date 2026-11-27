// Datenzugriff auf D1 für Notizen am Rezept (Spec 12).
import { getCloudflareContext } from "@opennextjs/cloudflare";

export type RecipeNote = { id: number; question: string; answer: string; author: string | null; createdAt: string };

async function db() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/** Notizen eines Rezepts, älteste zuerst. author = Anzeigename, null wenn die Person gelöscht wurde */
export async function listNotes(recipeId: number): Promise<RecipeNote[]> {
  const { results } = await (
    await db()
  )
    .prepare(
      `SELECT n.id, n.question, n.answer, u.display_name AS author, n.created_at
       FROM recipe_notes n LEFT JOIN users u ON u.id = n.created_by
       WHERE n.recipe_id = ?1 ORDER BY n.created_at, n.id`,
    )
    .bind(recipeId)
    .all<{ id: number; question: string; answer: string; author: string | null; created_at: string }>();
  return results.map((r) => ({ id: r.id, question: r.question, answer: r.answer, author: r.author, createdAt: r.created_at }));
}

/** Legt die Notiz nur an, wenn es das Rezept gibt. false = Rezept fehlt */
export async function addNote(recipeId: number, userId: number, question: string, answer: string): Promise<boolean> {
  const result = await (
    await db()
  )
    .prepare(
      `INSERT INTO recipe_notes (recipe_id, question, answer, created_by)
       SELECT id, ?2, ?3, ?4 FROM recipes WHERE id = ?1`,
    )
    .bind(recipeId, question, answer, userId)
    .run();
  return result.meta.changes > 0;
}

/** Jede Person der Familie darf jede Notiz löschen (wie Rezepte bearbeiten). false = nichts gelöscht */
export async function deleteNote(noteId: number, recipeId: number): Promise<boolean> {
  const result = await (await db()).prepare(`DELETE FROM recipe_notes WHERE id = ?1 AND recipe_id = ?2`).bind(noteId, recipeId).run();
  return result.meta.changes > 0;
}
