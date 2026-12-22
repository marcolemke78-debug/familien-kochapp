import { describe, it, expect } from "vitest";
import { parseIngredientLine } from "./ingredients";
import { fingerprint, scaleStepText, scaleVessels, stepAmounts, toStepMap, unassigned } from "./step-ingredients";

const ing = (...lines: string[]) => lines.map(parseIngredientLine);

describe("toStepMap (Antwort der KI prüfen)", () => {
  const list = ing("Für die Creme:", "40 g Zorbelsamen", "300 ml Plimmsaft", "150 g Zorbeln");

  it("übersetzt Nummern in Positionen", () => {
    const out = { steps: [{ step: 1, ingredients: [{ number: 2, share: 1 }, { number: 3, share: 1 }] }, { step: 2, ingredients: [{ number: 4, share: 0.5 }] }] };
    expect(toStepMap(out, list, 3)).toEqual([[{ i: 1, share: 1 }, { i: 2, share: 1 }], [{ i: 3, share: 0.5 }], []]);
  });

  it("verwirft Überschriften, unbekannte Nummern, Doppelte und unbekannte Schritte", () => {
    const out = { steps: [{ step: 1, ingredients: [1, 2, 2, 9, 0].map((number) => ({ number, share: 1 })) }, { step: 7, ingredients: [{ number: 3, share: 1 }] }] };
    expect(toStepMap(out, list, 1)).toEqual([[{ i: 1, share: 1 }]]);
  });

  it("macht aus unmöglichen Anteilen 'gesamt' (null)", () => {
    const over = { steps: [{ step: 1, ingredients: [{ number: 4, share: 1 }] }, { step: 2, ingredients: [{ number: 4, share: 0.5 }] }] };
    expect(toStepMap(over, list, 2)).toEqual([[{ i: 3, share: null }], [{ i: 3, share: null }]]);
    const zero = { steps: [{ step: 1, ingredients: [{ number: 4, share: 0 }] }] };
    expect(toStepMap(zero, list, 1)).toEqual([[{ i: 3, share: null }]]);
  });

  it("lässt gerundete Drittel gelten", () => {
    const third = { steps: [1, 2, 3].map((step) => ({ step, ingredients: [{ number: 4, share: 0.34 }] })) };
    expect(toStepMap(third, list, 3).flat().every((u) => u.share === 0.34)).toBe(true);
  });
});

describe("stepAmounts", () => {
  const texts = (map: Parameters<typeof stepAmounts>[1], factor: number, ...lines: string[]) =>
    stepAmounts(ing(...lines), map, factor).map((step) => step.map((a) => [a.amount, a.name, a.note].filter(Boolean).join(" ")));

  it("zeigt ganze Mengen, passend zu den Portionen", () => {
    const map = [[{ i: 0, share: 1 }]];
    expect(texts(map, 1, "40 g Zorbelsamen")).toEqual([["40 g Zorbelsamen"]]);
    expect(texts(map, 2, "40 g Zorbelsamen")).toEqual([["80 g Zorbelsamen"]]);
  });

  it("zeigt Teilmengen mit Anteil", () => {
    expect(texts([[{ i: 0, share: 0.5 }], [{ i: 0, share: 0.5 }]], 1, "150 g Zorbeln")).toEqual([["75 g Zorbeln (½)"], ["75 g Zorbeln (½)"]]);
    expect(texts([[{ i: 0, share: 0.4 }], [{ i: 0, share: 0.6 }]], 1, "100 g Zorbeln")).toEqual([["40 g Zorbeln (Teil)"], ["60 g Zorbeln (Teil)"]]);
  });

  it("rundet Teilmengen auch bei Faktor 1, die Summe stimmt mit der Liste", () => {
    expect(texts([[{ i: 0, share: 1 / 3 }], [{ i: 0, share: 2 / 3 }]], 1, "100 g Zorbeln")).toEqual([["35 g Zorbeln (⅓)"], ["65 g Zorbeln (⅔)"]]);
    expect(texts([[{ i: 0, share: 0.5 }], [{ i: 0, share: 0.5 }]], 1, "125 g Zorbeln")).toEqual([["65 g Zorbeln (½)"], ["60 g Zorbeln (½)"]]);
  });

  it("zeigt 'gesamt' ohne klare Aufteilung oder wenn sich die Menge nicht teilen lässt", () => {
    expect(texts([[{ i: 0, share: null }], [{ i: 0, share: null }]], 1, "150 g Zorbeln")).toEqual([["150 g Zorbeln (gesamt)"], ["150 g Zorbeln (gesamt)"]]);
    expect(texts([[{ i: 0, share: 0.5 }], [{ i: 0, share: 0.5 }]], 1, "1 g Zorbelpulver")).toEqual([["1 g Zorbelpulver (gesamt)"], ["1 g Zorbelpulver (gesamt)"]]);
  });

  it("zeigt Zutaten ohne Zahl nur mit Namen und teilt Spannen", () => {
    expect(texts([[{ i: 0, share: 0.5 }, { i: 1, share: 0.5 }]], 1, "Plimm nach Geschmack", "2–4 Zorbeln")).toEqual([["Plimm nach Geschmack", "1–2 Zorbeln (½)"]]);
  });
});

describe("unassigned", () => {
  it("nennt Zutaten ohne Schritt, aber keine Überschriften", () => {
    expect(unassigned(ing("Für oben:", "1 Zorbel", "2 Plimms"), [[{ i: 1, share: 1 }]])).toEqual([2]);
  });
});

describe("scaleStepText", () => {
  const twice = (text: string, names: string[] = []) => scaleStepText(text, 2, names);

  it("lässt den Text beim Faktor 1 unverändert", () => {
    expect(scaleStepText("0,333 l Plimm", 1, [])).toBe("0,333 l Plimm");
  });

  it("rechnet Mengen mit Einheit um", () => {
    expect(twice("Mit 100 ml Plimm und ½ TL Zorbel rühren.")).toBe("Mit 200 ml Plimm und 1 TL Zorbel rühren.");
    expect(twice("Übrigen Plimm (150 g) in 1 EL Zorbelöl geben.")).toBe("Übrigen Plimm (300 g) in 2 EL Zorbelöl geben.");
    expect(twice("Mit 2–3 Prisen Plimm, 1 bis 2 EL Zorbel")).toBe("Mit 4–6 Prisen Plimm, 2 bis 4 EL Zorbel");
    expect(twice("250ml Plimm, 1.500 g Zorbel, 1,5 kg Fump")).toBe("500ml Plimm, 3000 g Zorbel, 3 kg Fump");
  });

  it("lässt Zeiten, Temperaturen, Stufen, Maße und Anzahlen in Ruhe", () => {
    const text = "In 20 Scheiben und 1,5 cm Würfel schneiden, 3 Sek./Stufe 6, 10–15 Min./120 °C, Zone 1, 6 Mulden, 4 ofenfeste Förmchen (25 x 11 cm), 500-ml-Glas, 400 g-Form.";
    expect(twice(text, ["Zorbel"])).toBe(text);
  });

  it("lässt 'je' und 'pro Portion' in Ruhe", () => {
    for (const text of ["Jeweils 2 EL Teig hineingeben.", "Je 1 EL Plimm darüber.", "mit je ca. 1 TL Zorbel", "2 EL Plimm pro Portion zugeben."]) {
      expect(twice(text)).toBe(text);
    }
  });

  it("rechnet Stückzahlen nur bei Zutaten dieses Schritts um", () => {
    expect(twice("1 Zorbel und 1 Plimmzehe hacken, 3 Fumps dazu.", ["Zorbeln, rot", "Plimm"])).toBe("2 Zorbel und 2 Plimmzehe hacken, 3 Fumps dazu.");
    expect(twice("Zorbel in 2 Zorbelhälften teilen.", ["Zorbel"])).toBe("Zorbel in 2 Zorbelhälften teilen.");
  });
});

describe("fingerprint", () => {
  it("ändert sich mit Zutaten oder Schritten, sonst nicht", async () => {
    const a = await fingerprint(ing("40 g Zorbel"), ["Rühren."]);
    expect(await fingerprint(ing("40 g Zorbel"), ["Rühren."])).toBe(a);
    expect(await fingerprint(ing("50 g Zorbel"), ["Rühren."])).not.toBe(a);
    expect(await fingerprint(ing("40 g Zorbel"), ["Kneten."])).not.toBe(a);
  });
});

describe("scaleVessels (Gläser, Schalen, Teller je Portion)", () => {
  it("passt die Anzahl an, wenn sie der Portionenzahl des Rezepts entspricht", () => {
    expect(scaleVessels("Auf zwei Gläser verteilen.", 2, 3)).toBe("Auf drei Gläser verteilen.");
    expect(scaleVessels("In zwei Gläsern schichten.", 2, 4)).toBe("In vier Gläsern schichten.");
    expect(scaleVessels("Auf 4 ofenfeste Förmchen verteilen.", 4, 6)).toBe("Auf 6 ofenfeste Förmchen verteilen.");
    expect(scaleVessels("Zwei Dessertgläser füllen.", 2, 15)).toBe("15 Dessertgläser füllen.");
  });

  it("setzt Einzahl und Mehrzahl richtig", () => {
    expect(scaleVessels("Auf zwei Gläser verteilen.", 2, 1)).toBe("Auf 1 Glas verteilen.");
    expect(scaleVessels("In zwei Schalen geben.", 2, 1)).toBe("In 1 Schale geben.");
    expect(scaleVessels("In ein Glas füllen.", 1, 2)).toBe("In zwei Gläser füllen.");
    expect(scaleVessels("In einem Glas schichten, in einer Schale servieren.", 1, 3)).toBe("In drei Gläsern schichten, in drei Schalen servieren.");
  });

  it("lässt alles andere in Ruhe", () => {
    for (const text of ["In zwei Schüsseln mischen.", "Auf drei Gläser verteilen.", "Je zwei Gläser füllen.", "Zwei Zorbeln hacken.", "Auf einen Teller legen.", "5 Minuten glasig dünsten."]) {
      expect(scaleVessels(text, 2, 4)).toBe(text);
    }
    expect(scaleVessels("Auf zwei Gläser verteilen.", 2, 2)).toBe("Auf zwei Gläser verteilen.");
  });
});
