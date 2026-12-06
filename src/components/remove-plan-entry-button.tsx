"use client";
// Spec 09: Eintrag aus dem Wochenplan nehmen. Ohne Rückfrage: neu einplanen geht schnell.
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { removeEntryAction } from "@/app/wochenplan/actions";

export function RemovePlanEntryButton({ id, title }: { id: number; title: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 rounded-full hover:text-destructive"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await removeEntryAction(id);
            setError(result.ok ? null : result.error);
          })
        }
      >
        <X aria-hidden />
        <span className="sr-only">{title} aus dem Plan nehmen</span>
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
