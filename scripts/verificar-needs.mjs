#!/usr/bin/env node
/**
 * Verifica el resultado de los jobs de los que depende el job requerido
 * «Calidad local sin secretos» (`.github/workflows/quality.yml`).
 *
 * El job requerido es un agregador que corre siempre fuera de borrador: nunca
 * se salta en la vía rápida. Este script convierte los `needs` reales de GitHub
 * en un veredicto fail-closed:
 *   - `clasificar`, `calidad_base` y `harness` deben ser `success`;
 *   - modo `completo`: `unitarios` debe ser `success` y `relacionadas` `skipped`;
 *   - modo `rapido`: `relacionadas` debe ser `success` y `unitarios` `skipped`;
 *   - cualquier otro estado, modo desconocido o dato faltante es fallo.
 */
import { pathToFileURL } from "node:url";

const OBLIGATORIOS = ["clasificar", "calidad_base", "harness"];

export function evaluarNeeds(needs) {
  const problemas = [];
  if (!needs || typeof needs !== "object" || Array.isArray(needs)) {
    return { ok: false, modo: null, problemas: ["los needs no son un objeto"] };
  }
  for (const job of OBLIGATORIOS) {
    const result = needs[job]?.result;
    if (result !== "success") problemas.push(`${job}: resultado «${result ?? "ausente"}», se esperaba success`);
  }
  const modo = needs.clasificar?.outputs?.modo;
  const construir = needs.clasificar?.outputs?.construir;
  if (modo !== "completo" && modo !== "rapido") {
    problemas.push(`clasificar.modo inválido: «${modo ?? "ausente"}»`);
  }
  if (construir !== "true" && construir !== "false") {
    problemas.push(`clasificar.construir inválido: «${construir ?? "ausente"}»`);
  }
  if (modo === "completo" && construir !== "true") {
    problemas.push(`construir debe ser true en modo completo (es «${construir ?? "ausente"}»)`);
  }
  if (modo === "completo") {
    if (needs.unitarios?.result !== "success") {
      problemas.push(`unitarios: resultado «${needs.unitarios?.result ?? "ausente"}», se esperaba success`);
    }
    if (needs.relacionadas?.result !== "skipped") {
      problemas.push(`relacionadas: resultado «${needs.relacionadas?.result ?? "ausente"}», se esperaba skipped`);
    }
  } else if (modo === "rapido") {
    if (needs.relacionadas?.result !== "success") {
      problemas.push(`relacionadas: resultado «${needs.relacionadas?.result ?? "ausente"}», se esperaba success`);
    }
    if (needs.unitarios?.result !== "skipped") {
      problemas.push(`unitarios: resultado «${needs.unitarios?.result ?? "ausente"}», se esperaba skipped`);
    }
  }
  return { ok: problemas.length === 0, modo: modo ?? null, problemas };
}

export function main(env = process.env, io = {}) {
  const out = io.out ?? ((s) => process.stdout.write(s));
  const err = io.err ?? ((s) => process.stderr.write(s));
  let needs;
  try {
    needs = JSON.parse(env.NEEDS_JSON ?? "");
  } catch {
    err("Calidad local sin secretos: NEEDS_JSON ilegible o ausente\n");
    return 1;
  }
  const resultado = evaluarNeeds(needs);
  if (!resultado.ok) {
    err(`Calidad local sin secretos: FALLÓ en verificación de jobs (modo ${resultado.modo ?? "desconocido"})\n`);
    for (const problema of resultado.problemas) err(`  - ${problema}\n`);
    return 1;
  }
  out(`Calidad local sin secretos: OK (modo ${resultado.modo})\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
