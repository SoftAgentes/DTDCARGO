/**
 * SDD-0720 · GET /api/v1/containers — contenedores de consolidación.
 * Solo lectura; requiere scope `containers:read`.
 */

import { createAdminClient } from "@/lib/db/admin";
import { rutaLectura, prohibidoEscritura } from "@/lib/studio/api-lectura/respond";
import { leerContenedores } from "@/lib/studio/api-lectura/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return rutaLectura(req, "containers:read", ({ auth, url }) =>
    leerContenedores(createAdminClient(), auth.tenantId, url),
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
