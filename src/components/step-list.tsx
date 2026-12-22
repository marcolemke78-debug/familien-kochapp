"use client";
// Arbeitsschritte mit den passenden Zutaten darüber (Spec 13). Rechnet mit den gewählten Portionen.
import { useServings } from "@/components/servings-provider";
import { MARK_STYLE } from "@/components/scaled-ingredients";
import type { IngredientMark } from "@/lib/allergens";
import type { Ingredient } from "@/lib/ingredients";
import { formatAmount, scaleIngredient } from "@/lib/scale";
import { scaleStepText, scaleVessels, stepAmounts, unassigned, type StepAmount, type StepMap } from "@/lib/step-ingredients";
import { cn } from "@/lib/utils";

type Props = {
  steps: { text: string; header?: React.ReactNode }[]; // header: Gerät und Einstellung
  ingredients: Ingredient[];
  marks: (IngredientMark | null)[];
  map: StepMap | null; // null = noch nicht zugeordnet
};

export function StepList({ steps, ingredients, marks, map }: Props) {
  const { factor, servings, baseServings } = useServings();
  const amounts = map ? stepAmounts(ingredients, map, factor) : null;
  const leftover: StepAmount[] = map
    ? unassigned(ingredients, map).map((i) => {
        const scaled = scaleIngredient(ingredients[i], factor);
        return { i, name: scaled.name, amount: [formatAmount(scaled), scaled.unit].filter(Boolean).join(" ") || null, note: null };
      })
    : [];

  return (
    <div className="space-y-6">
      {factor !== 1 && (
        <p className="text-sm text-muted-foreground">
          Mengen für {servings} {servings === 1 ? "Portion" : "Portionen"} umgerechnet. Garzeiten bleiben wie im Rezept.
        </p>
      )}
      <ol className="space-y-6">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-4">
            <span
              aria-hidden
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand to-brand-deep text-lg font-semibold text-primary-foreground"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1 space-y-2 pt-1.5">
              {step.header}
              {amounts && amounts[index]?.length > 0 && <AmountList items={amounts[index]} marks={marks} />}
              <p className="text-xl leading-relaxed whitespace-pre-line">
                {scaleVessels(scaleStepText(step.text, factor, amounts?.[index]?.map((a) => a.name) ?? []), baseServings, servings)}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {leftover.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-medium">Kommt in keinem Schritt vor:</p>
          <AmountList items={leftover} marks={marks} />
        </div>
      )}
    </div>
  );
}

function AmountList({ items, marks }: { items: StepAmount[]; marks: (IngredientMark | null)[] }) {
  return (
    <ul aria-label="Zutaten dafür" className="flex flex-wrap gap-1.5">
      {items.map((item) => {
        const mark = marks[item.i] ?? null;
        const style = mark ? MARK_STYLE[mark.level] : null;
        const replacements = [...new Set(mark?.people.flatMap((p) => (p.replacement ? [p.replacement] : [])))];
        return (
          <li key={item.i} className={cn("rounded-lg bg-secondary px-2.5 py-1 text-sm", style?.text)}>
            {style && <style.Icon className="mr-1 inline size-4 align-text-bottom" role="img" aria-label="Allergie-Hinweis, siehe Zutaten" />}
            {item.amount && <span className="font-semibold tabular-nums">{item.amount} </span>}
            {item.name}
            {item.note && <span className="opacity-75"> {item.note}</span>}
            {replacements.length > 0 && <span className="font-medium"> → Ersatz: {replacements.join(", ")}</span>}
          </li>
        );
      })}
    </ul>
  );
}
