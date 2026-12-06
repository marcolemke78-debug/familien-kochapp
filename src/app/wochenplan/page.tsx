// Spec 09: Wochenplan. Handy: Liste je Tag, ab iPad Raster. Eingeplant wird auf der Rezeptseite.
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { NoAccess } from "@/components/no-access";
import { RecipePhoto } from "@/components/recipe-photo";
import { RemovePlanEntryButton } from "@/components/remove-plan-entry-button";
import { WeekBringButtons } from "@/components/week-bring-buttons";
import { buttonVariants } from "@/components/ui/button";
import { PLAN_MEALS, addDays, formatDay, isIsoDate, mealLabel, todayInBerlin, weekDays, weekStart, weekTitle } from "@/lib/meal-plan";
import { listWeek, weekShoppingList } from "@/lib/meal-plan-store";
import { formatIngredient } from "@/lib/ingredients";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Wochenplan · Familienkochbuch" };

const MEAL_ORDER = PLAN_MEALS.map((m) => m.value);

export default async function WeekPage({ searchParams }: PageProps<"/wochenplan">) {
  const user = await getCurrentUser();
  if (!user) return <NoAccess />;

  const today = todayInBerlin();
  const requested = (await searchParams).woche;
  const start = typeof requested === "string" && isIsoDate(requested) ? weekStart(requested) : weekStart(today);
  const entries = await listWeek(start);
  const shopping = await weekShoppingList(entries);
  const days = weekDays(start).map((date) => ({
    date,
    entries: entries.filter((e) => e.date === date).sort((a, b) => MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal)),
  }));
  const isThisWeek = start === weekStart(today);

  const navLink =
    "flex size-11 items-center justify-center rounded-full border border-border bg-card transition-colors duration-150 ease-out outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]";

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4 pt-8 pb-6 sm:pt-12">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{isThisWeek ? "Diese Woche" : `Woche ab ${formatDay(start)}`}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Wochenplan {weekTitle(start)}</h1>
        </div>
        <nav aria-label="Woche wählen" className="flex items-center gap-2">
          <Link href={`/wochenplan?woche=${addDays(start, -7)}`} className={navLink}>
            <ChevronLeft className="size-5" aria-hidden />
            <span className="sr-only">Woche davor</span>
          </Link>
          {!isThisWeek && (
            <Link href="/wochenplan" className={buttonVariants({ variant: "outline", className: "h-11 rounded-full" })}>
              Diese Woche
            </Link>
          )}
          <Link href={`/wochenplan?woche=${addDays(start, 7)}`} className={navLink}>
            <ChevronRight className="size-5" aria-hidden />
            <span className="sr-only">Woche danach</span>
          </Link>
        </nav>
      </section>

      {entries.length === 0 ? (
        <section className="mb-8 flex flex-col items-center gap-4 rounded-[1.25rem] border border-border bg-card px-6 py-12 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <CalendarDays className="size-7" aria-hidden />
          </span>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Noch nichts geplant</h2>
            <p className="text-muted-foreground">Öffne ein Rezept und tippe bei den Zutaten auf „Einplanen“.</p>
          </div>
          <Link href="/" className={buttonVariants({ className: "h-11" })}>
            Zu den Rezepten
          </Link>
        </section>
      ) : (
        shopping.length > 0 && (
          <div className="mb-8">
            <WeekBringButtons start={start} title={`Einkauf ${weekTitle(start)}`} lines={shopping.map(formatIngredient)} />
          </div>
        )
      )}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {days.map(({ date, entries: dayEntries }) => (
          <li
            key={date}
            className={cn(
              "flex flex-col gap-3 rounded-[1.25rem] border bg-card p-4",
              date === today ? "border-primary/50 shadow-float" : "border-border",
            )}
          >
            <h2 className="flex items-center justify-between text-lg font-semibold tracking-tight">
              {formatDay(date)}
              {date === today && <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-medium text-primary">Heute</span>}
            </h2>
            {dayEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nichts geplant</p>
            ) : (
              <ul className="space-y-3">
                {dayEntries.map((e) => (
                  <li key={e.id} className="flex items-center gap-3">
                    {e.recipeId !== null ? (
                      <Link
                        href={`/rezepte/${e.recipeId}`}
                        className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <RecipePhoto photoKey={e.photoKey} alt={e.title} className="size-14 shrink-0 rounded-xl object-cover" />
                        <EntryText
                          meal={mealLabel(e.meal)}
                          title={e.title}
                          detail={`${e.servings} ${e.servings === 1 ? "Portion" : "Portionen"}`}
                        />
                      </Link>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-center gap-3 opacity-70">
                        <RecipePhoto photoKey={null} alt={e.title} className="size-14 shrink-0 rounded-xl" />
                        <EntryText meal={mealLabel(e.meal)} title={e.title} detail="Rezept entfernt" />
                      </div>
                    )}
                    <RemovePlanEntryButton id={e.id} title={e.title} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function EntryText({ meal, title, detail }: { meal: string; title: string; detail: string }) {
  return (
    <span className="min-w-0">
      <span className="block text-xs font-semibold tracking-wide text-primary uppercase">{meal}</span>
      <span className="block font-medium transition-colors duration-150 group-hover:text-primary">{title}</span>
      <span className="block text-sm text-muted-foreground">{detail}</span>
    </span>
  );
}
