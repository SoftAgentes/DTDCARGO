/**
 * SDD-0686 · fase 3: la app móvil del ERP (`app/m`) y Noticias web sin vino de acción.
 *
 * - `app/m` usa los tokens del Studio y sigue el reparto de la fase 2: botones y
 *   foco en `--accion`, selección y códigos en tinta, eyebrows en `--ink-soft`
 *   (o `--ink-side*` sobre navy) y cifras en tinta. Sin tono `"wine"`.
 * - `--surface-sel`, la selección sobre navy, deja el tinte vino por un blanco.
 * - Noticias web (bloque `data-theme="light"` fijo) usa los tokens web fijos
 *   `--color-accion*` de `app/globals.css`, con los valores claros del Studio.
 * - Lista cerrada: solo queda el rótulo junto a «DTD» (identidad, en el vino
 *   claro del logo); la tarjeta de la ruta pasa a navy. Decisión de Sam: «A en
 *   las dos». Solo baja.
 * - Tampoco quedan hex de la familia vino escritos a mano en `app/m`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cuentaVino, fuentesDe, RAIZ, rel } from "./vino-detector";

const textos = new Map<string, string>();
const inventarios = new Map<string, string[]>();
const medidas = new Map<string, number>();
const leer = (ruta: string): string => {
  if (!textos.has(ruta)) textos.set(ruta, readFileSync(join(RAIZ, ruta), "utf8"));
  return textos.get(ruta)!;
};

const IDENTIDAD =
  "identidad: el rótulo junto a «DTD» en el vino claro del logo (Sam, «A en las dos», 2026-11-22)";
const PERMITIDO: Record<string, { cuenta: number; motivo: string }> = {
  "app/m/page.tsx": { cuenta: 1, motivo: `«OPERARIO» · ${IDENTIDAD}` },
  "app/m/cn/login/page.tsx": { cuenta: 1, motivo: `«OPERARIO» · ${IDENTIDAD}` },
  "app/m/ve/login/page.tsx": { cuenta: 1, motivo: `«DESPACHO VE» · ${IDENTIDAD}` },
};

const HEX_VINO = /#(?:7F0F1A|5E0A12|5A0910|9E1522|A8323E|AE1A28|C2747F|D89AA4|D59FA7)\b/i;

type Inventario = Map<string, { texto: string; cuenta: number }>;
function fuentesEn(bases: string[], aceptar: (ruta: string) => boolean = () => true): Inventario {
  const out: Inventario = new Map();
  for (const base of bases) {
    if (!inventarios.has(base)) inventarios.set(base, fuentesDe(join(RAIZ, base), /\.(tsx?|css)$/).map(rel));
    for (const ruta of inventarios.get(base)!) {
      if (/\.test\.tsx?$/.test(ruta) || !aceptar(ruta)) continue;
      if (!medidas.has(ruta)) medidas.set(ruta, cuentaVino(leer(ruta)));
      out.set(ruta, { texto: leer(ruta), cuenta: medidas.get(ruta)! });
    }
  }
  return out;
}
function cuentasDelMapa(mapa: Inventario): Record<string, number> {
  return Object.fromEntries([...mapa].filter(([, fuente]) => fuente.cuenta > 0).map(([ruta, fuente]) => [ruta, fuente.cuenta]));
}
function inyectar(mapa: Inventario, objetivo: string, texto: string): Inventario {
  if (!mapa.has(objetivo)) throw new Error(`Ruta no inventariada: ${objetivo}`);
  return new Map([...mapa].map(([ruta, fuente]) => [ruta, ruta === objetivo ? { texto, cuenta: cuentaVino(texto) } : fuente]));
}
const esperado = Object.fromEntries(Object.entries(PERMITIDO).map(([f, v]) => [f, v.cuenta]));

describe("SDD-0686 fase 3 · app móvil y Noticias web sin vino de acción", () => {
  it("app/m: el vino que queda está en la lista cerrada, con su cuenta exacta", () => {
    expect(cuentasDelMapa(fuentesEn(["app/m"]))).toEqual(esperado);
  });

  it("Noticias web no tiene vino", () => {
    expect(cuentasDelMapa(fuentesEn(["app/studio/(app)/marketing/noticias-web"]))).toEqual({});
  });

  it("app/m no tiene hex de la familia vino escritos a mano", () => {
    const conHex = [...fuentesEn(["app/m"])].filter(([, fuente]) => HEX_VINO.test(fuente.texto)).map(([ruta]) => ruta);
    expect(conHex).toEqual([]);
  });

  it.each([
    ["un botón en vino", "app/m/_components/BigButton.tsx", 'primary: { bg: "var(--accion)"', 'primary: { bg: "var(--wine)"'],
    ["un tono \"wine\" de KPI", "app/m/cn/_components/OperarioHomeClient.tsx", 'value={today.receipts} tone="ink" />', 'value={today.receipts} tone="wine" />'],
  ])("mutante: %s en app/m se detecta", (_, objetivo, de, a) => {
    const mapa = fuentesEn(["app/m"]);
    const fuente = mapa.get(objetivo);
    if (!fuente) throw new Error(`Ruta no inventariada: ${objetivo}`);
    const original = fuente.texto;
    expect(cuentasDelMapa(mapa)).toEqual(esperado);
    expect(original).toContain(de);
    const mutado = original.replace(de, a);
    expect(fuente.cuenta).toBe(esperado[objetivo] ?? 0);
    expect(cuentasDelMapa(inyectar(mapa, objetivo, original))).toEqual(esperado);
    expect(mutado).not.toBe(original);
    expect(cuentasDelMapa(inyectar(mapa, objetivo, mutado))).toEqual({ ...esperado, [objetivo]: (esperado[objetivo] ?? 0) + 1 });
  });

  it("mutante: una clase focus:border-wine en Noticias web se detecta", () => {
    const objetivo = "app/studio/(app)/marketing/noticias-web/_components/KeywordPanel.tsx";
    const mapa = fuentesEn(["app/studio/(app)/marketing/noticias-web"]);
    const fuente = mapa.get(objetivo);
    if (!fuente) throw new Error(`Ruta no inventariada: ${objetivo}`);
    const original = fuente.texto;
    const ancla = "focus:border-accion ";
    expect(cuentaVino(original)).toBe(0);
    expect(original.split(ancla)).toHaveLength(2);
    const control = original.replace(ancla, "focus:border-ink ");
    const mutado = original.replace(ancla, "focus:border-wine ");
    expect(control).not.toBe(original);
    expect(cuentasDelMapa(inyectar(mapa, objetivo, control))).toEqual({});
    expect(mutado).not.toBe(original);
    expect(cuentasDelMapa(inyectar(mapa, objetivo, mutado))).toEqual({ [objetivo]: 1 });
  });

  it("la selección sobre navy (--surface-sel) es tinta, no vino", () => {
    const linea = leer("app/studio/tokens.css").split("\n").find((l) => l.includes("--surface-sel:")) ?? "";
    expect(linea).toContain("rgba(255,255,255,0.16)");
    expect(linea).not.toMatch(/168,\s*50,\s*62/);
  });

  it("el rótulo junto a «DTD» usa el vino claro del logo y la ruta del camionero es navy (Sam, A en las dos)", () => {
    for (const f of ["app/m/page.tsx", "app/m/cn/login/page.tsx", "app/m/ve/login/page.tsx"]) {
      // Sin respaldo hex: el token llega a /m por app/layout.tsx, que importa globals.css.
      expect(leer(f)).toMatch(/<span style=\{\{ color: "var\(--color-wine-on-dark\)" \}\}>(OPERARIO|DESPACHO VE)<\/span>/);
    }
    const ruta = leer("app/m/ve/camionero/_components/CamioneroClient.tsx");
    expect(ruta).toContain('background: "var(--grad-bienvenida)",');
    expect(ruta).not.toMatch(/linear-gradient\([^)]*--wine/);
  });

  it("el menú de permisos marca hover y opción activa sobre su contenedor, sin vino", () => {
    const css = leer("app/studio/(app)/usuarios/_components/acceso/permisos.css");
    const contenedor = /\.perm-options \{[^}]*background: var\((--[a-z-]+)\)/.exec(css)?.[1];
    const opcion = /\.perm-opt:hover:not\(:disabled\), \.perm-opt\[data-active="true"\] \{ background: var\((--[a-z-]+)\); \}/.exec(css)?.[1];
    expect(contenedor).toBe("--bg-elevated");
    expect(opcion).toBe("--bg-surface");
    expect(opcion).not.toBe(contenedor);
    expect(css).not.toContain("--surface-sel");
  });

  it("los tokens web de acción tienen los valores claros del Studio", () => {
    const web = leer("app/globals.css");
    expect(web).toContain("--color-accion: #1f4fa8;");
    expect(web).toContain("--color-on-accion: #ffffff;");
    expect(web).toContain("--color-accion-text: #1f4fa8;");
    expect(leer("app/studio/tokens.css")).toContain("--accion: #1F4FA8;");
  });
  it.each([
    ["app/m", "app/m/_components/BigButton.tsx"],
    ["app/m", "app/m/cn/_components/OperarioHomeClient.tsx"],
    ["app/studio/(app)/marketing/noticias-web", "app/studio/(app)/marketing/noticias-web/_components/KeywordPanel.tsx"],
  ])("el objetivo omitido no se puede inyectar en %s", (base, objetivo) => {
    const mapa = fuentesEn([base], (ruta) => ruta !== objetivo);
    expect(mapa.has(objetivo)).toBe(false);
    expect(() => inyectar(mapa, objetivo, 'const x = "var(--wine)";')).toThrow("Ruta no inventariada");
  });

});
