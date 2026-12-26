/**
 * Gate RBAC del módulo Reportes (SDD-0085).
 * Reportes financieros → solo accounting (+admin). Cubre todo el subtree.
 *
 * SDD-0760: además monta el chrome común (volver al Centro de Reportes,
 * metodología bajo demanda, aviso de reporte desactualizado y registro de
 * recientes por usuario). El catálogo que recibe el chrome ya viene filtrado
 * por el permiso vigente.
 */
import { createClient } from "@/lib/db/server";
import { canAccessModule } from "@/lib/studio/rbac";
import { getStudioAccess, requireModuleView } from "@/lib/studio/rbac-guard";
import { listarReportesVisibles } from "@/lib/studio/reportes/catalogo-reportes";
import { ChromeReportes } from "./_components/ChromeReportes";

export default async function ModuleGateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const access = await getStudioAccess(supabase);
  const visibles = listarReportesVisibles({
    moduloReports: canAccessModule(access.role, "reports", access.overrides, access.grants),
    leeDinero: access.role === "accounting" || access.role === "admin",
  });
  return (
    <>
      <ChromeReportes usuarioId={access.userId} reportes={visibles} />
      {children}
    </>
  );
}
