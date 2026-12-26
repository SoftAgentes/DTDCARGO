/**
 * Centro de Reportes Memorizados (SDD-0761 + integración SDD-0760).
 *
 * Server component con la misma puerta que el módulo Reportes
 * (`requireModuleView("reports")`). El catálogo de reportes es el REAL:
 * `listarReportes` de `lib/studio/reportes/catalogo-reportes.ts`, filtrado con
 * su `puedeVerReporte` (módulo reports + lectura de dinero fail-closed).
 */

import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";
import { getStudioAccess, requireModuleView } from "@/lib/studio/rbac-guard";
import { canAccessModule, canEditModule } from "@/lib/studio/rbac";
import { esReporteDefValido } from "@/lib/studio/busqueda/contrato-catalogo";
import {
  listarReportes,
  puedeVerReporte,
  type AccesoReportes,
} from "@/lib/studio/reportes/catalogo-reportes";
import { ReportesMemorizadosClient } from "./_components/ReportesMemorizadosClient";

export const metadata = { title: "Reportes memorizados" };
export const dynamic = "force-dynamic";

export default async function ReportesMemorizadosPage() {
  await requireModuleView("reports");
  const supabase = await createClient();
  const acceso = await getStudioAccess(supabase);
  if (!acceso.userId || !acceso.tenantId) redirect("/studio/dashboard");

  let crudos: ReturnType<typeof listarReportes> = [];
  try {
    crudos = listarReportes();
  } catch {
    crudos = [];
  }
  const catalogoConectado = crudos.length > 0;
  // Regla exacta del catálogo real (fail-closed): ver reports y, como todos
  // los reportes exigen `reports.lectura-dinero`, rol Contabilidad/Administración.
  const accesoReportes: AccesoReportes = {
    moduloReports: canAccessModule(acceso.role, "reports", acceso.overrides, acceso.grants),
    leeDinero: acceso.role === "accounting" || acceso.role === "admin",
  };
  const reportes = crudos
    .filter(esReporteDefValido)
    .filter((r) => puedeVerReporte(r, accesoReportes));
  const puedeVerReportes = accesoReportes.moduloReports && accesoReportes.leeDinero;
  const puedeEditar =
    puedeVerReportes && canEditModule(acceso.role, "reports", acceso.overrides, acceso.grants);

  // Nombre visible para el historial (nunca el UUID crudo de la sesión).
  const { data: perfil } = await supabase
    .from("user_profiles")
    .select("first_name, last_name")
    .eq("user_id", acceso.userId)
    .maybeSingle<{ first_name: string | null; last_name: string | null }>();
  const nombrePerfil = [perfil?.first_name, perfil?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  const { data: authData } = await supabase.auth.getUser();
  const correo = authData.user?.email ?? "";
  const autorNombre =
    nombrePerfil || (correo ? correo.split("@")[0] : "") || "Usuario";

  return (
    <ReportesMemorizadosClient
      actor={{
        usuarioId: acceso.userId,
        tenantId: acceso.tenantId,
        autorNombre,
        puedeVerReportes,
        puedeEditar,
      }}
      reportes={reportes}
      catalogoConectado={catalogoConectado}
    />
  );
}
