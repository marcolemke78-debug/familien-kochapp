import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowLeftRight, BadgeCheck, Clock, CookingPot, ExternalLink, Fan, MessageCircleQuestion, NotebookPen, Pencil, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCombo, getRecipe, getVariantSteps } from "@/lib/recipes";
import { DEVICES, cooksWithoutDevice, tagLabel } from "@/lib/recipe-meta";
import { formatSettings } from "@/lib/convert";
import { DeviceConverter } from "@/components/device-converter";
import { ComboConverter } from "@/components/combo-converter";
import { cn } from "@/lib/utils";
import { parseRecipeId } from "@/lib/recipe-input";
import { NoAccess } from "@/components/no-access";
import { RecipePhoto } from "@/components/recipe-photo";
import { DeviceBadge, NoDeviceBadge } from "@/components/device-badge";
import { ScaledIngredients } from "@/components/scaled-ingredients";
import { checkIngredient, ingredientKey, markIngredients } from "@/lib/allergens";
import { formatIngredient } from "@/lib/ingredients";
import { SubstituteSheet, type SubstituteIngredient } from "@/components/substitute-sheet";
import { listApprovedSubstitutions, listFamilyNames, listRules } from "@/lib/allergen-store";
import { MarkTestedButton } from "@/components/mark-tested-button";
import { DeleteRecipeButton } from "@/components/delete-recipe-button";
import { formatMinutes } from "@/components/recipe-card";
import { buttonVariants } from "@/components/ui/button";
import { NutritionCard } from "@/components/nutrition-card";
import { applySubstitutions, computeNutrition } from "@/lib/nutrition";
import { listMappings } from "@/lib/nutrition-store";
import { listNotes } from "@/lib/note-store";
import { allergenWarnings } from "@/lib/ask";
import { AllergenHint, AskRecipe } from "@/components/ask-recipe";
import { DeleteNoteButton } from "@/components/delete-note-button";

export const metadata: Metadata = { title: "Rezept · Familienkochbuch" };

export default async function RecipePage({ params, searchParams }: PageProps<"/rezepte/[id]">) {
  const user = await getCurrentUser();
  if (!user) return <NoAccess />;

  const id = parseRecipeId((await params).id);
  const recipe = id === null ? null : await getRecipe(id);
  if (!recipe) notFound();

  // Spec 05: Original oder Geräte-Variante anzeigen (?geraet=tm6 / airfryer)
  const requested = (await searchParams).geraet;
  const variants = recipe.devices.filter((d) => d.convertedAt);
  const active = variants.find((d) => d.device === requested) ?? null;
  const activeSteps = active ? await getVariantSteps(recipe.id, active.device) : null;
  // Spec 10: Kombi TM6 + Heißluft (?geraet=beide)
  const combo = await getCombo(recipe.id);
  const showCombo = requested === "beide" && combo !== null;
  const activeLabel = showCombo ? "TM6 und Heißluft" : active ? DEVICES.find((d) => d.value === active.device)?.label : null;
  // Beide Zeitstempel sind "JJJJ-MM-TT HH:MM:SS" aus SQLite, darum als Text vergleichbar
  const convertedAt = showCombo ? combo.convertedAt : active?.convertedAt;
  const originalChanged = !!convertedAt && recipe.updatedAt > convertedAt;
  // Spec 06: Allergie-Markierungen der ganzen Familie
  const [rules, approved, names, nutritionMappings, notes] = await Promise.all([
    listRules(),
    listApprovedSubstitutions(recipe.id),
    listFamilyNames(),
    listMappings(),
    listNotes(recipe.id),
  ]);
  // Spec 07: Nährwerte frisch aus Zutaten und Zuordnungen, freigegebener Ersatz gilt für den ganzen Topf
  const withSubstitutes = applySubstitutions(recipe.ingredients, approved);
  const nutrition = computeNutrition(withSubstitutes.ingredients, nutritionMappings, recipe.servings);
  const marks = rules.length > 0 || approved.length > 0 ? markIngredients(recipe.ingredients, rules, approved, names) : [];
  // Für "Diese Zutaten besser nicht": eigene Treffer vorauswählen, eigenen Ersatz anzeigen
  const myRules = rules.filter((r) => r.userId === user.id);
  const substituteIngredients: SubstituteIngredient[] = recipe.ingredients.flatMap((ing, position) =>
    ing.heading
      ? []
      : [
          {
            position,
            name: ing.name,
            line: formatIngredient(ing),
            mine: checkIngredient(ing.name, ing.raw ?? null, myRules).length > 0,
            myReplacement: approved.find((s) => s.userId === user.id && s.ingredientKey === ingredientKey(ing.name))?.replacement ?? null,
          },
        ],
  );
  const convertible = DEVICES.filter((d) => !recipe.devices.some((x) => x.device === d.value));

  const hostname = recipe.sourceUrl ? new URL(recipe.sourceUrl).hostname.replace(/^www\./, "") : null;

  return (
    <article className="pt-4 sm:pt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-ml-3",
          })}
        >
          <ArrowLeft aria-hidden />
          Alle Rezepte
        </Link>
        <div className="flex gap-2">
          <Link href={`/rezepte/${recipe.id}/bearbeiten`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Pencil aria-hidden />
            Bearbeiten
          </Link>
          <DeleteRecipeButton recipeId={recipe.id} title={recipe.title} />
        </div>
      </div>

      <RecipePhoto
        photoKey={recipe.photoKey}
        alt={recipe.title}
        priority
        className="aspect-[4/3] w-full rounded-[1.25rem] shadow-float sm:aspect-[16/9] lg:aspect-[21/9]"
      />

      <header className="mt-6 space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{recipe.title}</h1>
        {recipe.description && <p className="max-w-2xl text-lg whitespace-pre-line text-muted-foreground">{recipe.description}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {cooksWithoutDevice(recipe.devices) && <NoDeviceBadge className="shadow-none" />}
          {recipe.prepMinutes !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-sm font-medium">
              <Clock className="size-4" aria-hidden />
              {formatMinutes(recipe.prepMinutes)}
            </span>
          )}
          {recipe.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-secondary px-3 py-1 text-sm font-medium">
              {tagLabel(tag)}
            </span>
          ))}
        </div>
      </header>

      {recipe.devices.length > 0 && (
        <section aria-label="Geräte" className="mt-6 grid gap-3 sm:grid-cols-2">
          {recipe.devices.map((d) => (
            <div key={d.device} className="flex flex-col gap-3 rounded-[1.25rem] border border-border bg-card p-4">
              <DeviceBadge device={d.device} status={d.status} showStatus className="self-start shadow-none" />
              {d.hint && <p className="text-base">{d.hint}</p>}
              {d.status !== "getestet" && <MarkTestedButton recipeId={recipe.id} device={d.device} />}
            </div>
          ))}
        </section>
      )}

      {/* KI-Umrechnung: neue Geräte-Versionen und "neu umrechnen" für vorhandene KI-Versionen */}
      {/* Die Kombi (Spec 10) geht immer, darum gibt es diesen Bereich bei jedem Rezept */}
      <section aria-label="Mit KI umrechnen" className="mt-4 flex flex-wrap gap-3">
        {convertible.map((d) => (
          <DeviceConverter key={d.value} recipeId={recipe.id} device={d.value} />
        ))}
        {variants.map((d) => (
          <DeviceConverter key={d.device} recipeId={recipe.id} device={d.device} again tested={d.status === "getestet"} />
        ))}
        <ComboConverter recipeId={recipe.id} again={combo !== null} tested={combo?.status === "getestet"} />
      </section>

      {(variants.length > 0 || combo) && (
        <nav aria-label="Version wählen" className="mt-10 flex flex-wrap gap-2">
          {[{ href: `/rezepte/${recipe.id}`, label: "Original", current: !active && !showCombo }]
            .concat(
              variants.map((d) => ({
                href: `/rezepte/${recipe.id}?geraet=${d.device}`,
                label: DEVICES.find((x) => x.value === d.device)?.short ?? d.device,
                current: active?.device === d.device,
              })),
            )
            .concat(combo ? [{ href: `/rezepte/${recipe.id}?geraet=beide`, label: "Beide", current: showCombo }] : [])
            .map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                replace
                scroll={false}
                aria-current={tab.current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-5 text-base font-semibold transition-all duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]",
                  tab.current
                    ? "border-transparent bg-linear-to-r from-primary to-brand-deep text-primary-foreground shadow-float"
                    : "border-border bg-card hover:border-foreground/40",
                )}
              >
                {tab.label}
              </Link>
            ))}
        </nav>
      )}

      <div
        className={cn(
          "grid gap-10",
          variants.length > 0 || combo ? "mt-6" : "mt-10",
          "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12",
        )}
      >
        <div className="lg:sticky lg:top-24 lg:self-start">
          {/* Spec 12: Hinweis auf gespeicherte Notizen direkt bei den Zutaten, Tipp springt zur Notiz */}
          {notes.length > 0 && (
            <ul aria-label="Notizen zu diesem Rezept" className="mb-4 space-y-2">
              {notes.map((note) => (
                <li key={note.id}>
                  <a
                    href={`#notiz-${note.id}`}
                    className="flex min-h-11 items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium transition-colors duration-150 ease-out outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <NotebookPen className="size-4 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="text-muted-foreground">Notiz: </span>
                      {note.question}
                    </span>
                    <ArrowDown className="size-4 shrink-0 text-primary" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <ScaledIngredients
            ingredients={recipe.ingredients}
            baseServings={recipe.servings}
            marks={marks}
            shopping={{ recipeId: recipe.id, title: recipe.title, ingredients: withSubstitutes.ingredients }}
          />
          <div className="mt-4">
            <SubstituteSheet recipeId={recipe.id} ingredients={substituteIngredients} />
          </div>
          <div className="mt-6">
            <NutritionCard recipeId={recipe.id} result={nutrition} replaced={withSubstitutes.replaced} />
          </div>
        </div>

        <section aria-labelledby="zubereitung" className="space-y-5">
          <div className="space-y-3">
            <h2 id="zubereitung" className="text-2xl font-semibold tracking-tight">
              {activeLabel ? `Zubereitung mit ${activeLabel}` : "Zubereitung"}
            </h2>
            {active && !showCombo && <DeviceBadge device={active.device} status={active.status} showStatus className="shadow-none" />}
            {showCombo && (
              <div className="space-y-3">
                <span className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-sm font-semibold">
                  <CookingPot className="size-4 text-primary" aria-hidden />
                  TM6 +
                  <Fan className="size-4 text-primary" aria-hidden />
                  Heißluft
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-medium",
                      combo.status === "getestet" ? "text-[#1f7a4d] dark:text-[#6fd3a0]" : "text-muted-foreground",
                    )}
                  >
                    <span aria-hidden>·</span>
                    {combo.status === "getestet" ? (
                      <BadgeCheck className="size-4" aria-hidden />
                    ) : (
                      <Sparkles className="size-4" aria-hidden />
                    )}
                    {combo.status === "getestet" ? "getestet" : "von KI geplant"}
                  </span>
                </span>
                <p className="text-lg font-medium">{combo.benefit}</p>
                {combo.status !== "getestet" && <MarkTestedButton recipeId={recipe.id} device="beide" />}
              </div>
            )}
            {originalChanged && (
              <p className="flex items-start gap-2 rounded-2xl border border-[#8a5a00]/30 bg-[#f0c060]/15 p-3 text-sm font-medium text-[#8a5a00] dark:text-[#f0c060]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                Das Original wurde nach der Umrechnung geändert. Bitte prüfen oder neu umrechnen.
              </p>
            )}
          </div>
          {showCombo ? (
            <ol className="space-y-6">
              {combo.steps.map((step, index) => (
                <li key={index} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand to-brand-deep text-lg font-semibold text-primary-foreground"
                  >
                    {index + 1}
                  </span>
                  <div className="space-y-2 pt-1.5">
                    {step.parallel && (
                      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                        <ArrowLeftRight className="size-4" aria-hidden />
                        Währenddessen
                      </p>
                    )}
                    {step.device && (
                      <div className="flex flex-wrap items-center gap-2">
                        <DeviceBadge device={step.device} status="ki" className="shadow-none" />
                        {step.settings && (
                          <span className="inline-flex rounded-xl bg-secondary px-3 py-1 text-base font-semibold tabular-nums">
                            {formatSettings(step.device, step.settings)}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-xl leading-relaxed whitespace-pre-line">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : activeSteps && active ? (
            <ol className="space-y-6">
              {activeSteps.map((step, index) => (
                <li key={index} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand to-brand-deep text-lg font-semibold text-primary-foreground"
                  >
                    {index + 1}
                  </span>
                  <div className="space-y-2 pt-1.5">
                    {step.settings && (
                      <p className="inline-flex rounded-xl bg-secondary px-3 py-1 text-base font-semibold tabular-nums">
                        {formatSettings(active.device, step.settings)}
                      </p>
                    )}
                    <p className="text-xl leading-relaxed whitespace-pre-line">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <ol className="space-y-6">
              {recipe.steps.map((step, index) => (
                <li key={index} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand to-brand-deep text-lg font-semibold text-primary-foreground"
                  >
                    {index + 1}
                  </span>
                  <p className="pt-1.5 text-xl leading-relaxed whitespace-pre-line">{step}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Spec 12: Fragen an die KI und gespeicherte Notizen. Allergie-Hinweis wird bei jedem Aufruf frisch geprüft. */}
      <section aria-labelledby="fragen" className="mt-12 space-y-6 border-t border-border pt-8">
        <h2 id="fragen" className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <MessageCircleQuestion className="size-6 text-primary" aria-hidden />
          Fragen und Notizen
        </h2>
        {notes.length > 0 && (
          <ul className="space-y-4">
            {notes.map((note) => {
              const warnings = allergenWarnings(note.answer, rules, names);
              return (
                <li key={note.id} id={`notiz-${note.id}`} className="scroll-mt-24 space-y-3 rounded-[1.25rem] border border-border bg-card p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="pt-2 text-lg font-semibold">{note.question}</p>
                    <DeleteNoteButton recipeId={recipe.id} noteId={note.id} />
                  </div>
                  <p className="text-lg leading-relaxed whitespace-pre-line">{note.answer}</p>
                  {warnings.length > 0 && <AllergenHint warnings={warnings} />}
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Sparkles className="size-4" aria-hidden />
                    KI-Antwort{note.author ? `, gespeichert von ${note.author}` : ""} am {formatNoteDate(note.createdAt)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        <div className="max-w-2xl">
          <AskRecipe recipeId={recipe.id} />
        </div>
      </section>

      {(recipe.sourceNote || (recipe.sourceUrl && hostname)) && (
        <p className="mt-12 border-t border-border pt-6 text-muted-foreground">
          Quelle: {recipe.sourceNote}
          {recipe.sourceNote && recipe.sourceUrl && hostname && " · "}
          {recipe.sourceUrl && hostname && (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex min-h-11 items-center gap-1 rounded-md font-medium text-primary underline-offset-4 transition-colors duration-150 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {hostname}
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
        </p>
      )}
    </article>
  );
}

// "JJJJ-MM-TT HH:MM:SS" aus SQLite → "TT.MM.JJJJ"
function formatNoteDate(sqlite: string): string {
  const [y, m, d] = sqlite.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}
