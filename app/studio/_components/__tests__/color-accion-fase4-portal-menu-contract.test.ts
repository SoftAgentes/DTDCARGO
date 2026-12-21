/**
 * SDD-0686 · fase 4 · Portal y web restante: menú lateral del Portal y foco de
 * «Próximo arribo».
 *
 * - El ítem activo del menú deja el degradado vino escrito a mano: es una
 *   selección clara (`--portal-nav-active`) con tinta navy fija
 *   (`--portal-nav-active-ink`), en los dos temas (BD-037/076).
 * - El foco del menú es el azul de acción sobre navy (`--portal-nav-focus` →
 *   `--color-accion-on-dark`), con 3:1 contra el extremo más claro del navy.
 * - El anillo de foco de «Próximo arribo» va sobre el papel y usa
 *   `--color-accion` (3:1 en claro y oscuro); el acento interior no cambia.
 *
 * Solo color: el contrato no mira enlaces, rutas ni condiciones del menú.
 * Cada comprobación es una función pura del texto, y los mutantes pasan por la
 * misma función que el archivo real.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RAIZ } from "./vino-detector";

const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");

const CSS = "app/globals.css";
const MENU = "app/portal/_components/PortalSidebar.tsx";
const PORTADA = "app/portal/(app)/_components/PortalDashboardNorte.tsx";

/** Hex de la familia vino que pintaban la selección del menú. */
const VINO_HEX = /#(?:9e1522|7f0f1a|5a0910|c23c4a|a8323e)\b/i;

/** Bloque CSS desde un selector exacto hasta su `}` (primera aparición desde `desde`). */
function bloque(css: string, selector: string, desde = 0): string {
  const i = css.indexOf(`${selector} {`, desde);
  if (i < 0) return "";
  return css.slice(i, css.indexOf("}", i));
}
function valor(texto: string, nombre: string): string {
  return new RegExp(`${nombre}:\\s*([^;]+);`).exec(texto)?.[1].trim() ?? "";
}

/** La sección del shell navy del Portal: tokens claros y oscuros. */
function seccionMenu(css: string): { claro: string; oscuro: string } {
  const i = css.indexOf("PORTAL · SHELL NAVY");
  return {
    claro: bloque(css, ".portal-sys", i),
    oscuro: bloque(css, '[data-portal-theme="dark"]', i),
  };
}

/** La selección del menú es clara, sin vino ni degradado, y el oscuro no la redefine. */
function seleccionSinVino(css: string): boolean {
  const { claro, oscuro } = seccionMenu(css);
  const activo = valor(claro, "--portal-nav-active");
  return (
    /^#ffffff$/i.test(activo) &&
    !VINO_HEX.test(claro) &&
    !VINO_HEX.test(oscuro) &&
    !/--portal-nav-active:/.test(oscuro)
  );
}

/**
 * Alias declarados en `.portal-sys` y otra vez en el bloque oscuro: el tema vive
 * en un descendiente, y sin la segunda declaración heredaría los valores claros.
 */
function aliasCorrectos(css: string): boolean {
  return Object.values(seccionMenu(css)).every(
    (b) =>
      valor(b, "--portal-nav-active-ink") === "var(--portal-nav-solid)" &&
      valor(b, "--portal-nav-focus") === "var(--color-accion-on-dark)",
  );
}

/** El cuerpo de `SidebarLeaf`: el activo pinta con tinta y el foco con azul. */
function hojaEnTinta(tsx: string): boolean {
  const hoja = tsx.slice(tsx.indexOf("function SidebarLeaf("));
  return (
    hoja.length > 0 &&
    !hoja.includes("--portal-nav-on-active") &&
    hoja.includes('background: active ? "var(--portal-nav-active)" : "transparent"') &&
    hoja.includes('color: active ? "var(--portal-nav-active-ink)" : "var(--portal-nav-ink)"') &&
    hoja.includes('outlineColor: "var(--portal-nav-focus)"')
  );
}

/** El anillo exterior de «Próximo arribo» es el azul de acción, no el acento interior. */
function anilloDeAccion(tsx: string): boolean {
  return (
    tsx.includes("focus-visible:ring-[var(--color-accion)]") &&
    !tsx.includes("focus-visible:ring-[var(--hero-accent)]")
  );
}

function luminancia(h: string): number {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const hexes = (s: string) => [...s.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0]);

describe("SDD-0686 fase 4 · menú del Portal y foco de «Próximo arribo»", () => {
  const css = leer(CSS);

  it("la selección del menú es clara, sin el degradado vino, en los dos temas", () => {
    expect(seleccionSinVino(css)).toBe(true);
  });

  it("mutante: devolver el degradado vino a la selección se detecta (claro y oscuro)", () => {
    expect(
      seleccionSinVino(
        css.replace(
          "--portal-nav-active: #ffffff;",
          "--portal-nav-active: linear-gradient(135deg, #9e1522 0%, #7f0f1a 52%, #5a0910 100%);",
        ),
      ),
    ).toBe(false);
    const { oscuro } = seccionMenu(css);
    const oscuroMutado = oscuro.replace(
      "--portal-nav-solid: #060d1c;",
      "--portal-nav-active: linear-gradient(135deg, #c23c4a, #a8323e 52%, #7f0f1a);\n  --portal-nav-solid: #060d1c;",
    );
    expect(oscuroMutado).not.toBe(oscuro);
    expect(seleccionSinVino(css.replace(oscuro, oscuroMutado))).toBe(false);
  });

  it("los alias de tinta y foco se declaran en .portal-sys y en el bloque oscuro", () => {
    expect(aliasCorrectos(css)).toBe(true);
    // Mutante: el foco vuelve a la tinta blanca del menú.
    expect(
      aliasCorrectos(
        css.replace("--portal-nav-focus: var(--color-accion-on-dark);", "--portal-nav-focus: var(--portal-nav-ink);"),
      ),
    ).toBe(false);
    // Mutante: el bloque oscuro deja de redeclararlos y heredaría los claros.
    const { oscuro } = seccionMenu(css);
    const sinAlias = oscuro
      .replace("  --portal-nav-active-ink: var(--portal-nav-solid);\n", "")
      .replace("  --portal-nav-focus: var(--color-accion-on-dark);\n", "");
    expect(sinAlias).not.toBe(oscuro);
    expect(aliasCorrectos(css.replace(oscuro, sinAlias))).toBe(false);
  });

  it("contrastes: tinta sobre la selección ≥ 4,5:1 y foco contra el navy del menú ≥ 3:1", () => {
    const { claro, oscuro } = seccionMenu(css);
    const seleccion = valor(claro, "--portal-nav-active");
    const tinta = [valor(claro, "--portal-nav-solid"), valor(oscuro, "--portal-nav-solid")];
    for (const t of tinta) {
      expect(t, "tinta").toMatch(/^#[0-9a-f]{6}$/i);
      expect(contraste(t, seleccion), `${t} sobre ${seleccion}`).toBeGreaterThanOrEqual(4.5);
    }
    // Foco: --color-accion-on-dark del @theme (claro) y del portal oscuro.
    const focoClaro = valor(bloque(css, "@theme"), "--color-accion-on-dark");
    const focoOscuro = valor(bloque(css, '[data-portal-theme="dark"]'), "--color-accion-on-dark");
    const pares: [string, string[]][] = [
      [focoClaro, hexes(valor(claro, "--portal-nav-bg"))],
      [focoOscuro, hexes(valor(oscuro, "--portal-nav-bg"))],
    ];
    for (const [foco, fondos] of pares) {
      expect(foco, "foco").toMatch(/^#[0-9a-f]{6}$/i);
      expect(fondos.length, "paradas del navy").toBeGreaterThanOrEqual(3);
      for (const f of fondos) expect(contraste(foco, f), `${foco} contra ${f}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("SidebarLeaf pinta el activo con la tinta de selección y el foco con el azul", () => {
    const tsx = leer(MENU);
    expect(hojaEnTinta(tsx)).toBe(true);
    // Mutantes: el activo vuelve a la tinta blanca y el foco a la tinta del menú.
    expect(
      hojaEnTinta(
        tsx.replace(
          'color: active ? "var(--portal-nav-active-ink)" : "var(--portal-nav-ink)"',
          'color: active ? "var(--portal-nav-on-active)" : "var(--portal-nav-ink)"',
        ),
      ),
    ).toBe(false);
    expect(hojaEnTinta(tsx.replace('outlineColor: "var(--portal-nav-focus)"', 'outlineColor: "var(--portal-nav-ink)"'))).toBe(
      false,
    );
  });

  it("«Próximo arribo»: anillo exterior en --color-accion, ≥ 3:1 sobre el papel en los dos temas", () => {
    const tsx = leer(PORTADA);
    expect(anilloDeAccion(tsx)).toBe(true);
    // Mutante: el anillo vuelve al acento interior (2,26:1 sobre el papel claro).
    expect(
      anilloDeAccion(tsx.replace("focus-visible:ring-[var(--color-accion)]", "focus-visible:ring-[var(--hero-accent)]")),
    ).toBe(false);
    const tema = bloque(css, "@theme");
    const oscuro = bloque(css, '[data-portal-theme="dark"]');
    for (const [anillo, papel] of [
      [valor(tema, "--color-accion"), valor(tema, "--color-paper")],
      [valor(oscuro, "--color-accion"), valor(oscuro, "--color-paper")],
    ]) {
      expect(anillo).toMatch(/^#[0-9a-f]{6}$/i);
      expect(papel).toMatch(/^#[0-9a-f]{6}$/i);
      expect(contraste(anillo, papel), `${anillo} sobre ${papel}`).toBeGreaterThanOrEqual(3);
    }
  });
});
