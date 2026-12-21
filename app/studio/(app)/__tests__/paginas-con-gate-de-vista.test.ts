// @vitest-environment node
/**
 * Contrato: defensa en profundidad del permiso de vista en el Studio.
 *
 * Cada página del Studio que lee con el cliente de servicio (`createAdminClient`,
 * directo o en un módulo de servidor que importa al renderizar) comprueba ella
 * misma la vista de su módulo con `await requireModuleView("<módulo>")`, además
 * del layout. El módulo esperado es el del layout más cercano que llama a
 * `requireModuleView`; si ningún layout lo hace, el de la ruta (`moduleIdForPath`).
 *
 * Complementa a `lib/studio/__tests__/page-gates-sensibles.test.ts` (SDD-0624),
 * que exige lo mismo a toda página de un módulo de dinero o solo-admin.
 *
 * Cómo se sigue la lectura: desde la `page.tsx` se recorren sus imports
 * estáticos (`@/…` y relativos). Los archivos con `"use client"` o
 * `"use server"` no se recorren: no leen al renderizar la página. Las
 * importaciones de solo tipos tampoco. Si en el recorrido aparece una llamada a
 * `createAdminClient(`, la página lee con el cliente de servicio.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { moduleIdForPath } from "@/lib/studio/rbac";

const REPO = process.cwd();
const RAIZ = join(REPO, "app", "studio", "(app)");
const DEFINICION_ADMIN = join(REPO, "lib", "db", "admin.ts");
const GUARDIA = join(REPO, "lib", "studio", "rbac-guard.ts");

/**
 * Páginas que leen con el cliente de servicio y NO llevan el gate propio, con
 * la razón verificada. Vacía a propósito: agregar una entrada exige motivo.
 */
const EXCEPCIONES: Record<string, string> = {};

/**
 * Páginas que leen con el cliente de sesión datos de clientes, facturación o
 * envíos y también llevan el gate propio. Se fijan aquí para que no lo pierdan.
 */
const SESION_CON_GATE: Record<string, string> = {
  "cola-qr/[id]/imprimir/page.tsx": "qrqueue",
  "cotizador/[code]/page.tsx": "quotes",
  "etiquetas/page.tsx": "labels",
  "ordenes-compra/page.tsx": "purchase-orders",
  "ordenes-venta/page.tsx": "sales-orders",
  "tracking/nuevo/page.tsx": "tracking",
  "ve/page.tsx": "ve",
};

function sinComentarios(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/** ¿El código llama, fuera de comentarios, `await requireModuleView("<modulo>")`? */
function llamaAlGate(src: string, modulo: string): boolean {
  return sinComentarios(src).includes(`await requireModuleView("${modulo}")`);
}

function paginas(dir: string): string[] {
  const out: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre === "__tests__" || nombre === "node_modules") continue;
      out.push(...paginas(ruta));
    } else if (nombre === "page.tsx") {
      out.push(ruta);
    }
  }
  return out;
}

function resolver(desde: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(REPO, spec.slice(2));
  else if (spec.startsWith(".")) base = join(dirname(desde), spec);
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

interface Fuente {
  directiva: boolean;
  imports: string[];
  admin: boolean;
}

const cache = new Map<string, Fuente>();

/** Lee un archivo y anota sus imports de valor y si llama al cliente de servicio. */
function analizar(src: string, archivo = ""): Fuente {
  const limpio = sinComentarios(src);
  const imports = [...limpio.matchAll(/(?:^|\n)\s*(import|export)\s+(type\s+)?[^"'`;]*?from\s*["']([^"']+)["']/g)]
    .filter((m) => !m[2])
    .map((m) => m[3]);
  return {
    directiva: /^\s*["']use (client|server)["']/.test(limpio),
    imports,
    admin: archivo !== DEFINICION_ADMIN && /\bcreateAdminClient\s*\(/.test(limpio),
  };
}

function fuente(archivo: string): Fuente {
  let f = cache.get(archivo);
  if (!f) {
    f = analizar(readFileSync(archivo, "utf8"), archivo);
    cache.set(archivo, f);
  }
  return f;
}

/** Archivos del recorrido de la página que llaman `createAdminClient(`. */
function lecturasConAdmin(pagina: string): string[] {
  const vistos = new Set<string>();
  const conAdmin: string[] = [];
  const pila = [pagina];
  while (pila.length) {
    const actual = pila.pop() as string;
    if (vistos.has(actual)) continue;
    vistos.add(actual);
    const f = fuente(actual);
    if (actual !== pagina && f.directiva) continue;
    if (f.admin) conAdmin.push(relative(REPO, actual).split(sep).join("/"));
    for (const spec of f.imports) {
      const r = resolver(actual, spec);
      if (r && r !== GUARDIA && !r.includes(`${sep}node_modules${sep}`)) pila.push(r);
    }
  }
  return conAdmin;
}

/** `clientes/[markbox]/page.tsx` → `/studio/clientes/[markbox]` (sin grupos). */
function slugDe(rel: string): string {
  const partes = rel.split("/").slice(0, -1).filter((p) => !/^\(.*\)$/.test(p) && !p.startsWith("@"));
  return "/studio" + (partes.length ? "/" + partes.join("/") : "");
}

/** Módulo del layout más cercano que llama `requireModuleView`; si no hay, el de la ruta. */
function moduloEsperado(abs: string, rel: string): string | null {
  let dir = dirname(abs);
  while (dir.startsWith(RAIZ)) {
    const layout = join(dir, "layout.tsx");
    if (existsSync(layout)) {
      const m = /await requireModuleView\("([^"]+)"\)/.exec(sinComentarios(readFileSync(layout, "utf8")));
      if (m) return m[1];
    }
    if (dir === RAIZ) break;
    dir = dirname(dir);
  }
  return moduleIdForPath(slugDe(rel));
}

const todas = paginas(RAIZ).map((abs) => {
  const rel = relative(RAIZ, abs).split(sep).join("/");
  return { abs, rel, modulo: moduloEsperado(abs, rel), admin: lecturasConAdmin(abs) };
});
const conAdmin = todas.filter((p) => p.admin.length > 0);

describe("páginas del Studio con gate de vista propio", () => {
  it("el recorrido encuentra páginas y páginas que leen con el cliente de servicio", () => {
    // Al 2026-11-30 hay 105 páginas y más de 20 con lectura de servicio.
    expect(todas.length).toBeGreaterThanOrEqual(80);
    expect(conAdmin.length).toBeGreaterThanOrEqual(10);
    // La ficha de cliente es la referencia: si deja de detectarse, el recorrido se rompió.
    expect(conAdmin.map((p) => p.rel)).toContain("clientes/[markbox]/page.tsx");
  });

  it("cada página que lee con el cliente de servicio llama al gate de su módulo", () => {
    const faltan = conAdmin
      .filter((p) => !(p.rel in EXCEPCIONES))
      .filter((p) => !p.modulo || !llamaAlGate(readFileSync(p.abs, "utf8"), p.modulo))
      .map((p) => `${p.rel} → requireModuleView("${p.modulo ?? "?"}") · lee en ${p.admin.join(", ")}`);
    expect(faltan).toEqual([]);
  });

  it("las páginas de sesión con datos de clientes, facturación o envíos conservan su gate", () => {
    const rels = new Map(todas.map((p) => [p.rel, p]));
    const faltan = Object.entries(SESION_CON_GATE)
      .filter(([rel, modulo]) => {
        const p = rels.get(rel);
        return !p || p.modulo !== modulo || !llamaAlGate(readFileSync(p.abs, "utf8"), modulo);
      })
      .map(([rel, modulo]) => `${rel} → requireModuleView("${modulo}")`);
    expect(faltan).toEqual([]);
  });

  it("las excepciones siguen existiendo y siguen leyendo con el cliente de servicio", () => {
    const admin = new Set(conAdmin.map((p) => p.rel));
    expect(Object.keys(EXCEPCIONES).filter((r) => !admin.has(r))).toEqual([]);
  });

  it("mutante: la ficha sin su gate, o con el gate comentado, no pasa", () => {
    const ficha = todas.find((p) => p.rel === "clientes/[markbox]/page.tsx");
    expect(ficha?.modulo).toBe("clients");
    if (!ficha) throw new Error("no se encontró la ficha de cliente");
    const src = readFileSync(ficha.abs, "utf8");
    expect(llamaAlGate(src, "clients")).toBe(true);

    const sinGate = src.replace('await requireModuleView("clients");', "");
    expect(sinGate).not.toBe(src);
    expect(llamaAlGate(sinGate, "clients")).toBe(false);

    const comentado = src.replace('await requireModuleView("clients");', '// await requireModuleView("clients");');
    expect(llamaAlGate(comentado, "clients")).toBe(false);

    // Otro módulo tampoco cuenta.
    expect(llamaAlGate(src.replace('"clients"', '"tracking"'), "clients")).toBe(false);
  });

  it("mutante: una página de ejemplo que lee con el cliente de servicio se detecta", () => {
    const ejemplo = [
      'import { createAdminClient } from "@/lib/db/admin";',
      "export default async function Pagina() {",
      '  const { data } = await createAdminClient().from("clients").select("id");',
      "  return data;",
      "}",
    ].join("\n");
    const f = analizar(ejemplo, join(RAIZ, "ejemplo", "page.tsx"));
    expect(f.admin).toBe(true);
    expect(f.imports).toContain("@/lib/db/admin");
    expect(llamaAlGate(ejemplo, "clients")).toBe(false);

    // Un import de solo tipos no se sigue.
    expect(analizar('import type { X } from "./tipos";\n').imports).toEqual([]);
  });
});
