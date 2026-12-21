/**
 * SDD-0720 · GET /api/v1/shipments — embarques vivos del tenant.
 * Solo lectura; requiere scope `shipments:read`.
 */

import { createAdminClient } from "@/lib/db/admin";
import { rutaLectura, prohibidoEscritura } from "@/lib/studio/api-lectura/respond";
import { leerEmbarques } from "@/lib/studio/api-lectura/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return rutaLectura(req, "shipments:read", ({ auth, url }) =>
    leerEmbarques(createAdminClient(), auth.tenantId, url),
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
