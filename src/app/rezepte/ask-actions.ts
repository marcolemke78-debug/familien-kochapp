"use server";
// Spec 12: Frage zum Rezept stellen, Antwort als Notiz speichern, Notiz löschen.
// Jede Action prüft den Login. Das Allergie-Profil geht nie an Claude, die Antwort wird lokal geprüft.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getRecipe } from "@/lib/recipes";
import { formatIngredient } from "@/lib/ingredients";
import { listFamilyNames, listRules } from "@/lib/allergen-store";
import { MAX_QUESTION, allergenWarnings, noteInputSchema, questionSchema } from "@/lib/ask";
import { askClaude } from "@/lib/ask-claude";
import { addNote, deleteNote } from "@/lib/note-store";

const NOT_LOGGED_IN = "Du bist nicht mehr angemeldet. Bitte lade die Seite neu.";
const idSchema = z.number().int().positive();

export type AskResult = { ok: true; question: string; answer: string; warnings: string[] } | { ok: false; error: string };

export async function askAboutRecipe(recipeId: number, question: unknown): Promise<AskResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: NOT_LOGGED_IN };
  const parsed = questionSchema.safeParse(question);
  if (!idSchema.safeParse(recipeId).success || !parsed.success) {
    return { ok: false, error: `Bitte stell eine Frage mit 3 bis ${MAX_QUESTION} Zeichen.` };
  }

  try {
    const recipe = await getRecipe(recipeId);
    if (!recipe) return { ok: false, error: "Dieses Rezept gibt es nicht mehr." };
    const result = await askClaude(
      { title: recipe.title, servings: recipe.servings, ingredients: recipe.ingredients.map(formatIngredient), steps: recipe.steps },
      parsed.data,
    );
    if (!result.ok) return result;
    const [rules, names] = await Promise.all([listRules(), listFamilyNames()]);
    return { ok: true, question: parsed.data, answer: result.answer, warnings: allergenWarnings(result.answer, rules, names) };
  } catch {
    return { ok: false, error: "Die Frage hat nicht geklappt. Bitte versuch es noch einmal." };
  }
}

export async function saveNote(recipeId: number, input: unknown): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!user) return { message: NOT_LOGGED_IN };
  const parsed = noteInputSchema.safeParse(input);
  if (!idSchema.safeParse(recipeId).success || !parsed.success) return { message: "Die Notiz ist leer oder zu lang." };

  try {
    const saved = await addNote(recipeId, user.id, parsed.data.question, parsed.data.answer);
    if (!saved) return { message: "Dieses Rezept gibt es nicht mehr." };
  } catch {
    return { message: "Speichern hat nicht geklappt. Bitte versuch es noch einmal." };
  }
  revalidatePath(`/rezepte/${recipeId}`);
  return {};
}

export async function removeNote(recipeId: number, noteId: number): Promise<{ message?: string }> {
  const user = await getCurrentUser();
  if (!user) return { message: NOT_LOGGED_IN };
  if (!idSchema.safeParse(recipeId).success || !idSchema.safeParse(noteId).success) return { message: "Ungültige Angabe." };

  try {
    await deleteNote(noteId, recipeId);
  } catch {
    return { message: "Löschen hat nicht geklappt. Bitte versuch es noch einmal." };
  }
  revalidatePath(`/rezepte/${recipeId}`);
  return {};
}
