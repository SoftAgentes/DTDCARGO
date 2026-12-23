/**
 * SDD-0747 · Aviso compartido: el botón de acción no desborda la franja en
 * anchos extremos (180×400, equivalente a zoom 200 %).
 *
 * Caso #941 (Almacén CN): «Ver contenedores en camino» medía 188 px dentro de
 * una franja compacta de 164 px con padding horizontal de 12 px; el botón
 * terminaba en x=208 sobre un viewport de 180 px y llevaba el documento a
 * 208/180. La causa era `.studio-aviso-accion { flex-shrink: 0 }` sumada al
 * `white-space: nowrap` de `.studio-btn`.
 *
 * jsdom no calcula layout: la parte CSS lee `studio.css` y `tokens.css` reales
 * y aplica un modelo determinista de la caja flex (mismo cálculo que #941);
 * la parte DOM comprueba que la acción sigue siendo accesible y con el copy
 * intacto.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Aviso } from "./Aviso";

afterEach(cleanup);

const RAIZ = process.cwd();
const studioCss = readFileSync(join(RAIZ, "app/studio/studio.css"), "utf8");
const tokensCss = readFileSync(join(RAIZ, "app/studio/tokens.css"), "utf8");

const ETIQUETA_LARGA = "Ver contenedores en camino";
/** Ancho intrínseco medido en navegador para la etiqueta larga a 13,5 px (#941). */
const ANCHO_INTRINSECO = 188;

type Regla = Map<string, string>;

function reglas(css: string): Regla {
  const out: Regla = new Map();
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(limpio))) {
    const selector = m[1].replace(/\s+/g, " ").trim();
    if (selector) out.set(selector, m[2]);
  }
  return out;
}

function prop(cuerpo: string | undefined, nombre: string): string | null {
  if (!cuerpo) return null;
  for (const decl of cuerpo.split(";")) {
    const idx = decl.indexOf(":");
    if (idx < 0) continue;
    if (decl.slice(0, idx).trim() === nombre) return decl.slice(idx + 1).trim();
  }
  return null;
}

function valor(r: Regla, selector: string, nombre: string): string | null {
  return prop(r.get(selector), nombre);
}

function bloqueDeTokens(css: string, selector: string): string {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const inicio = limpio.indexOf(`${selector} {`);
  if (inicio < 0) throw new Error(`bloque de tokens ausente: ${selector}`);
  const abre = limpio.indexOf("{", inicio);
  const cierra = limpio.indexOf("}", abre);
  return limpio.slice(abre + 1, cierra);
}

function tokensDe(densidad: "normal" | "compact" | "ultra"): Record<string, number> {
  const base = bloqueDeTokens(tokensCss, ":root");
  const extra =
    densidad === "normal" ? "" : bloqueDeTokens(tokensCss, `[data-density="${densidad}"]`);
  const salida: Record<string, number> = {};
  for (const decl of `${base};${extra}`.split(";")) {
    const m = decl.match(/^\s*(--[\w-]+)\s*:\s*(\d+(?:\.\d+)?)px\s*$/);
    if (m) salida[m[1]] = Number(m[2]);
  }
  return salida;
}

type ContratoAccion = {
  encoge: boolean;
  maxWidthCien: boolean;
  minWidthCero: boolean;
  envuelve: boolean;
  overflowWrap: boolean;
  minHeight: number;
};

function flexShrinkDe(cuerpo: string | undefined): number {
  const explicito = prop(cuerpo, "flex-shrink");
  if (explicito !== null) return Number.parseFloat(explicito);
  const flex = prop(cuerpo, "flex");
  if (!flex) return 1; // valor inicial de flex-shrink
  if (flex === "none") return 0;
  const partes = flex.trim().split(/\s+/);
  if (partes.length >= 2 && /^\d+(?:\.\d+)?$/.test(partes[1])) return Number.parseFloat(partes[1]);
  return 1;
}

function contratoAccion(css: string): ContratoAccion {
  const r = reglas(css);
  const accion = r.get(".studio-aviso-accion");
  const btn = r.get(".studio-btn");
  const btnSm = r.get(".studio-btn-sm");
  const compactoSm = r.get('[data-density="compact"] .studio-btn-sm');
  const whiteSpace = prop(accion, "white-space") ?? prop(btn, "white-space");
  const overflowWrap = prop(accion, "overflow-wrap");
  const minHeight = Math.max(
    Number.parseFloat(prop(btnSm, "min-height") ?? "0"),
    Number.parseFloat(prop(compactoSm, "min-height") ?? "0"),
  );
  return {
    encoge: flexShrinkDe(accion) >= 1,
    maxWidthCien: prop(accion, "max-width") === "100%",
    minWidthCero: prop(accion, "min-width") === "0",
    envuelve: whiteSpace === "normal" || whiteSpace === "pre-wrap" || whiteSpace === "break-spaces",
    overflowWrap: overflowWrap === "anywhere" || overflowWrap === "break-word",
    minHeight,
  };
}

/**
 * Modelo de la caja del aviso para el caso #941: viewport de 180 px, margen de
 * página de 8 px por lado, franja compacta y botón de 188 px intrínsecos.
 * Devuelve el borde derecho del botón y el scrollWidth de la página.
 */
function geometriaAviso(
  css: string,
  opciones: { viewport: number; compacto: boolean; densidad: "normal" | "compact" | "ultra" },
) {
  const r = reglas(css);
  const tokens = tokensDe(opciones.densidad);
  const selector = opciones.compacto ? ".studio-aviso-compacto" : ".studio-aviso";
  const padding = valor(r, selector, "padding");
  if (!padding) throw new Error(`falta padding en ${selector}`);
  const refs = [...padding.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
  const horizontalRef = refs.length > 1 ? refs[1] : refs[0];
  if (!horizontalRef) throw new Error(`padding sin token horizontal en ${selector}`);
  const paddingX = tokens[horizontalRef];
  if (paddingX === undefined) throw new Error(`token horizontal sin valor: ${horizontalRef}`);

  const margenPagina = 8;
  const anchoAviso = opciones.viewport - margenPagina * 2;
  const interior = anchoAviso - paddingX * 2;
  const contrato = contratoAccion(css);
  const puedeAjustar = contrato.envuelve && (contrato.encoge || contrato.maxWidthCien);
  const anchoBoton = puedeAjustar ? Math.min(ANCHO_INTRINSECO, interior) : ANCHO_INTRINSECO;
  const izquierdaBoton = margenPagina + paddingX;
  const derechaBoton = izquierdaBoton + anchoBoton;
  const textoDesborda = !contrato.envuelve && ANCHO_INTRINSECO > interior;
  const scrollWidth = Math.max(opciones.viewport, derechaBoton);
  return {
    contrato,
    interior,
    anchoBoton,
    derechaBoton,
    scrollWidth,
    desborda: scrollWidth > opciones.viewport || textoDesborda,
  };
}

describe("SDD-0747 · Aviso compartido sin desborde horizontal", () => {
  it("la franja y su cuerpo contienen el contenido, y la acción cede ancho y envuelve", () => {
    const r = reglas(studioCss);
    expect(valor(r, ".studio-aviso", "display")).toBe("flex");
    expect(valor(r, ".studio-aviso", "flex-wrap")).toBe("wrap");
    expect(valor(r, ".studio-aviso", "min-width")).toBe("0");
    expect(valor(r, ".studio-aviso", "max-width")).toBe("100%");
    expect(valor(r, ".studio-aviso-cuerpo", "min-width")).toBe("0");
    expect(valor(r, ".studio-aviso-cuerpo", "overflow-wrap")).toMatch(/^(anywhere|break-word)$/);

    const contrato = contratoAccion(studioCss);
    expect(contrato.encoge).toBe(true);
    expect(contrato.maxWidthCien).toBe(true);
    expect(contrato.minWidthCero).toBe(true);
    expect(contrato.envuelve).toBe(true);
    expect(contrato.overflowWrap).toBe(true);
    // El foco visible del botón secundario sigue vigente tras el reflujo.
    expect(valor(reglas(studioCss), ".studio-btn-ghost:focus-visible", "outline")).toBe(
      "2px solid var(--accion)",
    );
  });

  it("conserva el piso táctil de 32 px en compacto y 36 px en normal", () => {
    const contrato = contratoAccion(studioCss);
    expect(contrato.minHeight).toBeGreaterThanOrEqual(32);
    expect(valor(reglas(studioCss), ".studio-btn-sm", "min-height")).toBe("36px");
    expect(
      valor(reglas(studioCss), '[data-density="compact"] .studio-btn-sm', "min-height"),
    ).toBe("32px");
    // La regla de la acción no reduce el alto mínimo del botón.
    const accion = reglas(studioCss).get(".studio-aviso-accion");
    expect(prop(accion, "min-height")).toBeNull();
  });

  it("a 180×400 el botón de 188 px cabe en la franja compacta y la página mide 180", () => {
    const g = geometriaAviso(studioCss, { viewport: 180, compacto: false, densidad: "compact" });
    expect(g.interior).toBe(140); // 164 de franja − 2 × 12 de padding
    expect(g.anchoBoton).toBe(140);
    expect(g.derechaBoton).toBeLessThanOrEqual(180 - 8);
    expect(g.scrollWidth).toBe(180);
    expect(g.desborda).toBe(false);
  });

  it.each([
    [180, "compact"],
    [360, "compact"],
    [390, "compact"],
    [768, "normal"],
    [1440, "normal"],
  ] as const)("en %i px la página no desborda ni con etiqueta larga", (viewport, densidad) => {
    for (const compacto of [false, true]) {
      const g = geometriaAviso(studioCss, { viewport, compacto, densidad });
      expect(g.scrollWidth, `viewport ${viewport} compacto=${compacto}`).toBe(viewport);
      expect(g.desborda, `viewport ${viewport} compacto=${compacto}`).toBe(false);
      expect(g.anchoBoton).toBeLessThanOrEqual(g.interior);
    }
  });

  it("el marcado mantiene el copy, la acción accesible y ninguna clase de estilo en línea", async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Aviso
        tono="info"
        compacto
        titulo="Recepciones consolidadas"
        accion={{ etiqueta: ETIQUETA_LARGA, onClick }}
      >
        2 recepciones ya consolidadas no se muestran: salieron de la bodega.
      </Aviso>,
    );
    const franja = screen.getByRole("status");
    expect(franja).toHaveClass("studio-aviso", "studio-aviso-compacto");
    expect(franja.getAttribute("style")).toBeNull();
    const boton = screen.getByRole("button", { name: ETIQUETA_LARGA });
    expect(boton).toHaveAttribute("type", "button");
    expect(boton).toHaveClass("studio-btn", "studio-btn-ghost", "studio-btn-sm", "studio-aviso-accion");
    expect(boton.textContent).toBe(ETIQUETA_LARGA);
    expect(boton.getAttribute("style")).toBeNull();
    // El icono compartido solo trae `flex-shrink: 0`; ningún nodo pinta color,
    // fondo, borde ni sombra en línea (mismo contrato que SDD-0628).
    for (const nodo of Array.from(container.querySelectorAll<HTMLElement>("[style]"))) {
      expect(nodo.getAttribute("style")).not.toMatch(/color|background|border|shadow/i);
    }
    await userEvent.click(boton);
    expect(onClick).toHaveBeenCalledTimes(1);
    boton.focus();
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  describe("mutantes: el contrato detecta el caso anterior de #941", () => {
    it("M1 · la regla vieja (flex-shrink: 0, nowrap, sin max-width) vuelve a 208/180", () => {
      const vieja = studioCss.replace(
        /\.studio-aviso-accion \{[^}]*\}/,
        ".studio-aviso-accion {\n  flex-shrink: 0;\n  align-self: center;\n}",
      );
      expect(vieja).not.toBe(studioCss);
      const g = geometriaAviso(vieja, { viewport: 180, compacto: false, densidad: "compact" });
      expect(g.contrato.encoge).toBe(false);
      expect(g.contrato.envuelve).toBe(false);
      expect(g.anchoBoton).toBe(188);
      expect(g.derechaBoton).toBe(208);
      expect(g.scrollWidth).toBe(208);
      expect(g.desborda).toBe(true);
    });

    it("M2 · quitar solo el max-width de la acción permite que un botón sin encoger desborde", () => {
      const mutada = studioCss.replace(/(\.studio-aviso-accion \{[\s\S]*?)  max-width: 100%;\r?\n/, "$1");
      expect(mutada).not.toBe(studioCss);
      // Con flex-shrink 1 todavía puede encoger; forzamos shrink 0 para aislar max-width.
      const sinAmbos = mutada.replace(/(\.studio-aviso-accion \{[\s\S]*?)flex: 0 1 auto;/, "$1flex-shrink: 0;");
      expect(sinAmbos).not.toBe(mutada);
      const g = geometriaAviso(sinAmbos, { viewport: 180, compacto: false, densidad: "compact" });
      expect(g.scrollWidth).toBe(208);
      expect(g.desborda).toBe(true);
    });

    it("M3 · quitar white-space: normal deja la etiqueta en una línea y desborda el texto", () => {
      const mutada = studioCss.replace(/(\.studio-aviso-accion \{[\s\S]*?)  white-space: normal;\r?\n/, "$1");
      expect(mutada).not.toBe(studioCss);
      const g = geometriaAviso(mutada, { viewport: 180, compacto: false, densidad: "compact" });
      expect(g.contrato.envuelve).toBe(false);
      expect(g.desborda).toBe(true);
    });
  });
});
