// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { decidirVia } from "../ci-via-rapida.mjs";
import { evaluarNeeds } from "../verificar-needs.mjs";

const workflow = readFileSync(resolve(".github/workflows/quality.yml"), "utf8");
const parsedWorkflow = () => loadYaml(workflow);

// Parsear YAML distingue un paso ejecutable de texto que solo menciona el comando.
// ESLint ya declara js-yaml: resolver desde él evita añadir un manifest/lockfile.
const fromEslint = createRequire(createRequire(import.meta.url).resolve("eslint/package.json"));
const { load: loadYaml } = fromEslint("js-yaml");

const stepsDe = (job) => job?.steps ?? [];
const runsDe = (job) => stepsDe(job).map((step) => step.run?.trim()).filter(Boolean);
const pasosConRun = (job, comando) => stepsDe(job).filter((step) => step.run?.trim() === comando);
const pasosVitestRelacionadas = (job) =>
  stepsDe(job).filter((step) => /^pnpm exec vitest run\b/m.test(step.run ?? ""));

/**
 * SDD-0621: la única condición que puede llevar un job de PR es la que lo salta en borrador. Cualquier otra
 * (`false`, solo en push, invertida) apaga el portón; por eso se compara el texto exacto y no «tiene un if».
 */
const SOLO_FUERA_DE_BORRADOR = "github.event_name != 'pull_request' || !github.event.pull_request.draft";
const AGREGADOR_SIEMPRE_FUERA_DE_BORRADOR =
  "always() && (github.event_name != 'pull_request' || !github.event.pull_request.draft)";
const MODO_COMPLETO = "needs.clasificar.outputs.modo == 'completo' && (github.event_name != 'pull_request' || !github.event.pull_request.draft)";
const MODO_RAPIDO = "needs.clasificar.outputs.modo == 'rapido' && (github.event_name != 'pull_request' || !github.event.pull_request.draft)";
const BUILD_APLICA = "needs.clasificar.outputs.construir == 'true'";

function sinToleranciaNiCondicion(step) {
  return !Object.hasOwn(step, "if") && !Object.hasOwn(step, "continue-on-error");
}

function assertSinContinueOnError(parsed) {
  for (const [id, job] of Object.entries(parsed.jobs ?? {})) {
    if (Object.hasOwn(job, "continue-on-error")) throw new Error(`el job ${id} no puede tolerar errores`);
    for (const step of stepsDe(job)) {
      if (Object.hasOwn(step, "continue-on-error")) throw new Error(`el paso ${step.name ?? step.uses} de ${id} no puede tolerar errores`);
    }
  }
}

describe("SDD-0349 · CI de calidad sin secretos", () => {
  it("se ejecuta en main y manualmente sin eventos privilegiados", () => {
    expect(workflow).toMatch(/^on:\s*$/m);
    expect(workflow).toMatch(/^  pull_request:\s*$/m);
    expect(workflow).toMatch(/^  push:\s*$/m);
    expect(workflow).toMatch(/^  workflow_dispatch:\s*$/m);
    expect(workflow.match(/^\s*-\s*main\s*$/gm)).toHaveLength(2);
    expect(workflow).not.toContain("pull_request_target");
    expect(workflow).not.toContain("workflow_run");
  });

  it("opera con permisos minimos y checkout sin credenciales persistentes", () => {
    expect(workflow).toMatch(/^permissions:\s*\n  contents: read\s*$/m);
    expect(workflow).not.toMatch(/:\s*write\s*$/m);
    expect(workflow).not.toMatch(/\bsecrets\./);
    const parsed = parsedWorkflow();
    for (const [id, job] of Object.entries(parsed.jobs)) {
      for (const step of stepsDe(job)) {
        if (typeof step.uses === "string" && step.uses.startsWith("actions/checkout@")) {
          if (step.with?.["persist-credentials"] !== false) throw new Error(`${id}: checkout con credenciales persistentes`);
        }
      }
    }
    expect(workflow).toMatch(/^\s+persist-credentials: false\s*$/m);
    expect(() => assertSinContinueOnError(parsed)).not.toThrow();
  });

  it("fija las acciones por SHA y el runtime soportado por el repo", () => {
    const permitidas = {
      "actions/checkout": ["3d3c42e5aac5ba805825da76410c181273ba90b1", "v7.0.1"],
      "pnpm/setup": ["703c52620218391530e48b9e8870d5c0082e1b9b", "v2.1.0"],
      "denoland/setup-deno": ["22d081ff2d3a40755e97629de92e3bcbfa7cf2ed", "v2.0.5"],
    };
    const usesLines = [...workflow.matchAll(/^\s+uses:\s+([^\s#]+)\s+#\s+(\S+)\s*$/gm)];
    expect(usesLines.length).toBeGreaterThanOrEqual(3);
    for (const [, ref, tag] of usesLines) {
      const [action, sha] = ref.split("@");
      const esperado = permitidas[action];
      expect(esperado, `acción no permitida: ${action}`).toBeDefined();
      expect(sha).toBe(esperado[0]);
      expect(tag).toBe(esperado[1]);
    }
    expect(new Set(usesLines.map(([, ref]) => ref.split("@")[0]))).toEqual(new Set(Object.keys(permitidas)));
    expect(workflow).not.toMatch(/uses:\s+[^\s#]+(?![^\n]*#)/);
    expect(workflow.match(/^\s+version: 11\.28\.12\s*$/gm)).toHaveLength(4);
    expect(workflow.match(/^\s+runtime: node@24\.24\.0\s*$/gm)).toHaveLength(4);
    expect(workflow.match(/^\s+deno-version: v2\.x\s*$/gm)).toHaveLength(1);
  });

  it("deja fuera E2E y los gates que requieren Docker o estado alojado", () => {
    expect(workflow).not.toMatch(/run-sql-tests|check-schema-rebuild|test:e2e/i);
    expect(workflow).not.toMatch(/migrations-applied|supabase|vercel|deploy/i);
    expect(workflow).toMatch(/^\s+runs-on: ubuntu-24\.04\s*$/m);
    expect(workflow).toMatch(/^\s+timeout-minutes: 60\s*$/m);
    expect(workflow).toMatch(/^\s+cancel-in-progress: true\s*$/m);
  });

  it("fija heap explicito por paso (TypeScript 6144, build 6144) sin omitir sus fallos", () => {
    const steps = workflow.split(/^      - name: /m).slice(1);
    const configured = steps.filter((step) => /NODE_OPTIONS:/.test(step));

    expect(workflow.split(/^    steps:/m)[0]).not.toContain("NODE_OPTIONS");
    expect(configured.map((step) => step.split(/\r?\n/)[0])).toEqual([
      "TypeScript",
      "Build de produccion sin secretos",
    ]);
    const heapEsperado = {
      TypeScript: "6144",
      "Build de produccion sin secretos": "6144",
    };
    for (const step of configured) {
      const nombre = step.split(/\r?\n/)[0];
      expect(step).toMatch(
        new RegExp(
          `^        env:\\r?\\n          NODE_OPTIONS: "--max-old-space-size=${heapEsperado[nombre]}"\\s*$`,
          "m",
        ),
      );
    }
    // El build de Next nunca puede tener menos heap que el typecheck aislado
    // (Item 98: ambos en 6144 MiB tras el OOM de 4096 MiB en «Running TypeScript»).
    expect(Number(heapEsperado["Build de produccion sin secretos"])).toBeGreaterThanOrEqual(
      Number(heapEsperado.TypeScript),
    );
    expect(workflow).not.toMatch(/continue-on-error|ignoreBuildErrors/);
  });
});

/**
 * Los scripts de apoyo de la vía rápida se extraen de la BASE (HEAD^1) a un
 * directorio temporal y se ejecutan desde ahí: una PR no puede falsear su
 * veredicto editándolos. Solo si la base todavía no los tiene (la PR que los
 * introduce) se usa la copia de la PR como bootstrap, igual que carril.yml.
 */
function assertScriptDeLaBase(job, nombre) {
  const pasos = stepsDe(job).filter((step) => (step.run ?? "").includes(`HEAD^1:scripts/${nombre}`));
  if (pasos.length !== 1) throw new Error(`Falta un único paso que extraiga scripts/${nombre} de la base (HEAD^1)`);
  const paso = pasos[0];
  if (paso.shell !== "bash" || !sinToleranciaNiCondicion(paso)) {
    throw new Error(`La extracción de scripts/${nombre} debe ser bash y obligatoria`);
  }
  const run = paso.run ?? "";
  if (!run.includes(`git cat-file -e HEAD^1:scripts/${nombre}`)) {
    throw new Error(`No se comprueba si la base tiene scripts/${nombre}`);
  }
  if (!run.includes(`git show HEAD^1:scripts/${nombre} > "$dir/${nombre}"`)) {
    throw new Error(`No se extrae scripts/${nombre} de HEAD^1`);
  }
  if (!run.includes(`cp scripts/${nombre} "$dir/${nombre}"`)) {
    throw new Error(`Falta el bootstrap para la PR que introduce scripts/${nombre}`);
  }
  for (const step of stepsDe(job)) {
    if (step === paso) continue;
    const re = new RegExp(`node\\s+["']?scripts/${nombre.replace(/\./g, "\\.")}`);
    if (re.test(step.run ?? "")) throw new Error(`scripts/${nombre} se ejecuta desde la PR en vez de la base`);
  }
}

function assertClasificador(job) {
  if (!job || job.if !== SOLO_FUERA_DE_BORRADOR || Object.hasOwn(job, "continue-on-error")) {
    throw new Error("El job clasificar debe ser obligatorio en PR no borrador y propagar fallos");
  }
  if (job.outputs?.modo !== "${{ steps.decidir.outputs.modo }}" || job.outputs?.construir !== "${{ steps.decidir.outputs.construir }}") {
    throw new Error("clasificar debe exponer modo y construir desde el paso decidir");
  }
  const checkout = stepsDe(job).find((step) => typeof step.uses === "string" && step.uses.startsWith("actions/checkout@"));
  if (checkout?.with?.["fetch-depth"] !== 2) throw new Error("clasificar necesita fetch-depth: 2 para HEAD^1");
  assertScriptDeLaBase(job, "ci-via-rapida.mjs");
  const decidir = stepsDe(job).find((step) => step.id === "decidir");
  if (!decidir || decidir.shell !== "bash" || Object.hasOwn(decidir, "if") || Object.hasOwn(decidir, "continue-on-error")) {
    throw new Error("Falta el paso decidir obligatorio en bash");
  }
  const run = decidir.run ?? "";
  // El clasificador que decide es el de la BASE: una PR no puede rebajar su propia vía.
  if (!run.includes("git cat-file -e HEAD^1:scripts/carril.mjs")) throw new Error("No se verifica el carril.mjs de la base");
  if (!run.includes('git show HEAD^1:scripts/carril.mjs > "$dir/carril.mjs"')) throw new Error("No se usa el carril.mjs de la base");
  if (!run.includes("git diff --no-renames HEAD^1 HEAD")) throw new Error("No se toma el diff completo de la PR");
  if (!run.includes('node "$dir/carril.mjs" --json --diff --base HEAD^1 --head HEAD')) throw new Error("No se ejecuta el clasificador de la base sobre el diff verificado");
  if (!run.includes('node "$dir/ci-via-rapida.mjs" --codigo "$codigo" --json "$dir/carril.json" --github-output "$GITHUB_OUTPUT"')) {
    throw new Error("No se pasa el código de salida y el JSON al decisor fail-closed extraído de la base");
  }
  if (!run.includes("codigo=2") || !run.includes('fuera de pull_request')) throw new Error("El valor por defecto debe ser fail-closed (completo)");
  if (run.includes("|| true")) throw new Error("No se puede ocultar un fallo del clasificador con || true");
  return run;
}

describe("Vía rápida del CI · clasificación fail-closed con el clasificador de la base", () => {
  const parsed = parsedWorkflow();

  it("el job clasificar usa HEAD^1, diff verificado y el decisor fail-closed", () => {
    expect(() => assertClasificador(parsed.jobs.clasificar)).not.toThrow();
  });

  it("el decisor solo permite vía rápida con las reglas seguras y cae a completo ante ambigüedad", () => {
    const base = {
      version: 3,
      carril: "rapido",
      motivo: "ok",
      total: 1,
      contenido: true,
      causantes: [],
      archivos: [{ ruta: "docs/a.md", carril: "rapido", regla: "documentos", motivo: "documento" }],
      origen: "diff",
      head: "b".repeat(40),
      base: "a".repeat(40),
    };
    expect(decidirVia(0, JSON.stringify(base))).toMatchObject({ modo: "rapido", construir: false });
    expect(decidirVia(1, JSON.stringify(base))).toMatchObject({ modo: "completo", construir: true });
    expect(decidirVia(0, "{}")).toMatchObject({ modo: "completo", construir: true });
    expect(decidirVia(0, JSON.stringify({ ...base, origen: "args" }))).toMatchObject({ modo: "completo", construir: true });
    expect(decidirVia(0, JSON.stringify({ ...base, archivos: [{ ruta: "lib/x.ts", carril: "rapido", regla: "desconocida" }] }))).toMatchObject({
      modo: "completo",
      construir: true,
    });
    expect(
      decidirVia(0, JSON.stringify({
        ...base,
        archivos: [{ ruta: "app/globals.css", carril: "rapido", regla: "estilos", motivo: "estilos" }],
      })),
    ).toMatchObject({ modo: "rapido", construir: true });
  });

  it.each([
    ["sin fetch-depth 2", (p) => { p.jobs.clasificar.steps[0].with["fetch-depth"] = 1; }],
    ["usando el carril de la PR", (p) => {
      const decidir = p.jobs.clasificar.steps.find((s) => s.id === "decidir");
      decidir.run = decidir.run.replace('git show HEAD^1:scripts/carril.mjs > "$dir/carril.mjs"', "cp scripts/carril.mjs \"$dir/carril.mjs\"");
    }],
    ["decisor ejecutado desde la PR", (p) => {
      const decidir = p.jobs.clasificar.steps.find((s) => s.id === "decidir");
      decidir.run = decidir.run.replace('node "$dir/ci-via-rapida.mjs"', "node scripts/ci-via-rapida.mjs");
    }],
    ["decisor sin extracción de la base", (p) => {
      p.jobs.clasificar.steps = p.jobs.clasificar.steps.filter((s) => !(s.run ?? "").includes("HEAD^1:scripts/ci-via-rapida.mjs"));
    }],
    ["decisor sin bootstrap", (p) => {
      const extraer = p.jobs.clasificar.steps.find((s) => (s.run ?? "").includes("HEAD^1:scripts/ci-via-rapida.mjs"));
      extraer.run = extraer.run.replace('cp scripts/ci-via-rapida.mjs "$dir/ci-via-rapida.mjs"', "");
    }],
    ["sin default fail-closed", (p) => {
      const decidir = p.jobs.clasificar.steps.find((s) => s.id === "decidir");
      decidir.run = decidir.run.replace("codigo=2", "codigo=0");
    }],
    ["clasificador condicionado", (p) => { p.jobs.clasificar.steps.find((s) => s.id === "decidir").if = "github.event_name == 'push'"; }],
    ["error ignorado", (p) => { p.jobs.clasificar.steps.find((s) => s.id === "decidir")["continue-on-error"] = true; }],
    ["outputs quitados", (p) => { p.jobs.clasificar.outputs = {}; }],
    ["job desactivado", (p) => { p.jobs.clasificar.if = false; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia);
    expect(() => assertClasificador(copia.jobs.clasificar)).toThrow();
  });
});

const COMMON_COMMANDS = [
  "pnpm install --frozen-lockfile",
  "pnpm lint",
  "node scripts/check-rsc-boundary.mjs",
  "pnpm typecheck",
  "pnpm edge:check",
  "pnpm docs:check",
  "pnpm sdd:check",
  "node scripts/check-pending-migration-symbols.mjs",
  "node scripts/check-feature-constants.mjs",
  "pnpm components:check",
  "pnpm governance:check",
  "node scripts/check-build.mjs",
  "git diff --exit-code",
];

function assertCalidadBase(job) {
  if (!job || job.if !== SOLO_FUERA_DE_BORRADOR || job.needs !== "clasificar" || job["runs-on"] !== "ubuntu-24.04") {
    throw new Error("calidad_base debe correr en PR no borrador, depender de clasificar y usar ubuntu-24.04");
  }
  if (Object.hasOwn(job, "continue-on-error")) throw new Error("calidad_base no puede tolerar errores");
  const comandos = runsDe(job);
  for (const comando of COMMON_COMMANDS) {
    const pasos = pasosConRun(job, comando);
    if (pasos.length !== 1) throw new Error(`Falta un único paso ejecutable para «${comando}»`);
    if (comando === "node scripts/check-build.mjs") {
      if (pasos[0].if !== BUILD_APLICA) throw new Error("El build debe condicionarse a construir == 'true'");
    } else if (!sinToleranciaNiCondicion(pasos[0])) {
      throw new Error(`El paso «${comando}» no puede tener condición ni tolerancia de errores`);
    }
  }
  // No se colaron comandos inesperados.
  const esperados = new Set([...COMMON_COMMANDS, "pnpm exec playwright install --with-deps chromium"]);
  for (const comando of comandos) if (!esperados.has(comando)) throw new Error(`Comando inesperado en calidad_base: ${comando}`);
  if (comandos.filter((c) => c === "node scripts/check-build.mjs").length !== 1) throw new Error("Falta el build");
  if (comandos.filter((c) => c === "git diff --exit-code").length !== 1) throw new Error("Falta confirmar árbol reproducible");
}

describe("CI · gates comunes conservan controles y el build solo aplica cuando corresponde", () => {
  const qualityBase = parsedWorkflow().jobs.calidad_base;

  it("corre lint, RSC, tipos, Edge Functions, docs/SDD/gobernanza y build condicional", () => {
    expect(() => assertCalidadBase(qualityBase)).not.toThrow();
  });

  it.each([
    ["lint eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== "pnpm lint"); }],
    ["typecheck eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== "pnpm typecheck"); }],
    ["docs eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== "pnpm docs:check"); }],
    ["gobernanza eliminada", (j) => { j.steps = j.steps.filter((s) => s.run !== "pnpm governance:check"); }],
    ["lint condicionado", (j) => { pasosConRun(j, "pnpm lint")[0].if = "github.event_name == 'push'"; }],
    ["lint con fallo oculto", (j) => { pasosConRun(j, "pnpm lint")[0].run += " || true"; }],
    ["lint con error ignorado", (j) => { pasosConRun(j, "pnpm lint")[0]["continue-on-error"] = true; }],
    ["build sin condición", (j) => { delete pasosConRun(j, "node scripts/check-build.mjs")[0].if; }],
    ["build siempre saltado", (j) => { pasosConRun(j, "node scripts/check-build.mjs")[0].if = false; }],
    ["build eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== "node scripts/check-build.mjs"); }],
    ["árbol reproducible eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== "git diff --exit-code"); }],
    ["job condicionado a solo push", (j) => { j.if = "github.event_name == 'push'"; }],
    ["error del job ignorado", (j) => { j["continue-on-error"] = true; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia.jobs.calidad_base);
    expect(() => assertCalidadBase(copia.jobs.calidad_base)).toThrow();
  });
});

const SHARD_COUNT = 3;
const UNITARIOS = "pnpm test --maxWorkers=100% --shard=${{ matrix.shard }}/3";

/**
 * Paralelizar acelera; no puede recortar. Cada shard corre la suite entera
 * partida por Vitest con un worker por vCPU, todos los shards están en la
 * matriz y el job solo aplica a modo completo.
 */
function assertFullUnitShards(job) {
  if (!job || job.if !== MODO_COMPLETO || Object.hasOwn(job, "continue-on-error")) {
    throw new Error("El job de unitarios debe correr solo en modo completo y propagar fallos");
  }
  if (job.needs !== "clasificar") throw new Error("unitarios debe depender de clasificar");
  if (job.strategy?.["fail-fast"] !== false) throw new Error("Los shards no deben cortarse entre sí (fail-fast: false)");
  const shards = job.strategy?.matrix?.shard;
  if (!Array.isArray(shards) || shards.length !== SHARD_COUNT) throw new Error(`La matriz debe tener ${SHARD_COUNT} shards`);
  const ordenados = [...shards].map(Number).sort((a, b) => a - b);
  if (JSON.stringify(ordenados) !== JSON.stringify(Array.from({ length: SHARD_COUNT }, (_, i) => i + 1))) {
    throw new Error("Los shards deben ser 1..N sin repetidos");
  }
  const pasos = pasosConRun(job, UNITARIOS);
  if (pasos.length !== 1) throw new Error(`Falta un único paso ejecutable ${UNITARIOS}`);
  const step = pasos[0];
  if (!sinToleranciaNiCondicion(step)) throw new Error("Los unitarios deben correr sin condición ni tolerancia de errores");
  if (/VITEST_/.test(JSON.stringify([job.env ?? {}, step.env ?? {}]))) {
    throw new Error("El CI no puede reconfigurar Vitest por variables de entorno");
  }
  const runs = runsDe(job);
  if (runs.filter((r) => /^pnpm test\b/.test(r)).length !== 1) throw new Error("No puede haber otro paso de unitarios");
  if (!runs.includes("pnpm exec playwright install --with-deps chromium")) throw new Error("Falta Chromium para la suite completa");
}

describe("CI · los unitarios completos corren en 3 shards paralelos sin recortes", () => {
  const unitarios = parsedWorkflow().jobs.unitarios;

  it("reparte la suite entera en 3 shards, cada uno con un worker por vCPU", () => {
    expect(() => assertFullUnitShards(unitarios)).not.toThrow();
    expect(unitarios["runs-on"]).toBe("ubuntu-24.04");
  });

  it.each([
    ["paso eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== UNITARIOS); }],
    ["vuelta a un solo worker", (j) => { pasosConRun(j, UNITARIOS)[0].run = "pnpm test --maxWorkers=1 --shard=${{ matrix.shard }}/3"; }],
    ["paralelismo quitado", (j) => { pasosConRun(j, UNITARIOS)[0].run = "pnpm test --shard=${{ matrix.shard }}/3"; }],
    ["shards incompletos", (j) => { j.strategy.matrix.shard = [1, 2]; }],
    ["shard repetido", (j) => { j.strategy.matrix.shard = [1, 1, 3]; }],
    ["shard 0", (j) => { j.strategy.matrix.shard = [0, 1, 2]; }],
    ["denominador que no cuadra", (j) => { pasosConRun(j, UNITARIOS)[0].run = "pnpm test --maxWorkers=100% --shard=${{ matrix.shard }}/4"; }],
    ["filtro de archivos", (j) => { pasosConRun(j, UNITARIOS)[0].run += " scripts/"; }],
    ["fallo oculto por el shell", (j) => { pasosConRun(j, UNITARIOS)[0].run += " || true"; }],
    ["paso condicionado", (j) => { pasosConRun(j, UNITARIOS)[0].if = "github.event_name == 'push'"; }],
    ["error ignorado", (j) => { pasosConRun(j, UNITARIOS)[0]["continue-on-error"] = true; }],
    ["workers por variable en el paso", (j) => { pasosConRun(j, UNITARIOS)[0].env = { VITEST_MAX_WORKERS: "1" }; }],
    ["workers por variable en el job", (j) => { j.env = { ...j.env, VITEST_MAX_WORKERS: "1" }; }],
    ["corre también en vía rápida", (j) => { j.if = "always() && (github.event_name != 'pull_request' || !github.event.pull_request.draft)"; }],
    ["corre en push", (j) => { delete j.if; }],
    ["fail-fast activo", (j) => { j.strategy["fail-fast"] = true; }],
    ["job desactivado", (j) => { j.if = false; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia.jobs.unitarios);
    expect(() => assertFullUnitShards(copia.jobs.unitarios)).toThrow();
  });
});

const HARNESS = "pnpm harness:test";
const OPS_BASH = "bash infra/ops/tests/pruebas-linux.sh";

function assertRequiredHarness(job) {
  if (!job || job.if !== SOLO_FUERA_DE_BORRADOR || job.needs !== "clasificar" || Object.hasOwn(job, "continue-on-error")) {
    throw new Error("El job de harness debe ser obligatorio en PR no borrador, depender de clasificar y propagar fallos");
  }
  const steps = pasosConRun(job, HARNESS);
  if (steps.length !== 1) throw new Error("Falta un único paso ejecutable pnpm harness:test");
  if (!sinToleranciaNiCondicion(steps[0])) {
    throw new Error("El harness debe ejecutarse sin condición ni tolerancia de errores");
  }
}

function assertRequiredOpsBash(job) {
  if (!job || job.if !== SOLO_FUERA_DE_BORRADOR || Object.hasOwn(job, "continue-on-error")) {
    throw new Error("El job de harness debe ser obligatorio y propagar fallos");
  }
  const steps = pasosConRun(job, OPS_BASH);
  if (steps.length !== 1) throw new Error("Falta un único paso ejecutable para las pruebas bash de operaciones");
  const step = steps[0];
  if (step.if !== "needs.clasificar.outputs.modo == 'completo'" || Object.hasOwn(step, "continue-on-error")) {
    throw new Error("Las pruebas bash deben correr solo en modo completo, sin tolerancia de errores");
  }
  // PRUEBAS_LINUX_LISTA y PRUEBAS_LINUX_TOPE_S cambian la lista y el tope del
  // runner: sólo los usa su propia prueba.
  if (/PRUEBAS_LINUX_/.test(JSON.stringify([job.env ?? {}, step.env ?? {}]))) {
    throw new Error("El CI no puede reemplazar la lista ni el tope de las pruebas bash");
  }
}

describe("SDD-0444 y SDD-0550 · harness obligatorio y operaciones bash solo en suite completa", () => {
  const parsed = parsedWorkflow();
  const job = parsed.jobs.harness;

  it("el harness corre siempre fuera de borrador y operaciones bash solo en modo completo", () => {
    expect(() => assertRequiredHarness(job)).not.toThrow();
    expect(() => assertRequiredOpsBash(job)).not.toThrow();
    expect(job["runs-on"]).toBe("ubuntu-24.04");
    expect(workflow).not.toContain("PRUEBAS_LINUX_");
  });

  it.each([
    ["harness eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== HARNESS); }],
    ["harness solo impreso", (j) => { pasosConRun(j, HARNESS)[0].run = `echo ${HARNESS}`; }],
    ["harness con fallo oculto", (j) => { pasosConRun(j, HARNESS)[0].run += " || true"; }],
    ["harness condicionado", (j) => { pasosConRun(j, HARNESS)[0].if = "github.event_name == 'workflow_dispatch'"; }],
    ["harness con error ignorado", (j) => { pasosConRun(j, HARNESS)[0]["continue-on-error"] = true; }],
    ["harness desactivado", (j) => { j.if = false; }],
    ["error del job ignorado", (j) => { j["continue-on-error"] = true; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia.jobs.harness);
    expect(() => assertRequiredHarness(copia.jobs.harness)).toThrow();
  });

  it.each([
    ["ops eliminado", (j) => { j.steps = j.steps.filter((s) => s.run !== OPS_BASH); }],
    ["ops solo impreso", (j) => { pasosConRun(j, OPS_BASH)[0].run = `echo ${OPS_BASH}`; }],
    ["ops con fallo oculto", (j) => { pasosConRun(j, OPS_BASH)[0].run += " || true"; }],
    ["ops sin condición de modo", (j) => { delete pasosConRun(j, OPS_BASH)[0].if; }],
    ["ops en vía rápida", (j) => { pasosConRun(j, OPS_BASH)[0].if = "needs.clasificar.outputs.modo == 'rapido'"; }],
    ["ops con error ignorado", (j) => { pasosConRun(j, OPS_BASH)[0]["continue-on-error"] = true; }],
    ["lista reemplazada en el paso", (j) => { pasosConRun(j, OPS_BASH)[0].env = { PRUEBAS_LINUX_LISTA: "infra/ops/tests/prueba-prompt-trim.sh" }; }],
    ["lista reemplazada en el job", (j) => { j.env = { ...j.env, PRUEBAS_LINUX_LISTA: "infra/ops/tests/prueba-prompt-trim.sh" }; }],
    ["tope cambiado en el paso", (j) => { pasosConRun(j, OPS_BASH)[0].env = { PRUEBAS_LINUX_TOPE_S: "1" }; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia.jobs.harness);
    expect(() => assertRequiredOpsBash(copia.jobs.harness)).toThrow();
  });
});

function assertRelacionadas(job) {
  if (!job || job.if !== MODO_RAPIDO || job.needs !== "clasificar" || Object.hasOwn(job, "continue-on-error")) {
    throw new Error("relacionadas debe correr solo en modo rápido y propagar fallos");
  }
  const checkout = stepsDe(job).find((step) => typeof step.uses === "string" && step.uses.startsWith("actions/checkout@"));
  if (checkout?.with?.["fetch-depth"] !== 2) throw new Error("relacionadas necesita HEAD^1 para seleccionar pruebas");
  assertScriptDeLaBase(job, "ci-pruebas-relacionadas.mjs");
  const seleccion = stepsDe(job).find((step) => step.id === "seleccion");
  if (!seleccion || seleccion.shell !== "bash" || !sinToleranciaNiCondicion(seleccion)) {
    throw new Error("Falta el paso de selección obligatorio, en bash y sin tolerancia de errores");
  }
  if (!seleccion.run?.includes('node "$RUNNER_TEMP/via-scripts/ci-pruebas-relacionadas.mjs" --base HEAD^1 --head HEAD')) {
    throw new Error("No se ejecuta la selección de pruebas relacionadas extraída de la base contra HEAD^1..HEAD");
  }
  if (!seleccion.run.includes("hay=true") || !seleccion.run.includes("hay=false")) throw new Error("La selección debe emitir hay=true/false");
  const chromium = pasosConRun(job, "pnpm exec playwright install --with-deps chromium");
  if (chromium.length !== 1 || chromium[0].if !== "steps.seleccion.outputs.hay == 'true'") {
    throw new Error("Chromium debe instalarse solo si hay pruebas relacionadas");
  }
  const tests = pasosVitestRelacionadas(job);
  if (tests.length !== 1) throw new Error("Falta un único paso ejecutable de Vitest relacionado");
  const run = tests[0].run;
  if (tests[0].if !== "steps.seleccion.outputs.hay == 'true'") throw new Error("Las pruebas relacionadas solo corren si hay selección");
  if (Object.hasOwn(tests[0], "continue-on-error") || run.includes("|| true")) throw new Error("Sin tolerancia de errores");
  if (!run.includes('mapfile -t archivos < "$RUNNER_TEMP/pruebas.txt"')) throw new Error("Debe usar la lista seleccionada");
  if (!run.includes('pnpm exec vitest run --maxWorkers=100% "${archivos[@]}"')) throw new Error("Debe correr Vitest sobre la lista con un worker por vCPU");
  if (run.includes("--shard")) throw new Error("La vía rápida no shardea la suite completa");
}

describe("Vía rápida del CI · pruebas relacionadas sin suite completa", () => {
  it("corre solo Vitest seleccionado y Chromium cuando hace falta", () => {
    expect(() => assertRelacionadas(parsedWorkflow().jobs.relacionadas)).not.toThrow();
  });

  it.each([
    ["selección eliminada", (j) => { j.steps = j.steps.filter((s) => s.id !== "seleccion"); }],
    ["selector ejecutado desde la PR", (j) => {
      const seleccion = j.steps.find((s) => s.id === "seleccion");
      seleccion.run = seleccion.run.replace('node "$RUNNER_TEMP/via-scripts/ci-pruebas-relacionadas.mjs"', "node scripts/ci-pruebas-relacionadas.mjs");
    }],
    ["selector sin extracción de la base", (j) => {
      j.steps = j.steps.filter((s) => !(s.run ?? "").includes("HEAD^1:scripts/ci-pruebas-relacionadas.mjs"));
    }],
    ["selección condicionada", (j) => { j.steps.find((s) => s.id === "seleccion").if = false; }],
    ["selección sin HEAD^1", (j) => { j.steps.find((s) => s.id === "seleccion").run = j.steps.find((s) => s.id === "seleccion").run.replace("HEAD^1", "origin/main"); }],
    ["vitest condicionado siempre", (j) => { j.steps.find((s) => s.id === "seleccion").run = j.steps.find((s) => s.id === "seleccion").run.replace("hay=false", "hay=true"); }],
    ["vitest sin condición", (j) => { delete pasosVitestRelacionadas(j)[0].if; }],
    ["vitest con suite completa", (j) => { pasosVitestRelacionadas(j)[0].run = "pnpm test --maxWorkers=100%"; }],
    ["vitest con fallo oculto", (j) => { pasosVitestRelacionadas(j)[0].run += " || true"; }],
    ["vitest con error ignorado", (j) => { pasosVitestRelacionadas(j)[0]["continue-on-error"] = true; }],
    ["chromium siempre", (j) => { j.steps.find((s) => s.run === "pnpm exec playwright install --with-deps chromium").if = "always()"; }],
    ["corre en modo completo", (j) => { j.if = MODO_COMPLETO; }],
    ["job desactivado", (j) => { j.if = false; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia.jobs.relacionadas);
    expect(() => assertRelacionadas(copia.jobs.relacionadas)).toThrow();
  });
});

function assertAgregadorRequerido(parsed) {
  const job = parsed.jobs.quality;
  if (!job || job.name !== "Calidad local sin secretos") throw new Error("Falta el job requerido con su nombre exacto");
  if (job.if !== AGREGADOR_SIEMPRE_FUERA_DE_BORRADOR) throw new Error("El job requerido debe correr siempre fuera de borrador");
  if (Object.hasOwn(job, "continue-on-error")) throw new Error("El job requerido no puede tolerar errores");
  const needs = Array.isArray(job.needs) ? [...job.needs].sort() : null;
  const esperados = ["calidad_base", "clasificar", "harness", "relacionadas", "unitarios"];
  if (JSON.stringify(needs) !== JSON.stringify(esperados)) throw new Error(`El job requerido debe agregar ${esperados.join(", ")}`);
  const checkout = stepsDe(job).find((s) => typeof s.uses === "string" && s.uses.startsWith("actions/checkout@"));
  if (!checkout || checkout.with?.["fetch-depth"] !== 2) throw new Error("El agregador necesita HEAD^1 (fetch-depth: 2) para extraer el verificador de la base");
  assertScriptDeLaBase(job, "verificar-needs.mjs");
  const pasos = pasosConRun(job, 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"');
  if (pasos.length !== 1) throw new Error("El job requerido debe ejecutar el verificador extraído de la base");
  const paso = pasos[0];
  if (!sinToleranciaNiCondicion(paso)) throw new Error("La verificación del agregador no puede condicionarse ni tolerar errores");
  if (paso.env?.NEEDS_JSON !== "${{ toJSON(needs) }}") throw new Error("El agregador debe leer toJSON(needs)");
}

describe("Check requerido «Calidad local sin secretos» · SUCCESS real, nunca skipped en vía rápida", () => {
  const parsed = parsedWorkflow();

  it("agrega todos los jobs y corre siempre fuera de borrador", () => {
    expect(() => assertAgregadorRequerido(parsed)).not.toThrow();
  });

  it("el veredicto del agregador falla cerrado en todos los casos malos", () => {
    const buenoRapido = {
      clasificar: { result: "success", outputs: { modo: "rapido", construir: "false" } },
      calidad_base: { result: "success", outputs: {} },
      unitarios: { result: "skipped", outputs: {} },
      harness: { result: "success", outputs: {} },
      relacionadas: { result: "success", outputs: {} },
    };
    const buenoCompleto = {
      ...buenoRapido,
      clasificar: { result: "success", outputs: { modo: "completo", construir: "true" } },
      unitarios: { result: "success", outputs: {} },
      relacionadas: { result: "skipped", outputs: {} },
    };
    expect(evaluarNeeds(buenoRapido).ok).toBe(true);
    expect(evaluarNeeds(buenoCompleto).ok).toBe(true);
    for (const job of ["calidad_base", "harness", "clasificar"]) {
      expect(evaluarNeeds({ ...buenoRapido, [job]: { result: "failure", outputs: {} } }).ok).toBe(false);
    }
    expect(evaluarNeeds({ ...buenoRapido, relacionadas: { result: "failure", outputs: {} } }).ok).toBe(false);
    expect(evaluarNeeds({ ...buenoRapido, relacionadas: { result: "skipped", outputs: {} } }).ok).toBe(false);
    expect(evaluarNeeds({ ...buenoRapido, unitarios: { result: "success", outputs: {} } }).ok).toBe(false);
    expect(evaluarNeeds({ ...buenoCompleto, unitarios: { result: "failure", outputs: {} } }).ok).toBe(false);
    expect(evaluarNeeds({ ...buenoCompleto, unitarios: { result: "skipped", outputs: {} } }).ok).toBe(false);
  });

  it.each([
    ["job requerido renombrado", (p) => { p.jobs.quality.name = "Calidad"; }],
    ["if quitado", (p) => { delete p.jobs.quality.if; }],
    ["if sin always (se salta si falla un need)", (p) => { p.jobs.quality.if = SOLO_FUERA_DE_BORRADOR; }],
    ["if invertido", (p) => { p.jobs.quality.if = "github.event.pull_request.draft"; }],
    ["job desactivado", (p) => { p.jobs.quality.if = false; }],
    ["falta un need", (p) => { p.jobs.quality.needs = ["clasificar", "calidad_base", "harness", "relacionadas"]; }],
    ["need de más", (p) => { p.jobs.quality.needs.push("otro"); }],
    ["verificador eliminado", (p) => { p.jobs.quality.steps = p.jobs.quality.steps.filter((s) => s.run !== 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"'); }],
    ["verificador ejecutado desde la PR", (p) => {
      const verificar = p.jobs.quality.steps.find((s) => s.run === 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"');
      verificar.run = "node scripts/verificar-needs.mjs";
    }],
    ["verificador sin extracción de la base", (p) => {
      p.jobs.quality.steps = p.jobs.quality.steps.filter((s) => !(s.run ?? "").includes("HEAD^1:scripts/verificar-needs.mjs"));
    }],
    ["agregador sin fetch-depth 2", (p) => { p.jobs.quality.steps[0].with["fetch-depth"] = 1; }],
    ["verificador solo impreso", (p) => { p.jobs.quality.steps.find((s) => s.run === 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"').run = "echo ok"; }],
    ["verificador con || true", (p) => { p.jobs.quality.steps.find((s) => s.run === 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"').run += " || true"; }],
    ["verificador condicionado", (p) => { p.jobs.quality.steps.find((s) => s.run === 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"').if = "always()"; }],
    ["verificador sin needs json", (p) => { delete p.jobs.quality.steps.find((s) => s.run === 'node "$RUNNER_TEMP/via-scripts/verificar-needs.mjs"').env; }],
    ["error del job ignorado", (p) => { p.jobs.quality["continue-on-error"] = true; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const copia = parsedWorkflow();
    mutar(copia);
    expect(() => assertAgregadorRequerido(copia)).toThrow();
  });
});

/**
 * Toda prueba bash de infra/ops/tests corre en algún lado o dice por qué no.
 * Las de la 0541 y la 0543 quedaron fuera de Vitest y del CI sin que nada
 * avisara: una prueba nueva sin clasificar rompe aquí.
 */
const EN_VITEST = {
  "prueba-scripts-entorno-prueba.sh": "scripts/__tests__/entorno-prueba-scripts.test.mjs",
  "prueba-aplicar-migracion.sh": "scripts/__tests__/entorno-prueba-scripts.test.mjs",
  "prueba-smoke-web-credenciales.sh": "scripts/__tests__/entorno-prueba-scripts.test.mjs",
  "prueba-migraciones-produccion.sh": "infra/ops/tests/migraciones.test.mjs",
};
const FUERA_DEL_CI = {
  "prueba-aplicar-migracion-efimera.sh": "corrida pesada: Postgres efímero en Docker",
  "prueba-resetear-base-efimera.sh": "corrida pesada: Postgres, GoTrue y storage efímeros en Docker",
  "prueba-compose-prueba.sh": "pide Docker con compose v2",
  "prueba-backup-dtd.sh": "en el VPS como root, con un contenedor de Docker",
  "prueba-env-set.sh": "en el VPS: python3 y docker compose",
  "prueba-jwks-sesiones.sh": "en el VPS, contra un stack de Supabase levantado",
  "prueba-new-age-key.sh": "en el VPS, con un servidor tmux propio",
  "prueba-respaldo-b2.sh": "contra el bucket real de respaldos",
  "prueba-set-remote.sh": "en el VPS: S3 falso en Docker",
  "prueba-storage-from-cloud.sh": "en el staging del VPS",
  "prueba-traslado-y-respaldos.sh": "integración con contenedores de Docker",
};

function listaDelRunner(texto) {
  const bloque = texto.match(/^PRUEBAS=\(\r?\n([\s\S]*?)^\)\r?$/m)?.[1];
  if (!bloque) throw new Error("no encuentro la lista PRUEBAS=( … ) de pruebas-linux.sh");
  return bloque
    .split(/\r?\n/)
    .map((linea) => linea.replace(/#.*/, "").trim())
    .filter(Boolean);
}

/** Problemas de clasificación: sin destino, en dos destinos o destino inexistente. */
function clasificar(todas, { vitest, linux, fuera }) {
  const problemas = [];
  const destinos = new Map();
  for (const [lista, nombre] of [[Object.keys(vitest), "Vitest"], [linux, "CI Linux"], [Object.keys(fuera), "fuera del CI"]]) {
    for (const script of lista) {
      if (!todas.includes(script)) problemas.push(`${script}: figura en ${nombre} pero no existe`);
      if (destinos.has(script)) problemas.push(`${script}: está en ${destinos.get(script)} y en ${nombre}`);
      destinos.set(script, nombre);
    }
  }
  for (const script of todas) if (!destinos.has(script)) problemas.push(`${script}: no corre en Vitest ni en el CI y no dice por qué`);
  return problemas;
}

describe("SDD-0550 · toda prueba bash de infra/ops/tests tiene dónde correr", () => {
  const todas = readdirSync(resolve("infra/ops/tests")).filter((f) => /^prueba-.+\.sh$/.test(f)).sort();
  const linux = listaDelRunner(readFileSync(resolve("infra/ops/tests/pruebas-linux.sh"), "utf8"));
  const linuxNombres = linux.map((ruta) => ruta.replace(/^infra\/ops\/tests\//, ""));

  it("el CI Linux corre las de la 0541 y la 0543 por su ruta", () => {
    expect(linux).toEqual(expect.arrayContaining([
      "infra/ops/tests/prueba-publicar-web.sh",
      "infra/ops/tests/prueba-aplicar-lote.sh",
    ]));
    for (const ruta of linux) expect(ruta).toMatch(/^infra\/ops\/tests\/prueba-[\w-]+\.sh$/);
  });

  it("cada una está en un solo destino y ninguna queda sin clasificar", () => {
    // 19 el 2026-10-17: el piso impide que una lectura vacía pase por «todo clasificado».
    expect(todas.length).toBeGreaterThanOrEqual(19);
    expect(clasificar(todas, { vitest: EN_VITEST, linux: linuxNombres, fuera: FUERA_DEL_CI })).toEqual([]);
  });

  it("las de Vitest se ejecutan de verdad en el archivo que se nombra", () => {
    for (const [script, archivo] of Object.entries(EN_VITEST)) {
      const src = readFileSync(resolve(archivo), "utf8");
      const corre = new RegExp(`(correr\\(|spawn\\(BASH, \\[)"infra/ops/tests/${script.replace(/\./g, "\\.")}"`);
      expect(src, `${archivo} no ejecuta ${script}`).toMatch(corre);
    }
  });

  it.each([
    ["una prueba nueva sin clasificar", (c) => c.todas.push("prueba-nueva.sh"), /prueba-nueva\.sh: no corre en Vitest ni en el CI/],
    ["una prueba en dos destinos", (c) => c.linux.push("prueba-aplicar-migracion.sh"), /prueba-aplicar-migracion\.sh: está en Vitest y en CI Linux/],
    ["una entrada que ya no existe", (c) => { c.fuera["prueba-borrada.sh"] = "x"; }, /prueba-borrada\.sh: figura en fuera del CI pero no existe/],
  ])("control: %s se detecta", (_caso, mutar, problema) => {
    const c = { todas: [...todas], vitest: { ...EN_VITEST }, linux: [...linuxNombres], fuera: { ...FUERA_DEL_CI } };
    mutar(c);
    expect(clasificar(c.todas, c).join("\n")).toMatch(problema);
  });
});

const runbookCrudo = () => readFileSync(resolve("docs/runbooks/codex-engineering.md"), "utf8");

/** El único bloque `bash` del runbook que lee las corridas de quality.yml para fusionar. */
function comandoDelPorton(texto) {
  const bloques = [...texto.matchAll(/```bash\r?\n([\s\S]*?)```/g)]
    .map((m) => m[1].trim())
    .filter((c) => /quality\.yml\/runs|check-runs/.test(c));
  if (bloques.length !== 1) throw new Error(`esperaba un bloque bash del portón; hay ${bloques.length}`);
  return bloques[0];
}

/** Manda la corrida más reciente de `pull_request` de quality.yml sobre la cabeza exacta. */
function assertComandoDelPorton(c) {
  if (!c.includes('gh api "repos/SoftAgentes/DTDCARGO/actions/workflows/quality.yml/runs?')) {
    throw new Error("el portón lee las corridas de quality.yml, no check-runs ni otro workflow");
  }
  const query = c.match(/runs\?([^"]+)"/)?.[1] ?? "";
  const params = new URLSearchParams(query);
  if (params.get("head_sha") !== "<sha>") throw new Error("falta head_sha=<sha>");
  if (params.get("event") !== "pull_request") throw new Error("falta event=pull_request");
  if (!/--jq '\.workflow_runs \| max_by\(\.id\) \|/.test(c)) throw new Error("falta max_by(.id) sobre workflow_runs");
  const campos = c.match(/max_by\(\.id\) \| \[([^\]]*)\]/)?.[1].split(",").map((x) => x.trim()) ?? [];
  if (campos[0] !== ".status" || campos[1] !== ".conclusion") {
    throw new Error("el --jq imprime .status y .conclusion de esa corrida, en ese orden");
  }
  if (/check-runs/.test(c)) throw new Error("check-runs trae una fila por corrida");
}

/**
 * SDD-0621: el CI de PR no corre en borrador y corre al marcar la PR lista (`gh pr ready`). `ready_for_review`
 * es lo que sostiene el portón: sin él, una PR que pasa de borrador a lista no tiene corrida sobre su cabeza hasta el
 * próximo push. Los tipos por defecto de `pull_request` no lo incluyen, así que quitar `types:` también lo rompe.
 */
const TIPOS_DE_PR = ["opened", "ready_for_review", "reopened", "synchronize"];

function assertNoCorreEnBorrador(parsed, jobId, condicionEsperada = SOLO_FUERA_DE_BORRADOR) {
  const pr = parsed?.on?.pull_request;
  if (!pr || typeof pr !== "object") throw new Error("Falta el disparador pull_request");
  const tipos = Array.isArray(pr.types) ? [...pr.types].sort() : null;
  if (JSON.stringify(tipos) !== JSON.stringify(TIPOS_DE_PR)) {
    throw new Error(`pull_request.types debe ser exactamente ${TIPOS_DE_PR.join(", ")}; es ${JSON.stringify(pr.types)}`);
  }
  if (!Object.hasOwn(parsed.on, "workflow_dispatch")) throw new Error("Falta workflow_dispatch");
  const job = parsed.jobs?.[jobId];
  if (!job) throw new Error(`Falta el job ${jobId}`);
  if (job.if !== condicionEsperada) {
    throw new Error(`El job ${jobId} debe llevar exactamente if: ${condicionEsperada}`);
  }
  if (Object.hasOwn(job, "continue-on-error")) throw new Error(`El job ${jobId} no puede tolerar errores`);
}

describe("SDD-0621 · el CI de PR no corre en borrador y sí al marcarla lista", () => {
  const casos = [
    ["quality.yml", "clasificar", SOLO_FUERA_DE_BORRADOR],
    ["quality.yml", "calidad_base", SOLO_FUERA_DE_BORRADOR],
    ["quality.yml", "harness", SOLO_FUERA_DE_BORRADOR],
    ["quality.yml", "quality", AGREGADOR_SIEMPRE_FUERA_DE_BORRADOR],
    ["kommo-historial-cargador.yml", "cargador"],
    ["portal-historial-cargador.yml", "cargador"],
    // SDD-0586, la 2b: el job del ensayo en copias, en el mismo workflow, tampoco corre en borradores.
    ["portal-historial-cargador.yml", "ensayo"],
    // SDD-0586, la 2c: la vuelta atrás dirigida (sus tres partes), en el mismo workflow.
    ["portal-historial-cargador.yml", "deshacer"],
  ];
  const leer = (archivo) => loadYaml(readFileSync(resolve(".github/workflows", archivo), "utf8"));

  it.each(casos)("%s salta en borrador, corre al pasar a lista y en manual", (archivo, jobId, condicion) => {
    expect(() => assertNoCorreEnBorrador(leer(archivo), jobId, condicion ?? SOLO_FUERA_DE_BORRADOR)).not.toThrow();
  });

  it("los jobs de modo también respetan el borrador y la vía rápida", () => {
    const parsed = parsedWorkflow();
    assertNoCorreEnBorrador(parsed, "unitarios", MODO_COMPLETO);
    assertNoCorreEnBorrador(parsed, "relacionadas", MODO_RAPIDO);
  });

  it("quality.yml sigue corriendo en push a main y solo contra main en la PR", () => {
    const parsed = leer("quality.yml");
    expect(parsed.on.push.branches).toEqual(["main"]);
    expect(parsed.on.pull_request.branches).toEqual(["main"]);
  });

  it("el runbook de integración conserva la regla para fusionar tras el skipped del borrador", () => {
    // El ruleset de main cuenta el `skipped` como aprobado: sin esta regla, la PR recién marcada lista se ve
    // fusionable antes de que exista la corrida que la prueba.
    const runbook = readFileSync(resolve("docs/runbooks/codex-engineering.md"), "utf8").replace(/\s+/g, " ");
    const regla = "`success`, no `skipped`, del check requerido, en una corrida `pull_request` sobre la cabeza exacta";
    expect(runbook).toContain(regla);
    expect(workflow.replace(/\s*#\s*/g, " ")).toContain(regla);
    expect(runbook).toContain("Tampoco basta `gh pr checks`");
    // Ya estaban en main (SDD-0621, #481): el remedio y cómo volver a borrador no se pueden borrar.
    expect(runbook).toContain("gh pr ready <numero> --undo");
    expect(runbook).toContain("gh pr ready <numero>");
    // Un SHA corto devuelve dos tabuladores vacíos con exit 0; y cómo se sabe que apareció la corrida del push.
    expect(runbook).toContain("`<sha>` va completo, de 40 caracteres");
    expect(runbook).toContain("La corrida del push apareció cuando el comando de arriba, sobre la cabeza nueva");
    // Re-ejecutar no rescata el `skipped`, y la carrera de concurrencia ya pasó en la #482: el párrafo nuevo, no el
    // `gh pr ready --undo` que ya estaba en main.
    expect(runbook).toContain("re-ejecución usa el evento original, con `draft: true`, y vuelve a saltar");
    expect(runbook).toContain(
      "Marca la PR lista después de que aparezca la corrida del push, o espera a que el `skipped` termine.",
    );
    // La frase falsa sobre `latest` no vuelve: `check-runs` trae una fila por corrida.
    expect(runbook).not.toMatch(/`latest`, trae la corrida más reciente/);
  });

  it("el comando del portón elige la corrida más reciente de pull_request", () => {
    expect(() => assertComandoDelPorton(comandoDelPorton(runbookCrudo()))).not.toThrow();
  });

  it.each([
    ["sin event=pull_request (pasaría un gh workflow run)", (c) => c.replace("&event=pull_request", "")],
    ["con otro evento", (c) => c.replace("event=pull_request", "event=workflow_dispatch")],
    ["sin max_by(.id) (primera fila)", (c) => c.replace("max_by(.id)", ".[0]")],
    ["la más vieja", (c) => c.replace("max_by(.id)", "min_by(.id)")],
    ["por check-runs (una fila por corrida)", (c) =>
      c.replace("actions/workflows/quality.yml/runs?head_sha=<sha>&event=pull_request", "commits/<sha>/check-runs")],
    ["otro workflow", (c) => c.replace("workflows/quality.yml/", "workflows/sql-tests.yml/")],
    ["sin la cabeza", (c) => c.replace("head_sha=<sha>&", "")],
    ["sin .conclusion", (c) => c.replace("[.status, .conclusion, .check_suite_id]", "[.status, .check_suite_id]")],
    [".conclusion cambiado por otro campo", (c) => c.replace(".conclusion", ".event")],
  ])("el comando del portón rechaza %s", (_nombre, mutar) => {
    expect(() => assertComandoDelPorton(mutar(comandoDelPorton(runbookCrudo())))).toThrow();
  });

  it("los cargadores conservan su filtro de rutas, ruta por ruta", () => {
    // Exactas y no «al menos N»: quitar una ruta deja de probar lo que cambia en ella sin que nada lo note.
    const comunes = [
      "infra/chatwoot/compose.yml",
      "infra/chatwoot/pruebas/compose.local.yml",
      "infra/chatwoot/rails/**",
    ];
    expect(leer("kommo-historial-cargador.yml").on.pull_request.paths).toEqual([
      "infra/ops/kommo-historial/**",
      ...comunes,
      ".github/workflows/kommo-historial-cargador.yml",
    ]);
    expect(leer("portal-historial-cargador.yml").on.pull_request.paths).toEqual([
      "infra/ops/portal-historial/**",
      "supabase/migrations/0006_clients.sql",
      "supabase/migrations/0106_conversaciones.sql",
      "supabase/migrations/0337_feature_flags_seed_and_trigger.sql",
      "supabase/migrations/0503_chatwoot_bandeja.sql",
      "supabase/migrations/0504_chatwoot_eventos.sql",
      "supabase/migrations/0519_chatwoot_portal.sql",
      "supabase/migrations/0520_chatwoot_portal_vuelta.sql",
      "supabase/migrations/0523_chatwoot_portal_carga.sql",
      "supabase/migrations/0508_chatwoot_bajas_purga.sql",
      "supabase/migrations/0524_chatwoot_portal_puerta4.sql",
      ...comunes,
      // SDD-0586, la 2b (N7 de la revisión del DG de la #473): el ensayo monta infra/chatwoot/correo/views en la copia
      // de Rails, así que un cambio ahí tiene que disparar la prueba. Solo en el portal: el cargador kommo no lo monta.
      "infra/chatwoot/correo/**",
      ".github/workflows/portal-historial-cargador.yml",
    ]);
  });

  it.each([
    ["sin ready_for_review", (p) => { p.on.pull_request.types = ["opened", "synchronize", "reopened"]; }],
    ["sin synchronize", (p) => { p.on.pull_request.types = ["opened", "reopened", "ready_for_review"]; }],
    ["types quitado (los de defecto no traen ready_for_review)", (p) => { delete p.on.pull_request.types; }],
    ["un tipo de más", (p) => { p.on.pull_request.types.push("labeled"); }],
    ["sin workflow_dispatch", (p) => { delete p.on.workflow_dispatch; }],
    ["condición quitada (vuelve a correr en borrador)", (p) => { delete p.jobs.quality.if; }],
    ["condición invertida", (p) => { p.jobs.quality.if = "github.event.pull_request.draft"; }],
    ["job desactivado", (p) => { p.jobs.quality.if = false; }],
    ["solo en PR (se salta el push a main)", (p) => {
      p.jobs.quality.if = "always() && github.event_name == 'pull_request' && !github.event.pull_request.draft";
    }],
    ["error del job ignorado", (p) => { p.jobs.quality["continue-on-error"] = true; }],
  ])("rechaza %s", (_nombre, mutar) => {
    const parsed = structuredClone(loadYaml(readFileSync(resolve(".github/workflows/quality.yml"), "utf8")));
    mutar(parsed);
    expect(() => assertNoCorreEnBorrador(parsed, "quality", AGREGADOR_SIEMPRE_FUERA_DE_BORRADOR)).toThrow();
  });

  it.each([
    ["condición quitada", (j) => { delete j.if; }],
    ["condición invertida", (j) => { j.if = "github.event.pull_request.draft"; }],
    ["error del job ignorado", (j) => { j["continue-on-error"] = true; }],
  ])("rechaza en el job ensayo del portal: %s", (_nombre, mutar) => {
    // El mutante del DG (SDD-0586, la 2b): sin el if: de borrador en el job ensayo, el contrato tiene que dar rojo.
    const parsed = structuredClone(leer("portal-historial-cargador.yml"));
    mutar(parsed.jobs.ensayo);
    expect(() => assertNoCorreEnBorrador(parsed, "ensayo")).toThrow();
  });

  it.each([
    ["condición quitada", (j) => { delete j.if; }],
    ["condición invertida", (j) => { j.if = "github.event.pull_request.draft"; }],
    ["error del job ignorado", (j) => { j["continue-on-error"] = true; }],
  ])("rechaza en el job deshacer del portal: %s", (_nombre, mutar) => {
    // El mutante de la 2c (SDD-0586): sin el if: de borrador en el job deshacer, el contrato tiene que dar rojo.
    const parsed = structuredClone(leer("portal-historial-cargador.yml"));
    mutar(parsed.jobs.deshacer);
    expect(() => assertNoCorreEnBorrador(parsed, "deshacer")).toThrow();
  });

  it.each([
    ["condición solo en push", "github.event_name == 'push'"],
    ["condición invertida", "github.event.pull_request.draft"],
    ["condición siempre falsa", false],
  ])("los asertos de obligatoriedad rechazan %s en el job de calidad", (_nombre, condicion) => {
    const job = structuredClone(parsedWorkflow().jobs.calidad_base);
    job.if = condicion;
    expect(() => assertCalidadBase(job)).toThrow();
    const harness = structuredClone(parsedWorkflow().jobs.harness);
    harness.if = condicion;
    expect(() => assertRequiredHarness(harness)).toThrow();
    expect(() => assertRequiredOpsBash(harness)).toThrow();
  });
});
