#!/usr/bin/env node
/**
 * Decide la vía del CI (`rapido` o `completo`) a partir de la salida del
 * clasificador de la base (`scripts/carril.mjs` extraído de `HEAD^1`).
 *
 * FAIL-CLOSED: solo devuelve `rapido` cuando:
 *   - el clasificador salió con código 0,
 *   - el JSON es legible, versión 3, origen `diff`, carril `rapido`,
 *   - trae archivos, todos en `rapido`, con reglas conocidas de la vía rápida,
 *   - no hay causantes ni error.
 * Cualquier otra cosa (error de git, diff vacío, versión desconocida, ruta
 * sensible, salida rara) da `completo` y `construir=true`.
 *
 * Uso desde el workflow:
 *   node scripts/ci-via-rapida.mjs --codigo <exit> --json <archivo> --github-output <archivo>
 * También acepta `--json -` para leer stdin. Sin `--github-output` imprime JSON.
 */
import { readFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const VERSION_CONOCIDA = 3;
const REGLAS_RAPIDAS = new Set(["documentos", "textos", "pruebas", "estilos", "tokens-de-diseno", "pantallas", "recursos"]);
// El build de Next puede afectarse por estilos, pantallas, tokens, recursos y textos
// (los diccionarios i18n JSON se importan en el bundle): se construye también con textos.
const REGLAS_QUE_CONSTRUYEN = new Set(["estilos", "tokens-de-diseno", "pantallas", "recursos", "textos"]);

const COMPLETO = (motivo) => ({ modo: "completo", construir: true, motivo });

/**
 * `codigo` es el exit del clasificador; `texto` la salida JSON cruda.
 * Devuelve `{ modo: "rapido"|"completo", construir: boolean, motivo: string }`.
 */
export function decidirVia(codigo, texto) {
  if (codigo !== 0) return COMPLETO(`el clasificador salió con código ${codigo}`);
  let json;
  try {
    json = JSON.parse(String(texto ?? ""));
  } catch {
    return COMPLETO("la salida del clasificador no es JSON válido");
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) return COMPLETO("salida del clasificador sin forma esperada");
  if (json.error) return COMPLETO(`el clasificador reportó error: ${json.error}`);
  if (json.version !== VERSION_CONOCIDA) return COMPLETO(`versión de clasificador desconocida: ${json.version ?? "ausente"}`);
  if (json.origen !== "diff") return COMPLETO(`origen no verificado: ${json.origen ?? "ausente"}`);
  if (json.carril !== "rapido") return COMPLETO(`el clasificador pidió revisión previa (${json.carril ?? "sin carril"})`);
  if (!Array.isArray(json.archivos) || json.archivos.length === 0) return COMPLETO("el clasificador no listó archivos");
  if (!Array.isArray(json.causantes) || json.causantes.length > 0) return COMPLETO("hay causantes de revisión previa");
  let construir = false;
  const reglas = new Set();
  for (const archivo of json.archivos) {
    if (!archivo || typeof archivo.ruta !== "string" || !archivo.ruta.trim()) return COMPLETO("archivo sin ruta en la salida");
    if (archivo.carril !== "rapido") return COMPLETO(`un archivo quedó fuera de la vía rápida: ${archivo.ruta}`);
    if (!REGLAS_RAPIDAS.has(archivo.regla)) return COMPLETO(`regla desconocida o no elegible: ${archivo.regla ?? "ausente"}`);
    reglas.add(archivo.regla);
    if (REGLAS_QUE_CONSTRUYEN.has(archivo.regla)) construir = true;
  }
  return {
    modo: "rapido",
    construir,
    motivo: `vía rápida (${[...reglas].sort().join(", ")}); build ${construir ? "sí" : "no"} aplica`,
  };
}

function leerArgumentos(argv) {
  const opciones = { codigo: null, json: null, githubOutput: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--codigo") opciones.codigo = Number(argv[++i]);
    else if (a === "--json") opciones.json = argv[++i];
    else if (a === "--github-output") opciones.githubOutput = argv[++i];
    else throw new Error(`opción desconocida: ${a}`);
  }
  return opciones;
}

export function main(argv = process.argv.slice(2), io = {}) {
  const out = io.out ?? ((s) => process.stdout.write(s));
  let decision = COMPLETO("no se pudo leer la decisión");
  try {
    const opciones = leerArgumentos(argv);
    const codigo = Number.isInteger(opciones.codigo) ? opciones.codigo : 2;
    let texto = "";
    if (opciones.json === "-") texto = io.stdin ?? readFileSync(0, "utf8");
    else if (opciones.json) {
      try {
        texto = readFileSync(opciones.json, "utf8");
      } catch {
        texto = "";
      }
    }
    decision = decidirVia(codigo, texto);
    if (opciones.githubOutput) {
      appendFileSync(opciones.githubOutput, `modo=${decision.modo}\nconstruir=${decision.construir}\n`);
    }
  } catch {
    // Cualquier error propio también cae a suite completa.
    decision = COMPLETO("error interno al decidir la vía");
    try {
      const opciones = leerArgumentos(argv);
      if (opciones.githubOutput) appendFileSync(opciones.githubOutput, `modo=${decision.modo}\nconstruir=${decision.construir}\n`);
    } catch {
      /* sin salida de GitHub: igual se reporta completo por stdout */
    }
  }
  out(`${JSON.stringify(decision)}\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main();
}
