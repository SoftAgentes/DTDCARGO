#!/usr/bin/env node
/**
 * Validación focal local para cambios web triviales (el hook `Stop` la usa en
 * lugar de `pnpm verify`). Nunca corre build, e2e, SQL ni la suite completa:
 *   - ESLint solo sobre los archivos cambiados que aplican;
 *   - `docs:check` si el cambio toca specs o el índice documental;
 *   - typecheck si hay archivos TypeScript/TSX;
 *   - Vitest solo sobre las pruebas relacionadas con lo cambiado.
 *
 * El plan es puro (`planificarValidacionFocal`) para probar que no se cuelan
 * pasos pesados. Cualquier fallo o archivo de herramienta ausente bloquea.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { listarCambios } from "./cambio-local.mjs";
import { seleccionarPruebas } from "./ci-pruebas-relacionadas.mjs";

const RE_LINT = /\.(?:mjs|cjs|js|jsx|ts|tsx)$/;
const RE_TS = /\.(?:ts|tsx)$/;

/** Plan puro: qué pasos aplican a estas rutas cambiadas. */
export function planificarValidacionFocal(rutas, { root = process.cwd() } = {}) {
  const normalizadas = rutas.map((r) => String(r).replace(/\\/g, "/").replace(/^(\.\/)+/, ""));
  const existentes = (ruta) => existsSync(path.join(root, ruta));
  const lint = normalizadas.filter((ruta) => RE_LINT.test(ruta) && existentes(ruta));
  const typecheck = normalizadas.some((ruta) => RE_TS.test(ruta) && existentes(ruta));
  const docs = normalizadas.some((ruta) => ruta.startsWith("docs/specs/") || ruta === "docs/README.md");
  const vitest = seleccionarPruebas(normalizadas, { root });
  return { lint, typecheck, docs, vitest };
}

function correr(etiqueta, entrada, args) {
  if (!existsSync(path.join(process.cwd(), entrada))) {
    console.error(`[focal] falta ${entrada} para ${etiqueta}`);
    return 1;
  }
  console.log(`[focal] ${etiqueta}`);
  const r = spawnSync(process.execPath, [entrada, ...args], { stdio: "inherit" });
  if (r.error) {
    console.error(`[focal] no se pudo ejecutar ${etiqueta}: ${r.error.message}`);
    return 1;
  }
  return r.status ?? 1;
}

export function main(argv = process.argv.slice(2), io = {}) {
  const out = io.out ?? ((s) => process.stdout.write(s));
  const err = io.err ?? ((s) => process.stderr.write(s));
  let rutas = argv.filter(Boolean);
  try {
    if (rutas.length === 0) rutas = listarCambios(process.cwd());
    const plan = planificarValidacionFocal(rutas);
    out(`[focal] ${plan.lint.length} archivo(s) para lint; typecheck=${plan.typecheck}; docs=${plan.docs}; vitest=${plan.vitest.length}\n`);
    if (plan.lint.length > 0) {
      const code = correr("ESLint focal", "node_modules/eslint/bin/eslint.js", plan.lint);
      if (code !== 0) return code;
    }
    if (plan.docs) {
      const code = correr("docs:check", "scripts/build-docs-index.mjs", ["--check"]);
      if (code !== 0) return code;
    }
    if (plan.typecheck) {
      const prune = correr("prune-next-types", "scripts/prune-next-types.mjs", []);
      if (prune !== 0) return prune;
      const code = correr("typecheck", "node_modules/typescript/bin/tsc", ["--noEmit"]);
      if (code !== 0) return code;
    }
    if (plan.vitest.length > 0) {
      const code = correr("Vitest relacionadas", "node_modules/vitest/vitest.mjs", [
        "run",
        "--maxWorkers=100%",
        ...plan.vitest,
      ]);
      if (code !== 0) return code;
    }
    return 0;
  } catch (error) {
    err(`[focal] error: ${error?.message ?? error}\n`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main();
}
