import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarGastosPorProveedor } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosGastos } from "@/lib/studio/reports/contables/gastos";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { GastosReporteView } from "../_components/GastosReporteView";

export const metadata = { title: "Gastos por proveedor · Reportes" };
export const dynamic = "force-dynamic";

export default async function GastosReportePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosGastos(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=gastos-proveedor"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Gastos por proveedor
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/gastos-proveedor"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const consulta = await consultarGastosPorProveedor(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <GastosReporteView resultado={consulta.resultado} opciones={consulta.opciones} />
    </div>
  );
}
