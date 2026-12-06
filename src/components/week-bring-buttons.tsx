"use client";
// Spec 09: Einkauf der ganzen Woche an Bring schicken, oder als Text teilen/kopieren (wie Spec 08).
import { useState, useTransition } from "react";
import { Check, Share2, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createWeekBringLink } from "@/app/wochenplan/actions";

// lines: fertig zusammengezählte Zutatenzeilen vom Server
export function WeekBringButtons({ start, title, lines }: { start: string; title: string; lines: string[] }) {
  const [pending, begin] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function toBring() {
    setMessage(null);
    begin(async () => {
      const result = await createWeekBringLink(start);
      if (result.ok) window.location.assign(result.url);
      else setMessage(result.error);
    });
  }

  async function share() {
    setMessage(null);
    const text = [title, ...lines.map((l) => `- ${l}`)].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setMessage("Liste kopiert.");
    } catch (error) {
      // Abbrechen im Teilen-Menü ist kein Fehler
      if (error instanceof DOMException && error.name === "AbortError") return;
      setMessage("Teilen hat nicht geklappt.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button onClick={toBring} disabled={pending} className="h-11">
          <ShoppingCart aria-hidden />
          {pending ? "Öffne Bring …" : "Woche zu Bring"}
        </Button>
        <Button variant="outline" onClick={share} className="h-11">
          <Share2 aria-hidden />
          Liste teilen
        </Button>
      </div>
      {message && (
        <p role="status" className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {message === "Liste kopiert." && <Check className="size-4" aria-hidden />}
          {message}
        </p>
      )}
    </div>
  );
}
