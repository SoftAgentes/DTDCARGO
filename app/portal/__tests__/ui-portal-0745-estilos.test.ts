/**
 * SDD-0745 · contrato determinista de estilos, tokens y accesibilidad del
 * Portal autenticado (D1, D5, D6, D7 y D10).
 *
 * Mide los tokens reales de `app/globals.css` y la paleta del comprobante
 * contra sus superficies; además fija las señales de markup/estado que no se
 * pueden observar con CSS en jsdom (inert, aria, wrap de chips, tokens de
 * texto de éxito). Las pruebas de comportamiento del cajón viven en
 * `app/portal/_components/PortalSidebar.drawer.test.tsx`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const leer = (...partes: string[]) => readFileSync(join(raiz, ...partes), "utf8");

const globals = leer("app/globals.css");
const sidebarTsx = leer("app/portal/_components/PortalSidebar.tsx");
const topbarTsx = leer("app/portal/_components/PortalTopbar.tsx");
const shellTsx = leer("app/portal/_components/PortalShell.tsx");
const convertedNoteTsx = leer("app/portal/_components/ConvertedNote.tsx");
const nextSailingTsx = leer("app/portal/(app)/_components/PortalNextSailingCard.tsx");
const referidosTsx = leer("app/portal/(app)/referidos/page.tsx");
const clubTsx = leer("app/portal/(app)/club/page.tsx");
const academiaTsx = leer("app/portal/(app)/academia/[courseId]/page.tsx");
const academiaIndexTsx = leer("app/portal/(app)/academia/page.tsx");
const comprobanteTsx = leer("app/portal/(app)/facturas/[code]/comprobante/page.tsx");

function bloqueQueContiene(css: string, selector: string, token: string): string {
  const re = new RegExp(`${selector}\\s*\\{`, "g");
  for (const m of css.matchAll(re)) {
    const inicio = m.index ?? 0;
    const fin = css.indexOf("}", inicio);
    const cuerpo = css.slice(inicio, fin);
    if (cuerpo.includes(token)) return cuerpo;
  }
  throw new Error(`no hay bloque ${selector} con ${token}`);
}

function valorToken(bloque: string, token: string): string {
  const m = bloque.match(new RegExp(`${token}\\s*:\\s*([^;]+);`));
  if (!m) throw new Error(`no hay ${token}`);
  return m[1].trim();
}

const claroPortal = bloqueQueContiene(globals, "\\.portal-sys", "--portal-nav-ink-soft");
const oscuroPortal = bloqueQueContiene(globals, '\\[data-portal-theme="dark"\\]', "--portal-success-ink");
const tema = bloqueQueContiene(globals, "@theme", "--color-status-success-on-dark");

function hexARgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`no es hex de 6: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luz(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const u = v / 255;
    return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: [number, number, number], b: [number, number, number]): number {
  const [l1, l2] = [luz(a), luz(b)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mezclar(fg: [number, number, number], bg: [number, number, number], alpha: number): [number, number, number] {
  return fg.map((v, i) => Math.round(v * alpha + bg[i] * (1 - alpha))) as [number, number, number];
}

function resolverHex(valor: string): string {
  const ref = valor.match(/^var\((--[\w-]+)\)$/);
  if (ref) return resolverHex(valorToken(tema, ref[1]));
  if (!/^#[0-9a-fA-F]{6}$/.test(valor)) throw new Error(`valor no resoluble: ${valor}`);
  return valor;
}

function rgbaBlanco(valor: string): number {
  const m = valor.match(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)\s*\)/);
  if (!m) throw new Error(`no es blanco con alfa: ${valor}`);
  return Number(m[1]);
}

const blanco = hexARgb("#ffffff");
const papel = hexARgb("#fbfaf7");
const gris100 = hexARgb("#f2f0ec");
const navy = hexARgb("#0f1e3d");
const cardOscura = hexARgb("#16264a");
const papelOscuro = hexARgb("#0b1428");
const gris100Oscuro = hexARgb("#1f3055");

describe("SDD-0745 · D6 verde de éxito con AA real en el Portal", () => {
  const exitoClaro = hexARgb(resolverHex(valorToken(claroPortal, "--portal-success-ink")));
  const exitoOscuro = hexARgb(resolverHex(valorToken(oscuroPortal, "--portal-success-ink")));

  it("el token claro pasa AA sobre blanco, papel, grey-100 y su propio tinte al 12 %", () => {
    for (const fondo of [blanco, papel, gris100]) {
      expect(contraste(exitoClaro, fondo)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(exitoClaro, mezclar(exitoClaro, fondo, 0.12))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el token oscuro pasa AA sobre las superficies oscuras y sus tintes al 12 %", () => {
    for (const fondo of [cardOscura, papelOscuro, gris100Oscuro]) {
      expect(contraste(exitoOscuro, fondo)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(exitoOscuro, mezclar(exitoOscuro, fondo, 0.12))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("los textos de éxito del Portal usan el token AA y no el verde base como color", () => {
    expect(convertedNoteTsx).toContain("var(--portal-success-ink)");
    expect(convertedNoteTsx).not.toContain('const success = "var(--color-status-success)"');
    expect(referidosTsx).toContain("var(--portal-success-ink)");
    expect(clubTsx).toContain("text-[color:var(--portal-success-ink)]");
    expect(clubTsx).not.toContain("text-status-success");
    expect(academiaTsx).toContain("text-[color:var(--portal-success-ink)]");
    expect(academiaTsx).not.toContain("text-status-success");
    // Chip «Completado» de Mis cursos (revisión independiente de #943): misma
    // garantía AA que «Preview» en el detalle del curso.
    expect(academiaIndexTsx).toContain("text-[color:var(--portal-success-ink)]");
    expect(academiaIndexTsx).not.toContain("text-status-success");
    // El chip de espacio usa el color en el punto; el texto va en tinta.
    expect(nextSailingTsx).toContain('alta: "var(--portal-success-ink)"');
    expect(nextSailingTsx).toContain('color: "var(--color-ink)"');
    expect(nextSailingTsx).not.toContain("color: spaceColor");
  });
});

describe("SDD-0745 · D7 contraste AA del comprobante imprimible", () => {
  const paleta = Object.fromEntries(
    [...comprobanteTsx.matchAll(/"(--doc-[\w-]+)":\s*"(#[0-9a-fA-F]{6})"/g)].map((m) => [m[1], m[2]]),
  ) as Record<string, string>;
  const doc = (nombre: string): [number, number, number] => {
    const hex = paleta[`--doc-${nombre}`];
    if (!hex) throw new Error(`falta --doc-${nombre}`);
    return hexARgb(hex);
  };

  it("la paleta declara los tokens nuevos", () => {
    expect(comprobanteTsx).toContain('"--doc-ink-mute": "#6B6B6B"');
    expect(comprobanteTsx).toContain('"--doc-wine-on-dark": "#D59FA7"');
    expect(comprobanteTsx).toContain('"--doc-warning": "#7A5A1F"');
    expect(comprobanteTsx).toContain('"--doc-success": "#156A44"');
    expect(comprobanteTsx).toContain('"--doc-danger": "#B02A34"');
    expect(comprobanteTsx).toContain('color: "var(--doc-wine-on-dark)"');
  });

  it("etiquetas y pie en blanco pasan AA", () => {
    expect(contraste(doc("ink-mute"), blanco)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(doc("ink-soft"), blanco)).toBeGreaterThanOrEqual(4.5);
  });

  it("los pills de estado pasan AA sobre su tinte al 14 %", () => {
    for (const tono of ["success", "warning", "danger"] as const) {
      const color = doc(tono);
      expect(contraste(color, blanco)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(color, mezclar(color, blanco, 0.14))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el slogan del pie navy pasa AA con wine-on-dark", () => {
    expect(contraste(doc("wine-on-dark"), navy)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("SDD-0745 · D10/Sidebar: tinta suave AA y layout sin solapamiento", () => {
  it("la tinta suave del sidebar pasa AA sobre el extremo claro del navy en ambos temas", () => {
    const alfaClaro = rgbaBlanco(valorToken(claroPortal, "--portal-nav-ink-soft"));
    const alfaOscuro = rgbaBlanco(valorToken(oscuroPortal, "--portal-nav-ink-soft"));
    expect(alfaClaro).toBeGreaterThanOrEqual(0.7);
    expect(alfaOscuro).toBeGreaterThanOrEqual(0.7);
    expect(contraste(mezclar(blanco, hexARgb("#243c6b"), alfaClaro), hexARgb("#243c6b"))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(mezclar(blanco, hexARgb("#26406f"), alfaOscuro), hexARgb("#26406f"))).toBeGreaterThanOrEqual(4.5);
  });

  it("el nav puede encogerse y hacer scroll sin empujar/solapar el pie; el cajón respeta el safe-area", () => {
    expect(sidebarTsx).toContain("flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain");
    expect(sidebarTsx).toContain('paddingBottom: "env(safe-area-inset-bottom, 0px)"');
    expect(sidebarTsx).toMatch(/className="[^"]*flex-shrink-0/);
  });
});

describe("SDD-0745 · D1 markup accesible del cajón móvil", () => {
  it("cerrado es inerte/oculto; abierto es diálogo modal; el menú lo controla y anuncia", () => {
    expect(sidebarTsx).toContain("id=\"portal-sidebar\"");
    expect(sidebarTsx).toContain("aria-hidden={drawerHidden ? true : undefined}");
    expect(sidebarTsx).toContain("inert={drawerHidden ? true : undefined}");
    expect(sidebarTsx).toContain('role={mobileDrawer ? "dialog" : undefined}');
    expect(sidebarTsx).toContain("aria-modal={mobileDrawer ? true : undefined}");
    expect(sidebarTsx).toContain("'a[aria-current=\"page\"]'");
    expect(sidebarTsx).toContain('document.getElementById("portal-menu-trigger")?.focus()');
    expect(sidebarTsx).toContain("e.key !== \"Tab\"");
    expect(topbarTsx).toContain('id="portal-menu-trigger"');
    expect(topbarTsx).toContain("aria-expanded={menuOpen}");
    expect(topbarTsx).toContain('aria-controls="portal-sidebar"');
    expect(shellTsx).toContain("menuOpen={mobileOpen}");
  });
});

describe("SDD-0745 · D5 chip Próximamente en /portal/referidos", () => {
  it("las cajas del hero se apilan en móvil, el chip envuelve y Tus créditos sube contraste", () => {
    expect(referidosTsx).toContain("mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3");
    expect(referidosTsx).toContain("flex min-w-0 flex-wrap items-center gap-2");
    expect(referidosTsx).toContain("max-w-full");
    expect(referidosTsx).toContain("whitespace-normal");
    expect(referidosTsx).toContain("text-grey-700 whitespace-normal");
    expect(referidosTsx).not.toContain("mt-5 grid grid-cols-2 gap-3");
  });
});
