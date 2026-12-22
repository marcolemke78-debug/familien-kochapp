// Import (Spec 04): Dateien prüfen, Claude lesen lassen, Entwurf zurückgeben. Speichert NICHTS –
// erst "Rezept speichern" im Formular legt das Rezept an (saveRecipe).
// Route statt Server Action: Cloudflares Firewall blockiert Server Actions, wenn in der Datei zufällig '$F steht (ADR-008).
import { getCurrentUser } from "@/lib/auth";
import { checkImportFiles, countPdfPages, detectImportKind, MAX_IMPORT_BYTES, toDraft, type ImportResult } from "@/lib/import";
import { readRecipeWithClaude, type ImportFile } from "@/lib/import-claude";

const answer = (result: ImportResult, status = 200) => Response.json(result, { status });

export async function POST(request: Request) {
  // Fremde Webseiten sollen keine KI-Kosten auslösen können (bei Server Actions prüft Next.js das selbst)
  if (request.headers.get("sec-fetch-site") !== "same-origin") return answer({ ok: false, error: "Nicht erlaubt." }, 403);
  const user = await getCurrentUser();
  if (!user) return answer({ ok: false, error: "Du bist nicht mehr angemeldet. Bitte lade die Seite neu." }, 401);

  // Größe zuerst prüfen, bevor große Dateien in den Speicher gelesen werden (1 MB Luft für die Verpackung)
  if (Number(request.headers.get("content-length")) > MAX_IMPORT_BYTES + 1024 * 1024) {
    return answer({ ok: false, error: "Die Dateien sind zusammen größer als 10 MB." }, 413);
  }

  try {
    const uploads = (await request.formData()).getAll("file").filter((v): v is File => v instanceof File && v.size > 0);
    const files: ImportFile[] = [];
    const infos: Parameters<typeof checkImportFiles>[0] = [];
    for (const upload of uploads) {
      const data = new Uint8Array(await upload.arrayBuffer());
      const type = detectImportKind(data.subarray(0, 16));
      infos.push({ kind: type?.kind ?? null, size: data.length, pages: type?.kind === "pdf" ? countPdfPages(data) : undefined });
      if (type) files.push({ data, type });
    }
    const problem = checkImportFiles(infos);
    if (problem) return answer({ ok: false, error: problem }, 400);

    const result = await readRecipeWithClaude(files);
    return answer(result.ok ? toDraft(result.output) : result);
  } catch {
    return answer({ ok: false, error: "Das Lesen hat nicht geklappt. Bitte versuch es noch einmal." }, 500);
  }
}
