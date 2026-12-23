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
});
