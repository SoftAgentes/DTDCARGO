import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";

export const BANCOS_ENTORNO = Object.freeze([
  "scripts-entorno-prueba",
  "aplicar-migracion",
  "smoke-web-credenciales",
]);

export const registroHijos = () => join(tmpdir(), `dtd-entorno-hijos-${process.pid}.jsonl`);

/** Diario inmediato: nunca incluye ejecutable, argumentos, entorno ni salida del banco. */
export function correrBanco({ banco, ejecutable, argumentos, opciones, archivo = registroHijos() }) {
  if (!BANCOS_ENTORNO.includes(banco)) throw new Error("Banco de entorno no reconocido");
  const inicio = performance.now();
  let pidHijo = null;
  const registrar = (evento, campos = {}) => appendFileSync(archivo, `${JSON.stringify({
    banco, evento, pidPadre: process.pid, pidHijo,
    utc: new Date().toISOString(), transcurridoMs: Math.round(performance.now() - inicio),
    ...campos,
  })}\n`, { encoding: "utf8", mode: 0o600 });
  const errorSeguro = (error) => typeof error?.code === "string" && /^(?:E[A-Z0-9_]+)$/.test(error.code)
    ? error.code : "ERROR_SPAWN";

  registrar("inicio");
  return new Promise((done) => {
    let hijo;
    try {
      hijo = spawn(ejecutable, argumentos, opciones);
    } catch (error) {
      registrar("error-spawn", { errorCodigo: errorSeguro(error) });
      registrar("cierre", { codigo: null, signal: null });
      done({ codigo: null, salida: "" });
      return;
    }
    pidHijo = hijo.pid ?? null;
    let salida = "";
    hijo.stdout.on("data", (d) => (salida += d));
    hijo.stderr.on("data", (d) => (salida += d));
    hijo.once("spawn", () => registrar("arranque"));
    hijo.once("error", (error) => registrar("error-spawn", { errorCodigo: errorSeguro(error) }));
    hijo.once("close", (codigo, signal) => {
      registrar("cierre", { codigo, signal });
      done({ codigo, salida });
    });
  });
}
