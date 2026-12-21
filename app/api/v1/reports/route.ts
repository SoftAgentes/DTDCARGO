/**
 * SDD-0720 · GET /api/v1/reports — resumen operativo del tenant.
 *
 * Conteos de embarques (por estado y servicio), contenedores, clientes y
 * pre-órdenes. Sin importes, cobros, asientos ni nómina. Requiere
 * `reports:read`.
 */

import { createAdminClient } from "@/lib/db/admin";
import { rutaLectura, prohibidoEscritura } from "@/lib/studio/api-lectura/respond";
import { leerResumenOperativo } from "@/lib/studio/api-lectura/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return rutaLectura(req, "reports:read", ({ auth }) =>
    leerResumenOperativo(createAdminClient(), auth.tenantId),
  );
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
