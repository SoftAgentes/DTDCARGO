/**
 * SDD-0688 · esqueleto de carga, v2 · análisis estático del contrato.
 *
 * Un `loading.tsx` envuelve en `Suspense` la `page.tsx` de su segmento y todos
 * los segmentos de abajo (no el `layout.tsx` del mismo segmento). En Next 16 el
 * código HTTP de un `redirect()`/`notFound()` solo cambia si el error ocurre en
 * el armazón inicial, fuera de todo `Suspense`: dentro de uno sale 200 con la
 * redirección en el cliente. Este módulo busca, por texto, cualquier camino
 * por el que una página o segmento bajo un `loading.tsx` pueda llamar a esas
 * funciones, directamente, por un componente de `app/` que renderice o por un
 * helper de puerta conocido de `lib/`.
 *
 * Sin JSX ni sintaxis exclusiva de TypeScript que no se pueda borrar: se puede
 * ejecutar con `node` además de con Vitest.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

/** Funciones de `next/navigation` que fijan el código HTTP al lanzar. */
export const LLAMADAS_DE_NAVEGACION = ["redirect", "permanentRedirect", "notFound", "forbidden", "unauthorized"];

/**
 * Helpers de puerta de `lib/` que llaman a esas funciones. La prueba de
 * completitud del contrato exige que todo archivo de `lib/` que las llame esté
 * aquí, con los nombres que exporta y redirigen.
 */
export const HELPERS_DE_PUERTA: Record<string, string[] | undefined> = {
  "@/lib/studio/rbac-guard": ["requireModuleView"],
  "@/lib/studio/feature-flag-guard": ["requireFeatureEnabled"],
  "@/lib/back/auth": ["requireAnyBackRole", "requireBackRole"],
};

/** Archivos de ruta que se renderizan dentro del `Suspense` de un `loading.tsx`. */
const ARCHIVOS_DE_RUTA = /^(page|layout|default|template)\.(tsx|ts|jsx|js)$/;

const LLAMADA = new RegExp(`\\b(${LLAMADAS_DE_NAVEGACION.join("|")})\\s*\\(`);

export function sinComentarios(fuente: string): string {
  return fuente
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
}

/** Archivo de acciones de servidor: sus `redirect()` responden a la acción, no al render. */
export function esDeAccionesDeServidor(fuente: string): boolean {
  return /^\s*["']use server["']/.test(sinComentarios(fuente));
}

type Import = { especificador: string; clausula: string; soloTipos: boolean };

export function importsDe(fuente: string): Import[] {
  const limpia = sinComentarios(fuente);
  const out: Import[] = [];
  for (const m of limpia.matchAll(/(?:^|[;\n])\s*(import|export)\s+(type\s+)?([^;]*?)\s*from\s*["']([^"']+)["']/g)) {
    out.push({ especificador: m[4], clausula: m[3], soloTipos: Boolean(m[2]) });
  }
  for (const m of limpia.matchAll(/(?:^|[;\n])\s*import\s*["']([^"']+)["']/g)) {
    out.push({ especificador: m[1], clausula: "", soloTipos: false });
  }
  return out;
}

function resolverArchivo(raiz: string, desde: string, especificador: string): string | null {
  let base: string;
  if (especificador.startsWith("@/")) base = join(raiz, especificador.slice(2));
  else if (especificador.startsWith(".")) base = resolve(dirname(desde), especificador);
  else return null;
  for (const c of ["", ".tsx", ".ts", ".jsx", ".js", "/index.tsx", "/index.ts"]) {
    const p = base + c;
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

const comoAlias = (raiz: string, p: string) => "@/" + relative(raiz, p).split(sep).join("/").replace(/\.(tsx?|jsx?)$/, "");

/**
 * Motivo por el que `archivo` (o algo que renderiza) puede lanzar una de las
 * llamadas de navegación, o `null`. Recorre los imports que caen en `app/`;
 * los de `lib/` solo cuentan si traen un helper de `HELPERS_DE_PUERTA`.
 */
export function motivoDePuerta(
  raiz: string,
  archivo: string,
  fuente: string = readFileSync(archivo, "utf8"),
  vistos: Set<string> = new Set(),
): string | null {
  if (vistos.has(archivo)) return null;
  vistos.add(archivo);
  const rel = relative(raiz, archivo).split(sep).join("/");
  const limpia = sinComentarios(fuente);
  const llamada = limpia.match(LLAMADA);
  if (llamada) return `${rel} llama a ${llamada[1]}()`;
  for (const imp of importsDe(fuente)) {
    const destino = resolverArchivo(raiz, archivo, imp.especificador);
    const helpers = HELPERS_DE_PUERTA[imp.especificador] ?? (destino ? HELPERS_DE_PUERTA[comoAlias(raiz, destino)] : undefined);
    if (helpers) {
      const usado = imp.soloTipos ? undefined : helpers.find((h) => new RegExp(`\\b${h}\\b`).test(imp.clausula));
      if (usado) return `${rel} importa ${usado} de ${imp.especificador}`;
      continue;
    }
    if (imp.soloTipos || !destino) continue;
    const relDestino = relative(raiz, destino).split(sep).join("/");
    // Fuera de app/ solo cuentan los helpers de HELPERS_DE_PUERTA; que la
    // lista esté completa lo vigila el contrato con archivosDeLibConPuerta.
    if (!relDestino.startsWith("app/")) continue;
    const fuenteDestino = readFileSync(destino, "utf8");
    if (esDeAccionesDeServidor(fuenteDestino)) continue;
    const motivo = motivoDePuerta(raiz, destino, fuenteDestino, vistos);
    if (motivo) return `${rel} → ${motivo}`;
  }
  return null;
}

/** Todos los `loading.tsx` bajo `dir`, con ruta relativa a `dir`. */
export function loadingsBajo(dir: string): string[] {
  const out: string[] = [];
  const recorrer = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === "__tests__") continue;
        recorrer(join(d, e.name));
      } else if (e.name === "loading.tsx") {
        out.push(relative(dir, join(d, e.name)).split(sep).join("/"));
      }
    }
  };
  recorrer(dir);
  return out.sort();
}

/**
 * Archivos de ruta que quedan dentro del `Suspense` de un `loading.tsx`: los
 * `page`/`default`/`template` de su carpeta y todo archivo de ruta de las
 * subcarpetas (incluidas las dinámicas, los grupos y los slots paralelos). El
 * `layout` de la misma carpeta queda fuera: Next lo pinta por encima del límite.
 */
export function rutasBajoElLoading(loadingAbs: string): string[] {
  const carpeta = dirname(loadingAbs);
  const out: string[] = [];
  const recorrer = (d: string, raizDelSegmento: boolean) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === "__tests__" || e.name.startsWith("_")) continue;
        recorrer(p, false);
      } else if (ARCHIVOS_DE_RUTA.test(e.name)) {
        if (raizDelSegmento && e.name.startsWith("layout.")) continue;
        out.push(p);
      }
    }
  };
  recorrer(carpeta, true);
  return out.sort();
}

/**
 * Archivos de `lib/` que pueden lanzar una función de navegación al llamarlos:
 * la llaman importándola de `next/navigation`, o traen un helper de
 * `HELPERS_DE_PUERTA` (una puerta que envuelve a otra).
 */
export function archivosDeLibConPuerta(raiz: string): string[] {
  const out: string[] = [];
  const recorrer = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === "__tests__") continue;
        recorrer(p);
      } else if (/\.(tsx?|jsx?)$/.test(e.name) && !/\.test\./.test(e.name)) {
        const fuente = readFileSync(p, "utf8");
        const imports = importsDe(fuente);
        const desdeNext = imports.some(
          (i) => i.especificador === "next/navigation" && LLAMADAS_DE_NAVEGACION.some((n) => new RegExp(`\\b${n}\\b`).test(i.clausula)),
        );
        const usaHelper = imports.some((i) => {
          if (i.soloTipos) return false;
          const destino = resolverArchivo(raiz, p, i.especificador);
          const helpers = destino ? HELPERS_DE_PUERTA[comoAlias(raiz, destino)] : undefined;
          return Boolean(helpers?.some((h) => new RegExp(`\\b${h}\\b`).test(i.clausula)));
        });
        if ((desdeNext && LLAMADA.test(sinComentarios(fuente))) || usaHelper) out.push(comoAlias(raiz, p));
      }
    }
  };
  recorrer(join(raiz, "lib"));
  return out.sort();
}

/**
 * Etiquetas JSX abiertas alrededor de cada `{children}` del layout, de afuera
 * hacia adentro. Lector mínimo: salta llaves y cadenas dentro de la etiqueta.
 */
export function envoltoriosDeChildren(fuente: string): string[][] {
  const limpia = sinComentarios(fuente).replace(/\{\s*\}/g, "");
  const inicio = limpia.search(/\breturn\s*\(\s*</);
  if (inicio < 0) return [];
  const pila: string[] = [];
  const out: string[][] = [];
  let i = inicio;
  while (i < limpia.length) {
    if (limpia.startsWith("{children}", i)) {
      out.push([...pila]);
      i += "{children}".length;
      continue;
    }
    const tag = /^<(\/?)([A-Za-z][\w.]*)?/.exec(limpia.slice(i, i + 80));
    if (!tag || (tag[2] === undefined && tag[1] === "")) {
      i++;
      continue;
    }
    // Recorre hasta el `>` que cierra la etiqueta, fuera de llaves y cadenas.
    let j = i + tag[0].length;
    let llaves = 0;
    let comilla: string | null = null;
    for (; j < limpia.length; j++) {
      const c = limpia[j];
      if (comilla) {
        if (c === comilla) comilla = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") comilla = c;
      else if (c === "{") llaves++;
      else if (c === "}") llaves--;
      else if (c === ">" && llaves === 0) break;
    }
    const nombre = tag[2] ?? "";
    const autocierre = limpia[j - 1] === "/";
    if (tag[1] === "/") {
      const k = pila.lastIndexOf(nombre);
      if (k >= 0) pila.length = k;
    } else if (!autocierre) {
      pila.push(nombre);
    }
    i = j + 1;
  }
  return out;
}

/**
 * Motivo por el que el layout mete `children` en un `Suspense`, directo o por
 * un componente que lo renderiza, o `null`. `fuenteDe` devuelve el código del
 * componente importado con ese nombre (o `null` si no es de este repo).
 */
export function suspenseAlrededorDeChildren(
  layout: string,
  fuenteDe: (nombre: string) => string | null,
): string | null {
  const envoltorios = envoltoriosDeChildren(layout);
  if (envoltorios.length === 0) return "el layout no pinta {children}";
  for (const pila of envoltorios) {
    for (const nombre of pila) {
      if (/^(React\.)?Suspense$/.test(nombre)) return `{children} dentro de <${nombre}>`;
      if (!/^[A-Z]/.test(nombre)) continue;
      const fuente = fuenteDe(nombre);
      if (fuente && /\bSuspense\b/.test(sinComentarios(fuente))) return `{children} dentro de <${nombre}>, que usa Suspense`;
    }
  }
  return null;
}

/** Código del componente que `layout` importa con ese nombre, o `null` si no es de este repo. */
export function fuenteDelComponente(raiz: string, layoutAbs: string, layout: string, nombre: string): string | null {
  const base = nombre.split(".")[0];
  for (const imp of importsDe(layout)) {
    if (imp.soloTipos || !new RegExp(`\\b${base}\\b`).test(imp.clausula)) continue;
    const destino = resolverArchivo(raiz, layoutAbs, imp.especificador);
    return destino ? readFileSync(destino, "utf8") : null;
  }
  return null;
}
