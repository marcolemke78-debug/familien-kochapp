"use client";
// Spec 12: Frage zum Rezept stellen → Antwort (änderbar) → als Notiz speichern.
import { useState, useTransition } from "react";
import { AlertTriangle, MessageCircleQuestion, Save, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { askAboutRecipe, saveNote } from "@/app/rezepte/ask-actions";
import { MAX_ANSWER, MAX_QUESTION } from "@/lib/ask";

type Answer = { question: string; answer: string; warnings: string[] };

export function AskRecipe({ recipeId }: { recipeId: number }) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, startAsk] = useTransition();
  const [saving, startSave] = useTransition();
  const tooShort = question.trim().length < 3;

  function ask() {
    if (tooShort || asking) return;
    setError(null);
    startAsk(async () => {
      const r = await askAboutRecipe(recipeId, question);
      if (r.ok) setResult({ question: r.question, answer: r.answer, warnings: r.warnings });
      else setError(r.error);
    });
  }

  function save() {
    if (!result || !result.answer.trim()) return;
    setError(null);
    startSave(async () => {
      const r = await saveNote(recipeId, { question: result.question, answer: result.answer });
      if (r.message) setError(r.message);
      else {
        setResult(null);
        setQuestion("");
      }
    });
  }

  return (
    <div className="space-y-4">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <Label htmlFor="frage" className="text-base">
          Frage zum Rezept
        </Label>
        <Textarea
          id="frage"
          rows={2}
          value={question}
          maxLength={MAX_QUESTION}
          placeholder="z. B. Geht auch TK-Spinat? Wie lange vorher kann ich das vorbereiten?"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            // Enter schickt ab, Umschalt+Enter macht eine neue Zeile
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask();
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={tooShort || asking}>
            <MessageCircleQuestion aria-hidden />
            {asking ? "KI denkt nach …" : "Fragen"}
          </Button>
          {asking && (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Dauert meist 5–15 Sekunden.
            </p>
          )}
        </div>
      </form>

      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-4 rounded-[1.25rem] border border-primary/30 bg-linear-to-br from-primary/10 to-card p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-lg font-semibold">
                <Sparkles className="size-5 text-primary" aria-hidden />
                Antwort der KI
              </p>
              <p className="text-sm text-muted-foreground">Bitte prüfen. Du kannst den Text vor dem Speichern ändern.</p>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={() => setResult(null)} aria-label="Antwort verwerfen">
              <X />
            </Button>
          </div>
          <p className="font-medium">„{result.question}“</p>
          <Textarea
            value={result.answer}
            maxLength={MAX_ANSWER}
            aria-label="Antwort"
            aria-invalid={!result.answer.trim()}
            onChange={(e) => setResult({ ...result, answer: e.target.value })}
            className="text-base leading-relaxed"
          />
          {result.warnings.length > 0 && <AllergenHint warnings={result.warnings} />}
          <Button type="button" size="lg" disabled={saving || !result.answer.trim()} onClick={save}>
            <Save aria-hidden />
            {saving ? "Wird gespeichert …" : "Als Notiz speichern"}
          </Button>
        </div>
      )}
    </div>
  );
}

export function AllergenHint({ warnings }: { warnings: string[] }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl border border-[#8a5a00]/30 bg-[#f0c060]/15 p-3 text-sm font-medium text-[#8a5a00] dark:text-[#f0c060]">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      Nennt etwas aus einem Allergie-Profil: {warnings.join(", ")}. Bitte prüfen.
    </p>
  );
}
