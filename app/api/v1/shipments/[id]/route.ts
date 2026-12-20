/**
 * SDD-0720 · GET /api/v1/shipments/:id — detalle y eventos del embarque.
 * Solo lectura; requiere scope `shipments:read`.
 */

import { createAdminClient } from "@/lib/db/admin";
import { rutaLectura, prohibidoEscritura } from "@/lib/studio/api-lectura/respond";
import { leerEmbarque } from "@/lib/studio/api-lectura/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return rutaLectura(req, "shipments:read", ({ auth }) =>
    leerEmbarque(createAdminClient(), auth.tenantId, id),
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
