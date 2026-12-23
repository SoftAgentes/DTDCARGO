/**
 * SDD-0746 · Contratos de estilos y contraste de `/m`.
 *
 * Cada caso fija un defecto de la auditoría SDD-0741: solape de cabecera en
 * Modos (D2), textos oscuros sobre navy (D3), estado y verde ilegibles (D4/D6),
 * pie limítrofe (D10) e íconos de texto no legibles (D8). Los contrastes se
 * recomputan con los hex vigentes de `app/studio/tokens.css`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAÍZ = process.cwd();
const leer = (rel: string) => readFileSync(join(RAÍZ, rel), "utf8");

const tokensCss = leer("app/studio/tokens.css");
const mCss = leer("app/m/m.css");
const modos = leer("app/m/ve/modos/_components/ModosClient.tsx");
const qrScanner = leer("app/m/_components/QrScanner.tsx");
const recibir = leer("app/m/cn/recibir/_components/RecibirClient.tsx");
const estiba = leer("app/m/cn/estibar/_components/EstibaClient.tsx");
const estibarPage = leer("app/m/cn/estibar/page.tsx");
const servicios = leer("app/m/cn/servicios/page.tsx");
const reception = leer("app/m/ve/bodeguero/recepcion/_components/ReceptionScanClient.tsx");
const tarea = leer("app/m/erp/bitacora/tarea/[id]/_components/TareaDetailClient.tsx");
const pushBanner = leer("app/m/erp/bitacora/_components/PushOptInBanner.tsx");

type Rgb = [number, number, number];
type Color = { rgb: Rgb; alpha: number };

function tokensCssBase(): Record<string, string> {
  const inicio = tokensCss.indexOf(":root {");
  const fin = tokensCss.indexOf("\n}", inicio);
  const bloque = tokensCss.slice(inicio, fin);
  const tokens: Record<string, string> = {};
  for (const m of bloque.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    if (!(m[1] in tokens)) tokens[m[1]] = m[2].trim();
  }
  return tokens;
}

const TOKENS = tokensCssBase();

function tokenHex(nombre: string): string {
  const v = TOKENS[nombre];
  if (!v || !/^#[0-9a-fA-F]{6}$/.test(v)) {
    throw new Error(`Token sin hex en :root: ${nombre} => ${v}`);
  }
  return v.toLowerCase();
}

function tokenRgba(nombre: string): Color {
  const v = TOKENS[nombre];
  if (!v) throw new Error(`Token sin valor: ${nombre}`);
  return parseColor(v);
}

function parseColor(valor: string): Color {
  const hex = valor.match(/^#([0-9a-fA-F]{6})$/);
  if (hex) {
    const h = hex[1];
    return {
      rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb,
      alpha: 1,
    };
  }
  const rgba = valor.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i,
  );
  if (!rgba) throw new Error(`Color inválido: ${valor}`);
  return {
    rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])] as Rgb,
    alpha: rgba[4] === undefined ? 1 : Number(rgba[4]),
  };
}

function componer(frente: Color, fondoHex: string): Rgb {
  const fondo = parseColor(fondoHex).rgb;
  return frente.rgb.map((c, i) =>
    Math.round(c * frente.alpha + fondo[i] * (1 - frente.alpha)),
  ) as Rgb;
}

function channel(c: number): number {
  const u = c / 255;
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
}

function luminancia(rgb: Rgb): number {
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contraste(a: Rgb | string, b: Rgb | string): number {
  const ca = typeof a === "string" ? parseColor(a).rgb : a;
  const cb = typeof b === "string" ? parseColor(b).rgb : b;
  const [l1, l2] = [luminancia(ca), luminancia(cb)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

function contrasteTokenSobreFondo(token: string, fondoHex: string): number {
  const raw = token in TOKENS ? TOKENS[token] : token;
  const c = parseColor(raw);
  return contraste(componer(c, fondoHex), fondoHex);
}

function contrasteSobreCompuesto(tokenFg: string, compuesto: Color, fondoHex: string): number {
  const fg = parseColor(tokenFg.startsWith("#") ? tokenFg : tokenHex(tokenFg));
  const bg = componer(compuesto, fondoHex);
  return contraste(fg.rgb, bg);
}

describe("SDD-0746 · D2 /m/ve/modos sin solape de cabecera", () => {
  it("oculta el wordmark bajo 600px y conserva el saludo en su columna", () => {
    expect(mCss).toMatch(/@media\s*\(max-width:\s*600px\)\s*\{/);
    expect(mCss).toMatch(
      /\.m-modos-header\s+\.brandmark-wordmark\s*\{[^}]*display:\s*none;/s,
    );
    expect(modos).toContain('className="m-modos-header"');
    expect(modos).toContain('<BrandMark className="m-modos-brand"');
    expect(modos).toMatch(/<div style=\{\{ minWidth: 0, flex: 1 \}\}>/);
  });

  it("el pie de Modos supera AA sobre el extremo claro del degradado (D10)", () => {
    const footer = modos.slice(modos.indexOf("m-modos-footer"));
    expect(footer).toContain("var(--ink-inv-soft)");
    expect(footer).not.toContain("var(--ink-inv-mute)");
    // 75% blanco sobre #1F3055 (extremo claro del degradado de Modos).
    expect(contrasteTokenSobreFondo("--ink-inv-soft", "#1F3055")).toBeGreaterThanOrEqual(4.5);
    expect(contrasteTokenSobreFondo("--ink-inv-soft", tokenHex("--bg-sidebar"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("SDD-0746 · D3 QrScanner legible en piel oscura y clara", () => {
  it("Recibir y Estibar declaran surface=dark; el componente usa tinta clara sobre navy", () => {
    expect(recibir).toContain('surface="dark"');
    expect(estiba).toContain('surface="dark"');
    expect(qrScanner).toContain('surface?: "light" | "dark"');
    expect(qrScanner).toContain('const fallbackColor = onDark ? "var(--ink-side-strong)" : "var(--ink)"');
    expect(qrScanner).toContain('const hintColor = onDark ? "var(--ink-side)" : "var(--ink-soft)"');
  });

  it("los pares de texto/fallback cumplen AA sobre navy y sobre blanco", () => {
    const navy = tokenHex("--bg-sidebar");
    expect(contrasteTokenSobreFondo("--ink-side-strong", navy)).toBeGreaterThanOrEqual(4.5);
    expect(contrasteTokenSobreFondo("--ink-side", navy)).toBeGreaterThanOrEqual(4.5);
    // Fallback de cámara: blanco sobre warning-bg compuesto sobre navy.
    expect(
      contrasteSobreCompuesto("--ink-side-strong", tokenRgba("--warning-bg"), navy),
    ).toBeGreaterThanOrEqual(4.5);
    // Modo claro: --ink-soft sobre blanco sigue siendo AA.
    expect(contrasteTokenSobreFondo("--ink-soft", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("SDD-0746 · D4 estado «Recibiendo» visible en recepción VE", () => {
  it("la tarjeta navy usa una pastilla con tinta clara y estado accesible", () => {
    expect(reception).toContain('role="status"');
    expect(reception).toContain('data-testid="receipt-status"');
    expect(reception).toContain('color: "var(--ink-side-strong)"');
    expect(reception).toContain("<ReceiptStatusPill status={receipt.status} />");
    expect(reception).not.toContain("import { Badge }");
  });

  it("blanco sobre la superficie translúcida del hero cumple AA", () => {
    const navy = tokenHex("--bg-sidebar");
    expect(
      contrasteSobreCompuesto("--ink-side-strong", tokenRgba("--surface-inv"), navy),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("SDD-0746 · D6 verde de éxito legible en recepción VE", () => {
  it("los códigos y conteos escaneados usan tinta y no --success como texto", () => {
    expect(reception).not.toMatch(/color:\s*b\.scanned_at\s*\?\s*"var\(--success\)"/);
    expect(reception).not.toMatch(/color:\s*fullyDone\s*\?\s*"var\(--success\)"/);
    expect(reception).toContain('b.scanned_at ? "var(--ink)" : "var(--ink-soft)"');
    expect(reception).toContain('fullyDone ? "var(--ink)" : "var(--ink-soft)"');
  });

  it("tinta sobre --success-bg compuesto cumple AA; el verde crudo no", () => {
    const compuesto = tokenRgba("--success-bg");
    expect(contrasteSobreCompuesto("--ink", compuesto, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrasteSobreCompuesto("--ink", compuesto, tokenHex("--bg-base"))).toBeGreaterThanOrEqual(4.5);
    expect(contrasteSobreCompuesto("--success", compuesto, "#FFFFFF")).toBeLessThan(4.5);
  });
});

describe("SDD-0746 · D8 tarea completada legible y D9 controles de 44px", () => {
  it("el checklist completado abandona --ink-mute y usa --ink-soft", () => {
    expect(tarea).toContain('color: it.done ? "var(--ink-soft)" : "var(--ink)"');
    expect(tarea).not.toContain('color: it.done ? "var(--ink-mute)" : "var(--ink)"');
    expect(contrasteTokenSobreFondo("--ink-soft", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrasteTokenSobreFondo("--ink-mute", "#FFFFFF")).toBeLessThan(4.5);
  });

  it("los enlaces y páginas de /m con objetivo <24px suben a 44px", () => {
    for (const [nombre, fuente] of [
      ["estibar/page", estibarPage],
      ["cn/servicios", servicios],
      ["PushOptInBanner", pushBanner],
    ] as const) {
      expect(fuente, nombre).toMatch(/minHeight:\s*44/);
    }
    expect(pushBanner).toMatch(/minWidth:\s*44/);
  });
});
