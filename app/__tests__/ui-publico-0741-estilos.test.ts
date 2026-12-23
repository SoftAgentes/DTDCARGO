/**
 * SDD-0741 · Contratos de estilos y accesibilidad de la web pública y móvil.
 *
 * Cada caso corresponde a un defecto reproducido en navegador; si una regla
 * vuelve al valor anterior, la prueba falla con el motivo concreto.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const leer = (rel: string) => readFileSync(join(raiz, rel), "utf8");

const globals = leer("app/globals.css");
const recursos = leer("app/recursos.css");
const noticiasCss = leer("app/noticias/noticias.css");
const bajaCss = leer("app/email/baja/baja.css");
const mLayout = leer("app/m/layout.tsx");
const registroTsx = leer("app/registro/RegisterForm.tsx");
const entrarTsx = leer("app/entrar/EntrarForm.tsx");
const mCnLogin = leer("app/m/cn/login/page.tsx");
const mVeLogin = leer("app/m/ve/login/page.tsx");
const academiaTsx = leer("app/academia/page.tsx");

function bloque(css: string, encabezado: string): string {
  const i = css.indexOf(`\n${encabezado} {`);
  if (i < 0) throw new Error(`No se encontró el bloque ${encabezado}`);
  return css.slice(i, css.indexOf("}", i));
}

function valor(cuerpo: string, propiedad: string): string {
  const m = cuerpo.match(new RegExp(`\\n\\s*${propiedad}\\s*:\\s*([^;]+);`));
  if (!m) throw new Error(`No se encontró ${propiedad}`);
  return m[1].trim();
}

type Rgb = [number, number, number];

function tokensTema(): Record<string, string> {
  const inicio = globals.indexOf("@theme {");
  const fin = globals.indexOf("\n}", inicio);
  const tema = globals.slice(inicio, fin);
  const tokens: Record<string, string> = {};
  for (const m of tema.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6});/g)) {
    tokens[`--color-${m[1]}`] = m[2];
  }
  return tokens;
}

function hexARgb(hex: string): Rgb {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`Hex inválido: ${hex}`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function luminancia([r, g, b]: Rgb): number {
  const lineal = (v: number) => {
    const u = v / 255;
    return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
}

function contrasteRgb(a: Rgb, b: Rgb): number {
  const [l1, l2] = [luminancia(a), luminancia(b)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Compone un color `rgba(r, g, b, a)` sobre un fondo hex opaco y mide contraste. */
function contrasteRgbaSobre(color: string, fondoHex: string): number {
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/);
  if (!m) throw new Error(`Color inválido: ${color}`);
  const alfa = m[4] === undefined ? 1 : Number(m[4]);
  const fondo = hexARgb(fondoHex);
  const compuesto: Rgb = [0, 1, 2].map((i) => {
    const frente = Number(m[i + 1]);
    return Math.round(frente * alfa + fondo[i] * (1 - alfa));
  }) as Rgb;
  return contrasteRgb(compuesto, fondo);
}

function tokenDe(cuerpo: string, propiedad: string, tokens: Record<string, string>): string {
  const v = valor(cuerpo, propiedad);
  const m = v.match(/^var\((--color-[a-z0-9-]+)\)$/);
  if (!m) throw new Error(`${propiedad} no usa un token de color: ${v}`);
  const hex = tokens[m[1]];
  if (!hex) throw new Error(`Token sin valor en @theme: ${m[1]}`);
  return hex;
}

function bloqueDesde(css: string, inicio: number): string {
  let profundidad = 0;
  for (let i = css.indexOf("{", inicio); i < css.length; i++) {
    if (css[i] === "{") profundidad++;
    else if (css[i] === "}") {
      profundidad--;
      if (profundidad === 0) return css.slice(inicio, i + 1);
    }
  }
  throw new Error("Bloque CSS sin cerrar");
}

function mediaMobile(css: string, prefijo: string): string {
  if (!css.includes(prefijo)) throw new Error(`No se encontró ${prefijo}`);
  let desde = 0;
  while (true) {
    const i = css.indexOf("@media (max-width: 640px) {", desde);
    if (i < 0) break;
    const bloqueMedia = bloqueDesde(css, i);
    if (bloqueMedia.includes(prefijo)) return bloqueMedia;
    desde = i + 1;
  }
  throw new Error(`No se encontró ${prefijo} dentro del media query móvil`);
}

describe("SDD-0741 · estilos", () => {
  it("el FAB de WhatsApp queda debajo del velo y el drawer móvil", () => {
    const fab = bloque(globals, ".fab-stack");
    const z = Number(valor(fab, "z-index"));
    expect(z).toBeLessThan(60);
    expect(z).toBeLessThan(70);
  });

  it("el enlace 'Ver servicio' de las tarjetas navy usa tinta clara y no navy sobre navy", () => {
    const go = bloque(globals, ".svp-pri .go");
    expect(valor(go, "color")).toBe("var(--color-grey-100)");
    const hover = bloque(globals, ".svp-pri:hover .go");
    expect(valor(hover, "color")).toBe("var(--color-accion-on-dark)");
    const star = bloque(globals, ".svp-pri.star");
    expect(valor(star, "border-color")).toBe("var(--color-accion-on-dark)");
    expect(star).not.toMatch(/wine/i);
  });

  it("el pie de la ruta de servicio usa tinta clara sobre la banda navy", () => {
    const capB = bloque(globals, ".f2route .cap b");
    expect(valor(capB, "color")).toBe("var(--color-grey-100)");
  });

  it("en móvil el sello de la ficha sale del posicionamiento absoluto y no tapa el subtítulo", () => {
    const bloqueMobile = mediaMobile(globals, ".f2seal {");
    const reglaSello = bloqueMobile.slice(bloqueMobile.indexOf(".f2seal {"));
    expect(valor(reglaSello, "position")).toBe("static");
    expect(reglaSello).not.toContain("right:");
  });

  it("en móvil la ruta de servicio comprime las paradas en vez de recortar la última", () => {
    const bloqueMobile = mediaMobile(globals, ".f2route .stop {");
    expect(bloqueMobile).toContain("flex: 0 1 auto");
    expect(bloqueMobile).not.toContain("min-width: 56px");
  });

  it("el icono del estado vacío de Actualidad queda centrado", () => {
    const i = noticiasCss.indexOf("\n.actual-empty > svg {");
    expect(i).toBeGreaterThanOrEqual(0);
    const regla = noticiasCss.slice(i, noticiasCss.indexOf("}", i));
    expect(regla).toMatch(/display:\s*block/);
    expect(regla).toMatch(/margin:\s*0 auto/);
  });

  it("el eyebrow dentro de una card clara usa tinta secundaria y no el blanco del hero", () => {
    const regla = bloque(recursos, ".rp-surface .rp-card .rp-eyebrow");
    expect(valor(regla, "color")).toBe("var(--color-grey-700)");
  });

  it("el eyebrow de la baja de correo sigue el token de texto secundario en claro y oscuro", () => {
    const regla = bloque(bajaCss, ".email-baja-eyebrow");
    expect(valor(regla, "color")).toBe("var(--ink-soft)");
  });

  it("el encabezado de contacto conserva el gutter horizontal", () => {
    const regla = bloque(globals, ".cx-c-head");
    expect(valor(regla, "padding")).toContain("var(--gutter)");
  });

  it("la PWA móvil permite zoom (sin maximumScale ni userScalable: false)", () => {
    expect(mLayout).not.toMatch(/maximumScale\s*:\s*1/);
    expect(mLayout).not.toMatch(/userScalable\s*:\s*false/);
  });

  it("la nota final del home sube su opacidad para alcanzar AA sobre el navy claro", () => {
    const regla = bloque(globals, ".home-surface .final-mark");
    const m = regla.match(/rgba\([^)]*,\s*([\d.]+)\)/);
    expect(m, "final-mark declara su color con opacidad").not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(0.7);
  });

  it("los subtítulos de pasos del registro no quedan por debajo de AA", () => {
    expect(registroTsx).toContain('"rgba(255,255,255,0.65)"');
    expect(registroTsx).not.toMatch(/isOn\s*\?\s*"rgba\(255,255,255,0\.7\)"\s*:\s*"rgba\(255,255,255,0\.5\)"/);
  });

  it("el pie de /entrar y los pies de las PWAs móviles se leen sobre navy", () => {
    expect(entrarTsx).not.toContain("rgba(255,255,255,0.45)");
    expect(entrarTsx).toMatch(/DTDCARGO\.COM[^\n]*\n/);
    for (const archivo of [mCnLogin, mVeLogin]) {
      expect(archivo).toMatch(/textAlign:\s*"center",\s*\n\s*font:\s*"500 11px\/1\.4 var\(--f-sans\)",\s*\n\s*color:\s*"var\(--ink-side-soft\)"/);
    }
  });

  it("el pie de /entrar declara opacidad 0.70 y alcanza AA sobre el navy claro", () => {
    const pie = entrarTsx.match(/style=\{\{\s*color:\s*"(rgba\(255,\s*255,\s*255,\s*([\d.]+)\))"\s*\}\}>\s*DTDCARGO\.COM/);
    expect(pie, "el pie de /entrar declara su color con opacidad").not.toBeNull();
    expect(Number(pie![2])).toBeCloseTo(0.7, 2);
    expect(contrasteRgbaSobre(pie![1], "#26406f")).toBeGreaterThanOrEqual(4.5);
  });

  it("los tramos sólidos y textos de la ruta de servicio contrastan sobre la banda navy", () => {
    const tokens = tokensTema();
    const fondo = tokens["--color-ink"];
    const segYou = bloque(globals, ".f2route .seg.you");
    const borde = tokenDe(segYou, "border-color", tokens);
    expect(segYou).not.toContain("var(--color-ink)");
    expect(contrasteRgb(hexARgb(borde), hexARgb(fondo))).toBeGreaterThanOrEqual(3);

    const capB = bloque(globals, ".f2route .cap b");
    expect(
      contrasteRgb(hexARgb(tokenDe(capB, "color", tokens)), hexARgb(fondo)),
    ).toBeGreaterThanOrEqual(4.5);

    const go = bloque(globals, ".svp-pri .go");
    expect(
      contrasteRgb(hexARgb(tokenDe(go, "color", tokens)), hexARgb(fondo)),
    ).toBeGreaterThanOrEqual(4.5);
    const star = bloque(globals, ".svp-pri.star");
    expect(
      contrasteRgb(hexARgb(tokenDe(star, "border-color", tokens)), hexARgb(fondo)),
    ).toBeGreaterThanOrEqual(3);
  });

  it("la nota final del home a 0.74 alcanza AA sobre el extremo claro del degradado", () => {
    const regla = bloque(globals, ".home-surface .final-mark");
    const color = valor(regla, "color");
    expect(contrasteRgbaSobre(color, "#26406f")).toBeGreaterThanOrEqual(4.5);
  });

  it("el barrido final deja los textos secundarios de tarifas, academia, /entrar y /m/cn/login por encima de AA", () => {
    for (const selector of [".calc-opt-sig", ".calc-opt-desc", ".calc-opt-price .u"]) {
      expect(valor(bloque(recursos, selector), "color")).toBe("var(--color-grey-700)");
    }
    expect(academiaTsx).toContain('"border-status-success text-grey-700"');
    expect(academiaTsx).not.toContain("text-status-success");
    expect(academiaTsx).toMatch(/className="eyebrow"\s+style=\{\{\s*color:\s*"var\(--color-grey-100\)"\s*\}\}/);
    expect(entrarTsx).not.toMatch(/text-grey-500[^\n]*leading-\[1\.(45|5)\]/);
    expect(mCnLogin).toContain('color: active ? "var(--ink-side-strong)" : "var(--ink-side)"');
  });
});
