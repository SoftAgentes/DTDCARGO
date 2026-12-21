/**
 * Clasificación del árbol de trabajo local con el mismo clasificador conservador
 * de `scripts/carril.mjs` (vía rápida / revisión previa).
 *
 * Se usa en el hook `Stop` para no correr `pnpm verify`, build ni e2e completos
 * cuando los cambios sin commitear son triviales (documentos, textos, estilos,
 * pruebas o pantallas de solo lectura). Fail-closed: cualquier error, archivo
 * binario de código, ruta no reconocida o contenido sensible da `revision`.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { cargarContenido, clasificar } from "./carril.mjs";

const MAX_BUFFER = 512 * 1024 * 1024;

function git(cwd, args, { buffer = false } = {}) {
  return execFileSync("git", args, {
    cwd,
    encoding: buffer ? "buffer" : "utf8",
    maxBuffer: MAX_BUFFER,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function tieneHead(cwd) {
  try {
    git(cwd, ["rev-parse", "--verify", "--quiet", "HEAD"]);
    return true;
  } catch {
    return false;
  }
}

function rutasNul(texto) {
  return String(texto)
    .split("\0")
    .map((ruta) => ruta.trim())
    .filter(Boolean);
}

/** Rutas cambiadas en el árbol de trabajo: tracked contra HEAD + untracked no ignorados. */
export function listarCambios(cwd = process.cwd()) {
  const rutas = new Set();
  if (tieneHead(cwd)) {
    for (const ruta of rutasNul(git(cwd, ["diff", "--name-only", "--no-renames", "-z", "HEAD"]))) rutas.add(ruta);
  } else {
    // Repo sin commits (por ejemplo, una prueba en un sandbox): lo staged vive en el índice.
    for (const ruta of rutasNul(git(cwd, ["ls-files", "-z"]))) rutas.add(ruta);
  }
  for (const ruta of rutasNul(git(cwd, ["ls-files", "--others", "--exclude-standard", "-z"]))) rutas.add(ruta);
  return [...rutas].sort();
}

function lectorLocal(cwd) {
  const head = tieneHead(cwd);
  return (pares) => {
    const salida = new Map();
    for (const [ref, ruta] of pares) {
      const clave = `${ref}:${ruta}`;
      if (ref === "arbol") {
        try {
          salida.set(clave, readFileSync(path.join(cwd, ruta)));
        } catch {
          salida.set(clave, null);
        }
        continue;
      }
      if (!head) {
        salida.set(clave, null);
        continue;
      }
      try {
        salida.set(clave, git(cwd, ["cat-file", "blob", `HEAD:${ruta}`], { buffer: true }));
      } catch {
        salida.set(clave, null);
      }
    }
    return salida;
  };
}

/**
 * Clasifica los cambios locales. Devuelve el resultado de `clasificar` más
 * `rutas`. Si no hay cambios devuelve `{ carril: "sin-cambios", rutas: [] }`.
 */
export function clasificarArbolLocal(cwd = process.cwd()) {
  const rutas = listarCambios(cwd);
  if (rutas.length === 0) return { carril: "sin-cambios", rutas: [], archivos: [], causantes: [] };
  const refs = tieneHead(cwd) ? ["HEAD", "arbol"] : ["arbol"];
  const contenido = cargarContenido(rutas, refs, lectorLocal(cwd));
  const resultado = clasificar(rutas, contenido);
  return { ...resultado, rutas };
}

/** `true` solo si el árbol local tiene cambios y todos son de vía rápida. */
export function esCambioLocalTrivial(cwd = process.cwd()) {
  const resultado = clasificarArbolLocal(cwd);
  return { trivial: resultado.carril === "rapido", resultado };
}
