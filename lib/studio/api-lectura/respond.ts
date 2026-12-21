/**
 * SDD-0720 · Respuestas HTTP y envoltorio de las rutas de lectura.
 *
 * Todas las rutas `/api/v1/*` entran por `rutaLectura`: autentica la llave,
 * exige el scope pedido y solo entonces ejecuta la consulta. Los métodos de
 * escritura no existen: devuelven 403 con `prohibidoEscritura()`.
 */

import { NextResponse } from "next/server";
import { apiError } from "@/lib/http/api-error";
import { autenticarSolicitud, cabecerasRate } from "./auth";
import type { ApiAuthContext, ApiRateInfo, ApiScope } from "./types";

const CABECERAS_BASE: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

export function jsonApi(
  body: unknown,
  status = 200,
  rate?: ApiRateInfo,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      ...CABECERAS_BASE,
      ...(rate ? cabecerasRate(rate) : {}),
      ...headers,
    },
  });
}

export function errorApi(
  error: string,
  status: number,
  rate?: ApiRateInfo,
  headers?: Record<string, string>,
): NextResponse {
  return jsonApi({ error }, status, rate, headers);
}

/** Error de negocio de una consulta (parámetro inválido, recurso ausente). */
export class ErrorConsulta extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ErrorConsulta";
  }
}

/** Cualquier intento de escribir en la API de lectura. */
export function prohibidoEscritura(): NextResponse {
  return errorApi("Esta API es de solo lectura: solo admite GET.", 403, undefined, {
    Allow: "GET",
  });
}

export function metodoNoPermitido(): NextResponse {
  return errorApi("Método no permitido.", 405, undefined, { Allow: "GET" });
}

export interface ContextoLectura {
  req: Request;
  url: URL;
  auth: ApiAuthContext;
  rate: ApiRateInfo;
}

async function ejecutarAutenticada(
  req: Request,
  scope: ApiScope | null,
  leer: (ctx: ContextoLectura) => Promise<unknown>,
): Promise<NextResponse> {
  const auth = await autenticarSolicitud(req);
  if (!auth.ok) return errorApi(auth.error, auth.status, undefined, auth.headers);

  if (scope && !auth.context.scopes.includes(scope)) {
    return errorApi("La cuenta no tiene permiso para este recurso.", 403, auth.rate);
  }

  const url = new URL(req.url);
  try {
    const body = await leer({
      req,
      url,
      auth: auth.context,
      rate: auth.rate,
    });
    return jsonApi(body, 200, auth.rate);
  } catch (error) {
    if (error instanceof ErrorConsulta) {
      return errorApi(error.message, error.status, auth.rate);
    }
    const respuesta = apiError("No se pudo completar la lectura.", error, 500, "api-lectura");
    for (const [nombre, valor] of Object.entries(cabecerasRate(auth.rate))) {
      respuesta.headers.set(nombre, valor);
    }
    respuesta.headers.set("Cache-Control", "no-store");
    return respuesta;
  }
}

/** Ruta autenticada sin scope fijo (p. ej. `/api/v1/me`). */
export async function rutaAutenticada(
  req: Request,
  leer: (ctx: ContextoLectura) => Promise<unknown>,
): Promise<NextResponse> {
  return ejecutarAutenticada(req, null, leer);
}

/**
 * Ejecuta una lectura autenticada. `leer` devuelve el cuerpo JSON (objeto o
 * arreglo) o lanza `ErrorConsulta` para 400/404.
 */
export async function rutaLectura(
  req: Request,
  scope: ApiScope,
  leer: (ctx: ContextoLectura) => Promise<unknown>,
): Promise<NextResponse> {
  return ejecutarAutenticada(req, scope, leer);
}
