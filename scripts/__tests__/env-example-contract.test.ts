// @vitest-environment node
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

/**
 * ⏱️ I/O-BOUND: este contrato RECORRE EL ÁRBOL DE ARCHIVOS del repo.
 *
 * Aislado corre en ~1 s. Pero la suite tiene NUEVE contratos que hacen lo mismo
 * y vitest los reparte en paralelo sobre 427 archivos de test: compitiendo por
 * el mismo disco, la lectura se va a 26-53 s y expira contra el `testTimeout`
 * global de 20 s. Falla un conjunto DISTINTO cada corrida — la firma de la
 * contención, no de una regresión (una regresión falla el mismo test las dos
 * veces, y con una aserción, no con un reloj).
 *
 * El timeout se sube ACÁ y no en `vitest.config.ts` a propósito: subirlo global
 * relajaría los otros ~4.960 tests, donde 20 s ya es señal de que algo va mal.
 */
vi.setConfig({ testTimeout: 120_000 });


/**
 * Contrato de `.env.example`.
 *
 * Toda variable de entorno que el código lee tiene que estar documentada acá, o
 * levantar el proyecto obliga a leer el código para descubrir qué falta. Al
 * auditar el 2026-08-02 había 18 variables de configuración sin documentar,
 * entre ellas MARCA_ACCESS_SECRET (que sin valor cae a un default de desarrollo)
 * y tres de SeaRates que protegen la cuota mensual del plan.
 *
 * NO entran las que inyecta la plataforma ni los interruptores del harness: no
 * son configuración del proyecto y listarlas sólo haría ruido. `SCHEMA_REBUILD_`
 * (SDD-0559) es uno de esos: apunta `check-schema-rebuild.mjs` a otra radiografía
 * para su control rojo y no se define en ningún entorno real. `CHATWOOT_POC_` (SDD-0586,
 * 10.5) es otro: las pone infra/chatwoot/pruebas/portal/prueba-portal-poc.sh para la PoC
 * contra un Chatwoot efímero en Actions, y ningún servidor las lee. `PATH` (SDD-0616) lo inyecta el
 * sistema; lo leen las pruebas que arman el entorno de un proceso hijo. Va anclado (`PATH$`) para no
 * ignorar también `PATH_ALGO` ni `PATHNAME`.
 */
const IGNORAR =
  /^(NODE_ENV|LOCALAPPDATA|VERCEL_(ENV|URL|GIT_.*|PROJECT_ID|TEAM_ID)|VERIFY_|E2E_|STUDIO_E2E_|SQL_TEST_PG_IMAGE|SCHEMA_REBUILD_|CHATWOOT_POC_|PLAYWRIGHT_BROWSERS_PATH|PATH$)/;

const RAICES = ["lib", "app", "scripts", "components"];

// Parámetros locales de fixtures: no son requisitos del despliegue.
// La excepción exige tanto la ruta como el nombre completo.
const PARAMETROS_FIXTURE: Record<string, readonly string[]> = {
  "scripts/check-calculadora-e2e-cifras.mjs": ["CALCULADORA_TEST_DEPS", "CALCULADORA_RECEIPT"],
  "scripts/check-correo-bd076.mjs": ["CORREO_TEST_DEPS", "CORREO_RECEIPT"],
  "scripts/migas-fixture.mjs": ["DTD_F16_DEPENDENCIES"],
  "scripts/copiar-codigo-fixture.mjs": ["DTD_F17_EVIDENCE"],
  "scripts/studio-errores-fixture.mjs": ["F15_PORT"],
  "scripts/tests/studio-errores-contract.node.mjs": ["F15_EVIDENCIA"],
  "scripts/qa/facturacion-paginacion-browser.mjs": ["F18_EVIDENCE"],
  "scripts/qa/ocho-enlaces-lint.mjs": ["DTD_ENLACES_EVIDENCE"],
  "scripts/f12-loading-contract.mjs": ["F12_NATIVE_RECEIPT"],
  "scripts/f12-loading-fixture.mjs": ["F12_DEPS_ROOT", "F12_FIXTURE_DIR"],
  "scripts/f12-loading-regression.mjs": ["F12_DEPS_ROOT", "F12_FIXTURE_DIR", "F12_PROBE"],
  "scripts/f12-next-fixture.mjs": ["F12_DEPS_ROOT", "F12_NEXT_DIR"],
  "scripts/f12-next-regression.mjs": ["F12_DEPS_ROOT", "F12_NATIVE_SCOPE", "F12_NEXT_DIR", "F12_PAINT_DELAYS"],
  "scripts/qa/calendario-radios-comparar.mjs": ["F9_NODE_MODULES"],
  "scripts/qa/calendario-radios-fixture.mjs": ["F9_NODE_MODULES"],
  "scripts/qa/calendario-radios-historico.mjs": ["F9_ESLINT_ROOT", "F9_ESM_RECEIPT", "F9_NODE_MODULES"],
  "lib/studio/__tests__/invoice-mail-render-ve.test.ts": ["INVOICE_MAIL_EVIDENCE_DIR"],
  "scripts/portal-calculadora-fixture.mjs": ["PORTAL_DEPS_ROOT", "PORTAL_FIXTURE_DIR", "NODE_PATH"],
  "scripts/portal-calculadora-regression.mjs": ["PORTAL_DEPS_ROOT", "PORTAL_FIXTURE_DIR"],
  "scripts/portal-foco-fixture.mjs": ["PORTAL_DEPS_ROOT", "PORTAL_FIXTURE_DIR", "NODE_PATH"],
  "scripts/portal-foco-regression.mjs": ["PORTAL_DEPS_ROOT", "PORTAL_FIXTURE_DIR"],
  "scripts/qa-noticias-articulo.mjs": ["QA_VERSION", "QA_COMPONENT", "QA_FIXTURES"],
};

function variablesSinDocumentar(ruta: string, src: string, ejemplo: string): string[] {
  return [...src.matchAll(/process\.env\.([A-Z][A-Z_0-9]+)/g)]
    .map((m) => m[1])
    .filter((v) => !IGNORAR.test(v) && !PARAMETROS_FIXTURE[ruta]?.includes(v)
      && !new RegExp(`\\b${v}\\b`).test(ejemplo));
}

function fuentes(dir: string, acc: string[] = []): string[] {
  let entradas;
  try {
    entradas = readdirSync(join(process.cwd(), dir), { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entradas) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) {
      if ([".next", "node_modules", ".git"].includes(e.name)) continue;
      fuentes(rel, acc);
    } else if (/\.(ts|tsx|mjs)$/.test(e.name)) {
      acc.push(rel);
    }
  }
  return acc;
}

/**
 * SDD-0486, seguimiento: lectura en paralelo con tope, como en
 * `invoice-read-boundary`. Acá no hay nada que parsear —sólo un regex— así que
 * el archivo es I/O puro y todo el ahorro viene del paralelismo: leer los ~1.600
 * módulos uno por uno sumaba la latencia de cada apertura, que en Windows
 * incluye el escaneo del antivirus.
 */
async function leerTodos(rutas: string[], tope = 32): Promise<string[]> {
  const textos = new Array<string>(rutas.length);
  let siguiente = 0;
  await Promise.all(
    Array.from({ length: tope }, async () => {
      while (siguiente < rutas.length) {
        const i = siguiente++;
        textos[i] = await readFile(rutas[i], "utf8");
      }
    }),
  );
  return textos;
}

describe(".env.example documenta lo que el código lee", () => {
  it("no hay variables de configuración sin documentar", async () => {
    const usadas = new Set<string>();
    const rutas = RAICES.flatMap((r) => fuentes(r));
    const ejemplo = await readFile(join(process.cwd(), ".env.example"), "utf8");
    const textos = await leerTodos(rutas);
    rutas.forEach((ruta, i) => variablesSinDocumentar(ruta, textos[i], ejemplo).forEach((v) => usadas.add(v)));
    const faltantes = [...usadas].sort();
    expect(faltantes).toEqual([]);
  });

  it.each(Object.entries(PARAMETROS_FIXTURE).flatMap(([ruta, nombres]) => nombres.map((nombre) => ({ ruta, nombre }))))(
    "$ruta: limita $nombre al fixture exacto y detecta mutantes", ({ ruta, nombre }) => {
      const consumo = `process.env.${nombre}`;
      expect(variablesSinDocumentar(ruta, consumo, "")).toEqual([]);
      expect(variablesSinDocumentar("app/api/control/route.ts", consumo, "")).toEqual([nombre]);
      expect(variablesSinDocumentar("scripts/operacion.mjs", consumo, "")).toEqual([nombre]);
      expect(variablesSinDocumentar(ruta, `${consumo}_OTRO`, "")).toEqual([`${nombre}_OTRO`]);
      expect(variablesSinDocumentar(ruta, `${consumo}_OTRO`, `${nombre}_OTRO_MAS`)).toEqual([`${nombre}_OTRO`]);
    },
  );
});
