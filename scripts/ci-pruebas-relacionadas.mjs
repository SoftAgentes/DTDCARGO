#!/usr/bin/env node
/**
 * Selecciona las pruebas Vitest relacionadas con los archivos cambiados de la
 * vía rápida del CI (y de la validación focal local).
 *
 * - Un archivo de prueba cambiado se ejecuta a sí mismo.
 * - Un archivo de código cambiado arrastra las pruebas que lo importan o
 *   mencionan su ruta/módulo; si el cambio es un ayudante dentro de
 *   `__tests__/`, se ejecutan las pruebas de esa carpeta.
 * - Documentos, textos, estilos y recursos no arrastran pruebas por sí solos.
 *
 * No ejecuta nada: solo imprime rutas relativas a la raíz, una por línea.
 * Cualquier error de git o de lectura sale con código distinto de 0: el job de
 * CI falla, nunca se convierte en un verde silencioso.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const RE_PRUEBA_VITEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const RE_CODIGO = /\.[cm]?[jt]sx?$/;
const MAX_BUFFER = 512 * 1024 * 1024;

function normalizar(ruta) {
  return String(ruta).trim().replace(/\\/g, "/").replace(/^(\.\/)+/, "");
}

export function esPruebaVitest(ruta) {
  const r = normalizar(ruta);
  if (!RE_PRUEBA_VITEST.test(r)) return false;
  if (/^(?:e2e|node_modules|\.claude|\.next)\//.test(r)) return false;
  if (/^scripts\/tests\/.*\.node\.mjs$/.test(r)) return false;
  return true;
}

function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Núcleo puro. `cambiadas` son rutas relativas; `archivos` son las pruebas
 * Vitest del repo; `leer(ruta)` devuelve el texto del archivo (o "").
 */
export function seleccionarEntre({ cambiadas, archivos, leer, existe = () => true }) {
  const pruebas = [...new Set(archivos.map(normalizar).filter(esPruebaVitest))];
  const seleccion = new Set();
  const rutas = [...new Set(cambiadas.map(normalizar).filter(Boolean))];

  for (const ruta of rutas) {
    if (esPruebaVitest(ruta)) {
      // También un test nuevo aún no trackeado (hook local): si existe, se corre.
      if (existe(ruta)) seleccion.add(ruta);
      continue;
    }
    const carpeta = path.posix.dirname(ruta);
    if (ruta.includes("/__tests__/") || ruta.startsWith("__tests__/")) {
      for (const prueba of pruebas) {
        if (path.posix.dirname(prueba) === carpeta && existe(prueba)) seleccion.add(prueba);
      }
    }
    if (!RE_CODIGO.test(ruta)) continue;
    const sinExt = ruta.replace(/\.[^./]+$/, "");
    const base = sinExt.split("/").pop();
    const reBase = base.length >= 3
      ? new RegExp(`(?:^|[/"'\`])${escaparRegex(base)}(?:\\.[cm]?[jt]sx?)?["'\`]`)
      : null;
    for (const prueba of pruebas) {
      if (seleccion.has(prueba) || !existe(prueba)) continue;
      const texto = leer(prueba);
      if (texto.includes(sinExt) || (reBase && reBase.test(texto))) seleccion.add(prueba);
    }
  }
  return [...seleccion].sort();
}

function rutasNul(salida) {
  return String(salida)
    .split("\0")
    .map((r) => r.trim())
    .filter(Boolean);
}

export function seleccionarPruebas(cambiadas, { root = process.cwd() } = {}) {
  const todas = rutasNul(
    execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: MAX_BUFFER }),
  );
  const archivos = todas.filter(esPruebaVitest);
  const cache = new Map();
  const leer = (ruta) => {
    if (!cache.has(ruta)) {
      try {
        cache.set(ruta, readFileSync(path.join(root, ruta), "utf8"));
      } catch {
        cache.set(ruta, "");
      }
    }
    return cache.get(ruta);
  };
  const existe = (ruta) => {
    try {
      readFileSync(path.join(root, ruta), { flag: "r" });
      return true;
    } catch {
      return false;
    }
  };
  return seleccionarEntre({ cambiadas, archivos, leer, existe });
}

function leerArgumentos(argv) {
  const opciones = { base: null, head: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--base") opciones.base = argv[++i];
    else if (argv[i] === "--head") opciones.head = argv[++i];
    else throw new Error(`opción desconocida: ${argv[i]}`);
  }
  if (!opciones.base || !opciones.head) throw new Error("uso: --base <ref> --head <ref>");
  return opciones;
}

export function cambiosEntre(base, head, root = process.cwd()) {
  return rutasNul(
    execFileSync("git", ["diff", "--no-renames", "--name-only", "-z", base, head], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: MAX_BUFFER,
    }),
  ).map(normalizar);
}

export function main(argv = process.argv.slice(2), io = {}) {
  const out = io.out ?? ((s) => process.stdout.write(s));
  try {
    const { base, head } = leerArgumentos(argv);
    const cambiadas = cambiosEntre(base, head);
    const pruebas = seleccionarPruebas(cambiadas);
    for (const prueba of pruebas) out(`${prueba}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`ci-pruebas-relacionadas: ${error?.message ?? error}\n`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main();
}
