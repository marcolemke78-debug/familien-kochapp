// Spec 07: Nährwerte pro Portion auf der Rezeptseite. Server Component, rechnet frisch aus Zutaten + Zuordnungen.
import { ChevronDown, Info } from "lucide-react";
import { NutritionSheet } from "@/components/nutrition-sheet";
import { LOW_CARB_MAX_CARBS, MICROS, dailyPercent, type MicroValues, type NutritionResult } from "@/lib/nutrition";

const fmt = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: n < 10 ? 1 : 0 });

export function NutritionCard({
  recipeId,
  result,
  replaced,
}: {
  recipeId: number;
  result: NutritionResult;
  replaced: { from: string; to: string }[];
}) {
  if (result.mapped === 0) {
    return (
      <section aria-labelledby="naehrwerte" className="space-y-3 rounded-[1.25rem] border border-border bg-card p-4">
        <h2 id="naehrwerte" className="text-lg font-semibold tracking-tight">
          Nährwerte pro Portion
        </h2>
        <p className="text-sm text-muted-foreground">Noch nicht berechnet. Claude schlägt für jede Zutat einen Eintrag vor, du prüfst und übernimmst.</p>
        <NutritionSheet recipeId={recipeId} label="Nährwerte berechnen" />
      </section>
    );
  }

  const v = result.perServing;
  const rows = [
    { label: "Eiweiß", value: v.protein },
    { label: "Fett", value: v.fat },
    { label: "Kohlenhydrate", value: v.carbs },
    { label: "davon Zucker", value: v.sugar, sub: true },
  ];
  const lowCarb = result.complete && v.carbs <= LOW_CARB_MAX_CARBS;

  return (
    <section aria-labelledby="naehrwerte" className="space-y-4 rounded-[1.25rem] border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="naehrwerte" className="text-lg font-semibold tracking-tight">
          Nährwerte pro Portion
        </h2>
        {lowCarb && <span className="rounded-full bg-emerald-600/10 px-3 py-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">Low Carb</span>}
      </div>
      <p className="text-4xl font-semibold tracking-tight tabular-nums">
        {result.complete ? "" : "mind. "}
        {fmt(v.kcal)} <span className="text-lg font-medium text-muted-foreground">kcal</span>
      </p>
      <dl className="divide-y divide-border">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between py-2 tabular-nums">
            <dt className={r.sub ? "pl-4 text-muted-foreground" : ""}>{r.label}</dt>
            <dd className="font-medium">{fmt(r.value)} g</dd>
          </div>
        ))}
      </dl>
      {result.micros && <MicroDetails micros={result.micros} complete={result.complete} />}
      {replaced.length > 0 && (
        <p className="text-sm text-muted-foreground">Mit Ersatz gerechnet: {replaced.map((r) => `${r.from} → ${r.to}`).join(", ")}</p>
      )}
      {!result.complete && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-500/15 p-3 text-sm font-medium text-amber-800 dark:text-amber-300">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          Unvollständig, ohne: {result.missing.join(", ")}
        </p>
      )}
      <NutritionSheet recipeId={recipeId} label={result.complete ? "Zuordnung ändern" : "Fehlende Zutaten zuordnen"} />
      <p className="text-xs text-muted-foreground">Quelle: Max Rubner-Institut, Bundeslebensmittelschlüssel (BLS) 4.0, CC BY 4.0. Werte sind Richtwerte.</p>
    </section>
  );
}

// Spec 11: aufklappbar ohne JavaScript (<details>), Balken = Anteil am DGE-Referenzwert pro Tag
function MicroDetails({ micros, complete }: { micros: MicroValues; complete: boolean }) {
  return (
    <details className="group rounded-2xl border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 font-medium transition-colors duration-150 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        Mehr Nährwerte
        <ChevronDown className="size-5 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 px-4 pt-1 pb-4">
        <ul className="space-y-3">
          {MICROS.map((m) => {
            const value = micros[m.key];
            const percent = dailyPercent(m.key, value);
            return (
              <li key={m.key} className="space-y-1">
                <div className="flex justify-between gap-2 tabular-nums">
                  <span>{m.label}</span>
                  <span className="font-medium">
                    {complete ? "" : "mind. "}
                    {fmt(value)} {m.unit} <span className="text-muted-foreground">· {percent} %</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(percent, 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted-foreground">
          % = Anteil am Tagesbedarf laut DGE-Referenzwerten für Erwachsene (25–50 Jahre); unterscheiden sich Frauen und Männer, gilt der höhere Wert.
        </p>
      </div>
    </details>
  );
}
