"use client";
// Spec 09: Rezept in den Wochenplan legen. Tag (nächste 14 Tage), Mahlzeit, Portionen vom Regler der Rezeptseite.
// Ist Tag + Mahlzeit schon belegt, ersetzt der neue Eintrag den alten (letzter Stand gewinnt).
import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { planRecipeAction } from "@/app/wochenplan/actions";
import { PLAN_MEALS, addDays, formatDay, todayInBerlin, weekStart, type PlanMeal } from "@/lib/meal-plan";
import { cn } from "@/lib/utils";

const chip =
  "min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]";
const chipState = (on: boolean) => (on ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50");

export function PlanSheet({ recipeId, servings }: { recipeId: number; servings: number }) {
  const [days, setDays] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [meal, setMeal] = useState<PlanMeal | null>(null);
  const [saved, setSaved] = useState<string | null>(null); // Datum des gespeicherten Eintrags
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Beim Öffnen frisch: "heute" kommt vom Gerät in deutscher Zeit, alte Auswahl wird verworfen
  function onOpenChange(open: boolean) {
    if (!open) return;
    const today = todayInBerlin();
    setDays(Array.from({ length: 14 }, (_, i) => addDays(today, i)));
    setDate(null);
    setMeal(null);
    setSaved(null);
    setError(null);
  }

  function save() {
    if (!date || !meal) return;
    setError(null);
    start(async () => {
      const result = await planRecipeAction({ date, meal, recipeId, servings });
      if (result.ok) setSaved(date);
      else setError(result.error);
    });
  }

  return (
    <Sheet onOpenChange={onOpenChange}>
      <SheetTrigger render={<Button variant="outline" className="h-11 w-full" />}>
        <CalendarPlus aria-hidden />
        Einplanen
      </SheetTrigger>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-xl">In den Wochenplan</SheetTitle>
          <SheetDescription>
            Für {servings} {servings === 1 ? "Portion" : "Portionen"}. Ist der Platz schon belegt, wird er ersetzt.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-6">
          {saved ? (
            <div className="space-y-4">
              <p role="status" className="flex items-center gap-2 text-lg font-medium">
                <Check className="size-5 text-primary" aria-hidden />
                Eingeplant für {formatDay(saved)}.
              </p>
              <Link
                href={`/wochenplan?woche=${weekStart(saved)}`}
                className="inline-flex min-h-11 items-center rounded-md font-medium text-primary underline-offset-4 transition-colors duration-150 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Zum Wochenplan
              </Link>
            </div>
          ) : (
            <>
              <fieldset className="space-y-3">
                <legend className="mb-3 text-base font-semibold">Tag</legend>
                <div className="flex flex-wrap gap-2">
                  {days.map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={date === d}
                      onClick={() => setDate(d)}
                      className={cn(chip, chipState(date === d))}
                    >
                      {formatDay(d)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="space-y-3">
                <legend className="mb-3 text-base font-semibold">Mahlzeit</legend>
                <div className="flex flex-wrap gap-2">
                  {PLAN_MEALS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      aria-pressed={meal === m.value}
                      onClick={() => setMeal(m.value)}
                      className={cn(chip, chipState(meal === m.value))}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Button onClick={save} disabled={!date || !meal || pending} className="h-11 w-full">
                {pending ? "Speichere …" : "Einplanen"}
              </Button>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
