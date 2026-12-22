// Nimmt ein verkleinertes Rezeptfoto an und legt es in R2 ab. Zurück kommt der Schlüssel, den das Formular
// danach mit dem Rezept speichert (saveRecipe).
// Route statt Server Action: Cloudflares Firewall blockiert Server Actions, wenn im Foto zufällig '$F steht (ADR-008).
import { getCurrentUser } from "@/lib/auth";
import { MAX_PHOTO_BYTES, storePhoto } from "@/lib/photos";

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  // Fremde Webseiten sollen nichts hochladen können (bei Server Actions prüft Next.js das selbst)
  if (request.headers.get("sec-fetch-site") !== "same-origin") return fail(403, "Nicht erlaubt.");
  if (!(await getCurrentUser())) return fail(401, "Du bist nicht mehr angemeldet. Bitte lade die Seite neu.");
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) return fail(413, "Das Foto ist zu groß.");

  try {
    const stored = await storePhoto(await request.blob());
    return stored.ok ? Response.json({ key: stored.key }) : fail(400, stored.error);
  } catch {
    return fail(500, "Das Foto konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
  }
}
