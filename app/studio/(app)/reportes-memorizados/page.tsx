/**
 * Centro de Reportes Memorizados (SDD-0761).
 *
 * Server component con la misma puerta que el módulo Reportes
 * (`requireModuleView("reports")`). El catálogo de reportes se inyecta por
 * contrato desde `lib/studio/busqueda/contrato-catalogo.ts`; el punto de
 * integración con el constructor del catálogo está documentado en la spec y
 * abajo en `PROVEEDOR` (mientras no exista el archivo del catálogo se usa el
 * proveedor vacío y la UI lo explica).
 */

import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";
import { getStudioAccess, requireModuleView } from "@/lib/studio/rbac-guard";
import { canAccessModule, canEditModule } from "@/lib/studio/rbac";
import { CATALOGO_VACIO, esReporteDefValido } from "@/lib/studio/busqueda/contrato-catalogo";
import { permisoVerReporte } from "@/lib/studio/busqueda/indice";
import { ReportesMemorizadosClient } from "./_components/ReportesMemorizadosClient";

export const metadata = { title: "Reportes memorizados" };
export const dynamic = "force-dynamic";

export default async function ReportesMemorizadosPage() {
  await requireModuleView("reports");
  const supabase = await createClient();
  const acceso = await getStudioAccess(supabase);
  if (!acceso.userId || !acceso.tenantId) redirect("/studio/dashboard");

  const proveedor = CATALOGO_VACIO; // Punto de integración: `{ listarReportes }` del catálogo real.
  let crudos: ReturnType<typeof proveedor.listarReportes> = [];
  try {
    crudos = proveedor.listarReportes();
  } catch {
    crudos = [];
  }
  const catalogoConectado = crudos.length > 0;
  const reportes = crudos
    .filter(esReporteDefValido)
    .filter((r) => permisoVerReporte(acceso, r));
  const puedeVerReportes = canAccessModule(acceso.role, "reports", acceso.overrides, acceso.grants);
  const puedeEditar = canEditModule(acceso.role, "reports", acceso.overrides, acceso.grants);

  return (
    <ReportesMemorizadosClient
      actor={{
        usuarioId: acceso.userId,
        tenantId: acceso.tenantId,
        autorNombre: acceso.userId,
        puedeVerReportes,
        puedeEditar,
      }}
      reportes={reportes}
      catalogoConectado={catalogoConectado}
    />
  );
}
