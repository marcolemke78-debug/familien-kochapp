"use client";
// Spec 12: Notiz löschen. Ohne Rückfrage, wie bei Allergie-Einträgen: eine neue Frage ist schnell gestellt.
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { removeNote } from "@/app/rezepte/ask-actions";

export function DeleteNoteButton({ recipeId, noteId }: { recipeId: number; noteId: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        className="size-11 rounded-full hover:text-destructive"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await removeNote(recipeId, noteId);
            setError(result.message ?? null);
          })
        }
      >
        <Trash2 aria-hidden />
        <span className="sr-only">Notiz löschen</span>
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
