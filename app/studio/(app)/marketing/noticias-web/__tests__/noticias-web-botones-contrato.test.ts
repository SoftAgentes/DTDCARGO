// @vitest-environment node
/**
 * SDD-0688 · Contrato de botones de Noticias Web.
 *
 * Lee el código fuente de los componentes de Noticias Web que tocó el corte
 * de la 0688 y exige que:
 *  1. todo `<button` nativo declare `type=` (sin él, dentro de un `<form>`
 *     el botón envía el formulario);
 *  2. todo `<button` nativo use las clases del sistema (`studio-btn`), salvo
 *     las excepciones nombradas abajo, que no son botones de acción.
 * Los `<ActionButton>` ya traen `type="button"` y `studio-btn` de fábrica.
 *
 * Incluye casos mutantes con cadenas de ejemplo para demostrar que el
 * contrato SÍ falla cuando falta `type` o la clase del sistema.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const NOTICIAS_DIR = join(process.cwd(), "app", "studio", "(app)", "marketing", "noticias-web");
const leer = (rel: string) => readFileSync(join(NOTICIAS_DIR, rel), "utf8");

/** Componentes de Noticias Web con JSX que tocó el corte de la 0688. */
const ARCHIVOS = [
  "_components/CategoryDetector.tsx",
  "_components/KeywordPanel.tsx",
  "_components/ManualPromptModal.tsx",
  "_components/NoticiasWebClient.tsx",
  "_components/PublishModal.tsx",
  "_components/Step0Brief.tsx",
  "_components/Step1Headlines.tsx",
  "_components/Step2Outlines.tsx",
  "_components/Step3Article.tsx",
  "_components/StepIndicator.tsx",
  "publicadas/_components/EditarNoticiaForm.tsx",
] as const;

/**
 * Botones nativos que a propósito NO llevan `studio-btn`, identificados por su
 * `className` literal. No son botones de acción:
 *  - el fondo que cierra el modal (`absolute inset-0`, fuera del orden de tabulación);
 *  - la cabecera desplegable del panel de keywords;
 *  - la tarjeta seleccionable del esquema (`aria-pressed`).
 * Una excepción nueva tiene que añadirse aquí a mano y justificarse.
 */
const EXCEPCIONES: Record<string, string[]> = {
  "_components/ManualPromptModal.tsx": ['className="absolute inset-0"'],
  "_components/PublishModal.tsx": ['className="absolute inset-0"'],
  "_components/KeywordPanel.tsx": [
    'className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-grey-100 transition-colors text-left"',
  ],
  "_components/Step2Outlines.tsx": ['className="text-left transition-colors"'],
};

/** Devuelve la etiqueta de apertura de cada `<button` (con llaves JSX balanceadas). */
function etiquetasButton(src: string): string[] {
  const etiquetas: string[] = [];
  let i = src.indexOf("<button");
  while (i !== -1) {
    const siguiente = src[i + "<button".length];
    // `<buttonX` no es un `<button`.
    if (siguiente !== undefined && /[A-Za-z0-9_]/.test(siguiente)) {
      i = src.indexOf("<button", i + 1);
      continue;
    }
    let j = i + "<button".length;
    let profundidad = 0;
    for (; j < src.length; j++) {
      const c = src[j];
      if (c === "{") profundidad++;
      else if (c === "}") profundidad--;
      else if (c === ">" && profundidad === 0) break;
    }
    etiquetas.push(src.slice(i, j + 1));
    i = src.indexOf("<button", j);
  }
  return etiquetas;
}

/** Lista de incumplimientos del contrato para un fuente. */
function revisar(src: string, excepciones: string[] = []): string[] {
  const fallas: string[] = [];
  for (const etiqueta of etiquetasButton(src)) {
    const resumen = etiqueta.replace(/\s+/g, " ").slice(0, 120);
    if (!/\btype=/.test(etiqueta)) fallas.push(`sin type: ${resumen}`);
    const esExcepcion = excepciones.some((marca) => etiqueta.includes(marca));
    if (!esExcepcion && !/\bstudio-btn\b/.test(etiqueta)) {
      fallas.push(`sin studio-btn: ${resumen}`);
    }
  }
  return fallas;
}

describe("Noticias Web · contrato de botones (SDD-0688)", () => {
  it.each(ARCHIVOS)("%s: todo <button lleva type= y studio-btn", (rel) => {
    expect(revisar(leer(rel), EXCEPCIONES[rel] ?? [])).toEqual([]);
  });

  it("cada excepción sigue existiendo en su archivo (no queda una excepción muerta)", () => {
    for (const [rel, marcas] of Object.entries(EXCEPCIONES)) {
      const etiquetas = etiquetasButton(leer(rel));
      for (const marca of marcas) {
        expect(
          etiquetas.some((e) => e.includes(marca)),
          `${rel}: ${marca}`,
        ).toBe(true);
      }
    }
  });

  it("el corte tiene botones que revisar (el lector no quedó ciego)", () => {
    const total = ARCHIVOS.reduce((n, rel) => n + etiquetasButton(leer(rel)).length, 0);
    expect(total).toBeGreaterThanOrEqual(20);
  });

  it("los <ActionButton> del corte no se cuentan como <button nativos", () => {
    const src = leer("_components/PublishModal.tsx");
    expect(src).toMatch(/<ActionButton\b/);
    expect(etiquetasButton(src).some((e) => e.startsWith("<ActionButton"))).toBe(false);
  });
});

describe("Noticias Web · contrato de botones · casos mutantes", () => {
  it("falla con un <button sin type", () => {
    const mutante = `
      <button
        onClick={() => hacer()}
        className="studio-btn studio-btn-ghost studio-btn-sm"
      >
        Copiar
      </button>`;
    const fallas = revisar(mutante);
    expect(fallas).toHaveLength(1);
    expect(fallas[0]).toMatch(/^sin type:/);
  });

  it("falla con un <button sin studio-btn", () => {
    const mutante = `<button type="button" onClick={() => hacer()} className="px-3 py-2 rounded-md">Copiar</button>`;
    const fallas = revisar(mutante);
    expect(fallas).toHaveLength(1);
    expect(fallas[0]).toMatch(/^sin studio-btn:/);
  });

  it("no se deja engañar por un `>` dentro de una función flecha", () => {
    const mutante = `<button onClick={() => setX((v) => !v)} className="studio-btn">Abrir</button>`;
    expect(revisar(mutante)).toEqual([expect.stringMatching(/^sin type:/)]);
  });

  it("una excepción no perdona la falta de type", () => {
    const mutante = `<button className="absolute inset-0" aria-label="Cerrar" />`;
    expect(revisar(mutante, ['className="absolute inset-0"'])).toEqual([
      expect.stringMatching(/^sin type:/),
    ]);
  });

  it("acepta un botón correcto", () => {
    const sano = `<button type="button" className="studio-btn studio-btn-primary studio-btn-sm">Publicar</button>`;
    expect(revisar(sano)).toEqual([]);
  });
});
