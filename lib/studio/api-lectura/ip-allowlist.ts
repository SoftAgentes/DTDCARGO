/**
 * SDD-0720 · Allowlist de IP opcional para la API de lectura.
 *
 * `DTD_API_ALLOWED_IPS` (vacía/ausente = sin filtro) acepta IPs exactas o CIDR
 * separadas por coma/espacio: IPv4 (`1.2.3.4`, `1.2.3.0/24`) e IPv6
 * (`2001:db8::1`, `2001:db8::/32`).
 *
 * La IP del cliente sale de `resolveRequestIp` (lib/http/request-ip), que
 * confía en `REQUEST_IP_HEADER` (el header que el proxy pisa en cada request;
 * en producción hoy es `cf-connecting-ip`). Si la allowlist está configurada y
 * no hay un header de proxy confiable, falla cerrado: nunca usa
 * `x-forwarded-for` crudo para autorizar.
 */

import { resolveRequestIp } from "@/lib/http/request-ip";
import type { EnvSource } from "@/lib/runtime/app-env";

export interface ReglaIp {
  version: 4 | 6;
  red: bigint;
  prefijo: number;
}

function parseIpv4(texto: string): bigint | null {
  const partes = texto.split(".");
  if (partes.length !== 4) return null;
  let valor = 0n;
  for (const parte of partes) {
    if (!/^\d{1,3}$/.test(parte)) return null;
    const n = Number.parseInt(parte, 10);
    if (n < 0 || n > 255) return null;
    valor = (valor << 8n) | BigInt(n);
  }
  return valor;
}

function parseIpv6(texto: string): bigint | null {
  let s = texto.split("%")[0].trim().toLowerCase();
  if (!s.includes(":")) return null;

  if (s.includes(".")) {
    const idx = s.lastIndexOf(":");
    if (idx < 0) return null;
    const v4 = parseIpv4(s.slice(idx + 1));
    if (v4 === null) return null;
    const alto = ((v4 >> 16n) & 0xffffn).toString(16);
    const bajo = (v4 & 0xffffn).toString(16);
    s = `${s.slice(0, idx + 1)}${alto}:${bajo}`;
  }

  const mitades = s.split("::");
  if (mitades.length > 2) return null;
  const izquierda = mitades[0] ? mitades[0].split(":") : [];
  const derecha = mitades.length === 2 && mitades[1] ? mitades[1].split(":") : [];
  const gruposCrudos = [...izquierda, ...derecha];
  if (gruposCrudos.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;

  let grupos: number[];
  if (mitades.length === 2) {
    const faltan = 8 - gruposCrudos.length;
    if (faltan < 1) return null;
    grupos = [
      ...izquierda.map((g) => Number.parseInt(g, 16)),
      ...Array<number>(faltan).fill(0),
      ...derecha.map((g) => Number.parseInt(g, 16)),
    ];
  } else {
    if (gruposCrudos.length !== 8) return null;
    grupos = gruposCrudos.map((g) => Number.parseInt(g, 16));
  }

  let valor = 0n;
  for (const g of grupos) valor = (valor << 16n) | BigInt(g);
  return valor;
}

export function normalizarIp(raw: string): { version: 4 | 6; valor: bigint } | null {
  const s = raw.trim();
  if (!s) return null;
  const mapeada = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(s);
  if (mapeada) {
    const v4 = parseIpv4(mapeada[1]);
    return v4 === null ? null : { version: 4, valor: v4 };
  }
  const v4 = parseIpv4(s);
  if (v4 !== null) return { version: 4, valor: v4 };
  const v6 = parseIpv6(s);
  if (v6 !== null) return { version: 6, valor: v6 };
  return null;
}

export function parsearReglas(raw: string | null | undefined): ReglaIp[] {
  if (!raw) return [];
  const reglas: ReglaIp[] = [];
  for (const token of raw.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean)) {
    const [ipTexto, prefijoTexto, extra] = token.split("/");
    if (extra !== undefined || !ipTexto) continue;
    const ip = normalizarIp(ipTexto);
    if (!ip) continue;
    const maximo = ip.version === 4 ? 32 : 128;
    let prefijo = maximo;
    if (prefijoTexto !== undefined) {
      if (!/^\d{1,3}$/.test(prefijoTexto)) continue;
      prefijo = Number.parseInt(prefijoTexto, 10);
      if (prefijo < 0 || prefijo > maximo) continue;
    }
    const hostBits = BigInt(maximo - prefijo);
    const red = prefijo === 0 ? 0n : (ip.valor >> hostBits) << hostBits;
    reglas.push({ version: ip.version, red, prefijo });
  }
  return reglas;
}

export function ipEnRegla(ipRaw: string, regla: ReglaIp): boolean {
  const ip = normalizarIp(ipRaw);
  if (!ip || ip.version !== regla.version) return false;
  const maximo = regla.version === 4 ? 32 : 128;
  if (regla.prefijo === 0) return true;
  const shift = BigInt(maximo - regla.prefijo);
  return (ip.valor >> shift) === (regla.red >> shift);
}

export type EstadoOrigen = "permitido" | "denegado" | "mal_configurado";

/**
 * Evalúa si el origen de la request está permitido. Sin `DTD_API_ALLOWED_IPS`
 * devuelve `permitido` (el control sigue siendo la llave). Configurada, exige
 * un header de proxy confiable (`REQUEST_IP_HEADER` distinto de x-forwarded-for)
 * y al menos una regla válida; cualquier duda deniega o falla cerrado.
 */
export function evaluarOrigen(
  headers: Headers,
  env: EnvSource = process.env,
): EstadoOrigen {
  const raw = env.DTD_API_ALLOWED_IPS?.trim();
  if (!raw) return "permitido";

  const trust = (env.REQUEST_IP_HEADER ?? "").trim().toLowerCase();
  if (!trust || trust === "x-forwarded-for") return "mal_configurado";

  const reglas = parsearReglas(raw);
  if (reglas.length === 0) return "mal_configurado";

  const ip = resolveRequestIp(headers, env);
  if (!ip || ip === "unknown") return "denegado";
  return reglas.some((r) => ipEnRegla(ip, r)) ? "permitido" : "denegado";
}
