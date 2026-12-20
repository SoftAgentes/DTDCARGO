/**
 * SDD-0720 · GET /api/v1/preorders — pre-órdenes (borradores) del tenant.
 *
 * Expone identidad y vínculo al embarque, SIN montos, moneda ni pagos: la
 * facturación queda fuera del alcance de esta cuenta. Requiere
 * `preorders:read`.
 */

import { createAdminClient } from "@/lib/db/admin";
import { rutaLectura, prohibidoEscritura } from "@/lib/studio/api-lectura/respond";
import { leerPreordenes } from "@/lib/studio/api-lectura/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return rutaLectura(req, "preorders:read", ({ auth, url }) =>
    leerPreordenes(createAdminClient(), auth.tenantId, url),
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
