#!/usr/bin/env node
// scripts/prueba-api-lectura.mjs — SDD-0720
//
// Prueba viva de la API de solo lectura de Hermes/Miguel. Lee del entorno:
//   DTD_API_BASE_URL (default https://dtdcargo.com/api/v1)
//   DTD_API_KEY      (nunca se imprime)
//   DTD_API_TOPE_MS  (default 15000)
//
// Verifica:
//   1. GET /me sin llave → 401
//   2. GET /me con llave → 200, rol viewer
//   3. GET /shipments?limit=1, /containers, /clients, /preorders, /reports → 200
//   4. POST /shipments con llave → 403 (solo lectura)
//   5. GET /admin con llave → 403 (sin administración)
//
// Códigos: 0 todo PASA · 1 alguna FALLA · 2 configuración inválida.

import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const BASE_POR_DEFECTO = "https://dtdcargo.com/api/v1";
const TOPE_POR_DEFECTO = 15_000;

export function sinSecreto(texto, secreto) {
  const s = String(texto);
  if (!secreto || secreto.length < 8) return s;
  return s.split(secreto).join("[llave oculta]");
}

export async function probarApi({
  baseUrl = process.env.DTD_API_BASE_URL || BASE_POR_DEFECTO,
  apiKey = (process.env.DTD_API_KEY ?? "").trim(),
  timeoutMs = Number.parseInt(process.env.DTD_API_TOPE_MS ?? "", 10) || TOPE_POR_DEFECTO,
  fetchImpl = fetch,
} = {}) {
  const base = String(baseUrl).trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base) || !apiKey) {
    return { ok: false, configuracion: true, resultados: [] };
  }

  const resultados = [];
  async function llamar(nombre, ruta, { metodo = "GET", conLlave = true, cuerpo } = {}) {
    const headers = { accept: "application/json" };
    if (conLlave) headers.authorization = `Bearer ${apiKey}`;
    if (cuerpo !== undefined) headers["content-type"] = "application/json";
    try {
      const res = await fetchImpl(`${base}${ruta}`, {
        method: metodo,
        headers,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
      const texto = await res.text();
      let json = null;
      try {
        json = texto ? JSON.parse(texto) : null;
      } catch {
        json = null;
      }
      resultados.push({ nombre, status: res.status, json, texto });
      return { status: res.status, json, texto, error: null };
    } catch (error) {
      resultados.push({ nombre, status: 0, json: null, texto: "", error });
      return { status: 0, json: null, texto: "", error };
    }
  }

  const sinLlave = await llamar("GET /me sin llave", "/me", { conLlave: false });
  const me = await llamar("GET /me con llave", "/me");
  const shipments = await llamar("GET /shipments", "/shipments?limit=1");
  const containers = await llamar("GET /containers", "/containers?limit=1");
  const clients = await llamar("GET /clients", "/clients?limit=1");
  const preorders = await llamar("GET /preorders", "/preorders?limit=1");
  const reports = await llamar("GET /reports", "/reports");
  const escritura = await llamar("POST /shipments", "/shipments", { metodo: "POST", cuerpo: {} });
  const admin = await llamar("GET /admin", "/admin");

  const listaOk = (r) =>
    r.status === 200 && r.json && Array.isArray(r.json.data) && r.json.pagination && typeof r.json.pagination === "object";

  const chequeos = [
    ["GET /me sin llave", "responde 401", sinLlave.status === 401],
    ["GET /me con llave", "responde 200 y rol viewer", me.status === 200 && me.json?.ok === true && me.json?.rol === "viewer"],
    ["GET /shipments", "responde 200 con data y pagination", listaOk(shipments)],
    ["GET /containers", "responde 200 con data y pagination", listaOk(containers)],
    ["GET /clients", "responde 200 con data y pagination", listaOk(clients)],
    ["GET /preorders", "responde 200 con data y pagination", listaOk(preorders)],
    ["GET /reports", "responde 200", reports.status === 200 && reports.json && typeof reports.json === "object"],
    ["POST /shipments", "responde 403 (solo lectura)", escritura.status === 403],
    ["GET /admin", "responde 403 (sin administración)", admin.status === 403],
  ];

  return {
    ok: chequeos.every(([, , pasa]) => pasa),
    configuracion: false,
    chequeos,
    resultados,
  };
}

function imprimir(resultado, apiKey) {
  const ocultar = (t) => sinSecreto(t, apiKey);
  if (resultado.configuracion) {
    console.log("FALLA — configuración inválida: define DTD_API_KEY y una DTD_API_BASE_URL http(s).");
    return;
  }
  for (const [nombre, detalle, pasa] of resultado.chequeos) {
    const r = resultado.resultados.find((x) => x.nombre === nombre);
    const status = r ? (r.error ? "sin respuesta" : String(r.status)) : "";
    console.log(`${pasa ? "PASA" : "FALLA"} — ${nombre} ${detalle}${status ? ` [${status}]` : ""}`);
    if (!pasa && r?.error) console.log(`       ${ocultar(r.error?.message ?? r.error)}`);
  }
  console.log(resultado.ok ? "RESULTADO: PASA" : "RESULTADO: FALLA");
}

async function main() {
  const apiKey = (process.env.DTD_API_KEY ?? "").trim();
  const resultado = await probarApi({ apiKey });
  imprimir(resultado, apiKey);
  return resultado.ok ? 0 : resultado.configuracion ? 2 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then((codigo) => {
    process.exitCode = codigo;
  });
}
