#!/usr/bin/env node
// scripts/provisionar-api-lectura.mjs — SDD-0720
//
// Crea (o rota) la cuenta de servicio de solo lectura de Hermes/Miguel en
// `public.api_keys` con api_role='viewer' y api_scopes de lectura. El token se genera
// aquí, se envía solo su SHA-256 a la base y se escribe en un archivo 0600
// fuera del repo. NUNCA imprime el token completo.
//
// Requisitos de entorno (no se guardan ni se imprimen):
//   SUPABASE_URL (o NEXT_PUBLIC_SUPABASE_URL)
//   SUPABASE_SERVICE_ROLE_KEY
//
// Uso:
//   node scripts/provisionar-api-lectura.mjs \
//     --nombre "Miguel – Supervisor" \
//     --salida /ruta/segura/miguel-api.env \
//     --url https://dtdcargo.com \
//     [--tenant <uuid>] [--scopes shipments:read,containers:read,...] \
//     [--rpm 60] [--rotar] [--en-seco]
//
// El archivo de salida contiene DTD_API_BASE_URL y DTD_API_KEY para el .env
// del perfil de Hermes o para el gestor de secretos. No se comparte por chat
// ni por correo.

import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";

export const SCOPES_PERMITIDOS = [
  "shipments:read",
  "containers:read",
  "clients:read",
  "preorders:read",
  "reports:read",
];

export const NOMBRE_POR_DEFECTO = "Miguel – Supervisor";
export const PREFIJO_LLAVE = "dtd_ro_";
export const RPM_POR_DEFECTO = 60;
export const RPM_MAXIMO = 600;

export function parseArgs(argv) {
  const out = {
    nombre: NOMBRE_POR_DEFECTO,
    salida: "",
    url: "https://dtdcargo.com",
    tenant: "",
    scopes: [...SCOPES_PERMITIDOS],
    rpm: RPM_POR_DEFECTO,
    rotar: false,
    enSeco: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const siguiente = () => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new Error(`Falta el valor de ${arg}`);
      i += 1;
      return v;
    };
    if (arg === "--nombre") out.nombre = siguiente().trim();
    else if (arg === "--salida" || arg === "--guardar-en") out.salida = siguiente();
    else if (arg === "--url") out.url = siguiente();
    else if (arg === "--tenant") out.tenant = siguiente().trim();
    else if (arg === "--scopes") out.scopes = siguiente().split(",").map((s) => s.trim()).filter(Boolean);
    else if (arg === "--rpm") out.rpm = Number.parseInt(siguiente(), 10);
    else if (arg === "--rotar") out.rotar = true;
    else if (arg === "--en-seco") out.enSeco = true;
    else if (arg === "--ayuda" || arg === "-h") out.ayuda = true;
    else throw new Error(`Argumento desconocido: ${arg}`);
  }
  return out;
}

export function validarPlan(plan, cwd = process.cwd()) {
  if (!plan.nombre || plan.nombre.length > 80) {
    throw new Error("El nombre es obligatorio y de máximo 80 caracteres.");
  }
  if (!plan.salida) {
    throw new Error("Falta --salida <archivo> (fuera del repo).");
  }
  const salidaAbs = resolve(cwd, plan.salida);
  const cwdAbs = resolve(cwd);
  const rel = relative(cwdAbs, salidaAbs);
  if (rel === "" || (!rel.startsWith("..") && !isAbsolute(rel))) {
    throw new Error("La salida no puede quedar dentro del repositorio: usa una ruta fuera del checkout.");
  }
  if (!Array.isArray(plan.scopes) || plan.scopes.length === 0) {
    throw new Error("Debes indicar al menos un scope de lectura.");
  }
  const invalidos = plan.scopes.filter((s) => !SCOPES_PERMITIDOS.includes(s));
  if (invalidos.length > 0) {
    throw new Error(`Scopes no permitidos: ${invalidos.join(", ")}`);
  }
  if (!Number.isInteger(plan.rpm) || plan.rpm < 1 || plan.rpm > RPM_MAXIMO) {
    throw new Error(`--rpm debe ser un entero entre 1 y ${RPM_MAXIMO}.`);
  }
  let url;
  try {
    url = new URL(plan.url);
  } catch {
    throw new Error("--url debe ser una URL http(s) válida.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("--url debe ser una URL http(s) sin usuario, query ni fragmento.");
  }
  if (plan.tenant && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(plan.tenant)) {
    throw new Error("--tenant debe ser un UUID.");
  }
  return { ...plan, salidaAbs, scopes: [...new Set(plan.scopes)], baseUrl: url.origin + url.pathname.replace(/\/+$/, "") };
}

export function generarLlave() {
  const token = `${PREFIJO_LLAVE}${randomBytes(24).toString("hex")}`;
  return {
    token,
    keyPrefix: token.slice(0, 16),
    keyHash: createHash("sha256").update(token, "utf8").digest("hex"),
  };
}

export function contenidoEnv({ baseUrl, token, nombre, fecha }) {
  return [
    `# Cuenta de servicio de solo lectura: ${nombre}`,
    `# Generado: ${fecha}. No compartir por chat ni por correo.`,
    `DTD_API_BASE_URL=${baseUrl}/api/v1`,
    `DTD_API_KEY=${token}`,
    "",
  ].join("\n");
}

function entornoSupabase(env = process.env) {
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) {
    throw new Error("Falta SUPABASE_URL (o NEXT_PUBLIC_SUPABASE_URL) y SUPABASE_SERVICE_ROLE_KEY en el entorno.");
  }
  return { url, key };
}

async function rest(url, key, ruta, init = {}, fetchImpl = fetch) {
  const res = await fetchImpl(`${url}/rest/v1/${ruta}`, {
    ...init,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      accept: "application/json",
      ...(init.headers ?? {}),
    },
  });
  const texto = await res.text();
  let cuerpo = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    cuerpo = texto;
  }
  if (!res.ok) {
    throw new Error(`PostgREST ${res.status}: ${typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)}`);
  }
  return cuerpo;
}

export async function ejecutar(plan, deps = {}) {
  const validado = validarPlan(plan, deps.cwd ?? process.cwd());
  if (plan.enSeco) {
    return { enSeco: true, plan: validado };
  }
  if (existsSync(validado.salidaAbs) && !plan.rotar) {
    throw new Error(`El archivo de salida ya existe: ${validado.salidaAbs}. Usa --rotar para reemplazar la llave.`);
  }
  const { url, key } = entornoSupabase(deps.env ?? process.env);
  const fetchImpl = deps.fetchImpl ?? fetch;

  let tenantId = validado.tenant;
  if (!tenantId) {
    const tenants = await rest(url, key, "tenants?select=id&limit=2", { method: "GET" }, fetchImpl);
    if (!Array.isArray(tenants) || tenants.length !== 1) {
      throw new Error("No se pudo resolver un único tenant; indica --tenant <uuid>.");
    }
    tenantId = String(tenants[0].id);
  }

  if (plan.rotar) {
    const filtro = `api_keys?tenant_id=eq.${tenantId}&name=eq.${encodeURIComponent(validado.nombre)}&revoked_at=is.null&select=id`;
    const previas = await rest(url, key, filtro, { method: "GET" }, fetchImpl);
    for (const fila of Array.isArray(previas) ? previas : []) {
      await rest(
        url,
        key,
        `api_keys?id=eq.${fila.id}`,
        {
          method: "PATCH",
          headers: { prefer: "return=minimal" },
          body: JSON.stringify({ revoked_at: new Date().toISOString() }),
        },
        fetchImpl,
      );
    }
  }

  const llave = generarLlave();
  const insertadas = await rest(
    url,
    key,
    "api_keys",
    {
      method: "POST",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({
        tenant_id: tenantId,
        name: validado.nombre,
        key_prefix: llave.keyPrefix,
        key_hash: llave.keyHash,
        api_role: "viewer",
        api_scopes: validado.scopes,
        api_rate_limit_per_minute: validado.rpm,
      }),
    },
    fetchImpl,
  );
  const fila = Array.isArray(insertadas) ? insertadas[0] : insertadas;

  const fecha = new Date().toISOString();
  mkdirSync(dirname(validado.salidaAbs), { recursive: true });
  writeFileSync(
    validado.salidaAbs,
    contenidoEnv({ baseUrl: validado.baseUrl, token: llave.token, nombre: validado.nombre, fecha }),
    { encoding: "utf8", mode: 0o600 },
  );
  try {
    chmodSync(validado.salidaAbs, 0o600);
  } catch {
    // Windows / sistemas sin permisos POSIX: el operador debe restringirlo a mano.
  }

  return {
    enSeco: false,
    id: fila?.id ?? null,
    tenantId,
    nombre: validado.nombre,
    prefijo: llave.keyPrefix,
    scopes: validado.scopes,
    rpm: validado.rpm,
    salida: validado.salidaAbs,
    baseUrl: `${validado.baseUrl}/api/v1`,
    rotadas: plan.rotar ? "sí" : "no",
  };
}

function ayuda() {
  return [
    "Provisiona la cuenta de servicio de solo lectura (SDD-0720).",
    "Uso: node scripts/provisionar-api-lectura.mjs --nombre \"Miguel – Supervisor\" \\",
    "       --salida <archivo fuera del repo> [--url https://dtdcargo.com] \\",
    "       [--tenant <uuid>] [--scopes ...] [--rpm 60] [--rotar] [--en-seco]",
    "Entorno: SUPABASE_URL (o NEXT_PUBLIC_SUPABASE_URL) y SUPABASE_SERVICE_ROLE_KEY.",
    "El token nunca se imprime; queda en el archivo de salida con permisos 0600.",
  ].join("\n");
}

async function main() {
  try {
    const plan = parseArgs(process.argv.slice(2));
    if (plan.ayuda) {
      console.log(ayuda());
      return 0;
    }
    const r = await ejecutar(plan);
    if (r.enSeco) {
      console.log(`EN SECO — cuenta «${r.plan.nombre}», ${r.plan.scopes.length} scopes, ${r.plan.rpm} rpm, salida ${r.plan.salidaAbs}, API ${r.plan.baseUrl}/api/v1`);
      return 0;
    }
    console.log(`Cuenta creada: id=${r.id} tenant=${r.tenantId} nombre=«${r.nombre}» prefijo=${r.prefijo} scopes=${r.scopes.join(",")} rpm=${r.rpm} rotadas=${r.rotadas}`);
    console.log(`Credenciales escritas en: ${r.salida} (0600). No se muestra el token.`);
    return 0;
  } catch (error) {
    console.error(`FALLA — ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then((codigo) => {
    process.exitCode = codigo;
  });
}
