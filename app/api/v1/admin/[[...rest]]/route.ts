/**
 * SDD-0720 · /api/v1/admin/** — siempre denegado para la cuenta de lectura.
 *
 * La cuenta de Miguel no administra usuarios, configuración ni permisos. La
 * ruta existe para responder 403 (y no un 404 ambiguo) cuando la llave de
 * solo lectura intenta entrar a administración. Sin llave válida responde 401.
 */

import {
  ErrorConsulta,
  rutaAutenticada,
  prohibidoEscritura,
} from "@/lib/studio/api-lectura/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DENEGADO = "La cuenta de solo lectura no tiene acceso a administración.";

export async function GET(req: Request) {
  return rutaAutenticada(req, async () => {
    throw new ErrorConsulta(403, DENEGADO);
  });
}

export function POST() {
  return prohibidoEscritura();
}

export function PUT() {
  return prohibidoEscritura();
}

export function PATCH() {
  return prohibidoEscritura();
}

export function DELETE() {
  return prohibidoEscritura();
}
