/**
 * SDD-0720 · GET /api/v1/me — identidad de la cuenta de servicio.
 *
 * Sirve como prueba de lectura: con la llave responde la cuenta, su rol y sus
 * scopes; sin llave responde 401. No devuelve datos de negocio ni PII.
 */

import { rutaAutenticada, prohibidoEscritura } from "@/lib/studio/api-lectura/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return rutaAutenticada(req, async ({ auth }) => ({
    ok: true,
    cuenta: auth.accountName,
    rol: auth.role,
    scopes: auth.scopes,
    api: "lectura",
  }));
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
