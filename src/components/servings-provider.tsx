"use client";
// Gewählte Portionen für die ganze Rezeptseite: Zutatenliste und Zubereitung rechnen mit derselben Zahl
import { createContext, useContext, useState } from "react";

type Servings = { servings: number; setServings: React.Dispatch<React.SetStateAction<number>>; baseServings: number; factor: number };

const ServingsContext = createContext<Servings | null>(null);

export function ServingsProvider({ baseServings, children }: { baseServings: number; children: React.ReactNode }) {
  const [servings, setServings] = useState(baseServings);
  return <ServingsContext.Provider value={{ servings, setServings, baseServings, factor: servings / baseServings }}>{children}</ServingsContext.Provider>;
}

export function useServings(): Servings {
  const value = useContext(ServingsContext);
  if (!value) throw new Error("useServings braucht einen ServingsProvider");
  return value;
}
