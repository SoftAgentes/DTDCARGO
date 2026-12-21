import type { ReactNode } from "react";

/** SDD-0688 · Columna neutra. No sustituye formularios, listas ni controles. */
export type SeparacionPila = "1" | "2" | "3" | "4" | "5" | "6" | "8" | "10" | "12" | "16";
const separaciones = {
  "1": "var(--s-1)", "2": "var(--s-2)", "3": "var(--s-3)",
  "4": "var(--s-4)", "5": "var(--s-5)", "6": "var(--s-6)",
  "8": "var(--s-8)", "10": "var(--s-10)", "12": "var(--s-12)", "16": "var(--s-16)",
} as const;

export function Pila({ children, separacion }: {
  children: ReactNode;
  separacion: SeparacionPila;
}) {
  if (!Object.hasOwn(separaciones, separacion)) throw new Error("Pila requiere un token de separación del Studio");
  return <div style={{ display: "flex", flexDirection: "column", gap: separaciones[separacion] }}>{children}</div>;
}
