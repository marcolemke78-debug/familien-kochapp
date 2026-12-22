"use client";
// Spec 13: holt die Zuordnung Zutat → Schritt, wenn sie fehlt oder veraltet ist, und lädt danach die Seite neu
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StepVersion } from "@/lib/step-ingredients";

export function AssignStepIngredients({ recipeId, version }: { recipeId: number; version: StepVersion }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const run = useCallback(async () => {
    try {
      const response = await fetch(`/rezepte/${recipeId}/zuordnen`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version }),
      });
      if (response.ok) return router.refresh();
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Das hat nicht geklappt.");
    } catch {
      setError("Keine Verbindung.");
    }
  }, [recipeId, version, router]);

  useEffect(() => {
    if (started.current) return; // im Entwicklungsmodus läuft der Effekt doppelt
    started.current = true;
    void run();
  }, [run]);

  if (error === null) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden />
        Zutaten werden den Schritten zugeordnet …
      </p>
    );
  }
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <span>Zutaten am Schritt fehlen noch: {error}</span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setError(null);
          void run();
        }}
      >
        <RotateCcw aria-hidden />
        Nochmal versuchen
      </Button>
    </div>
  );
}
