import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarConciliacionBancaria } from "@/lib/studio/reports/contables/queries-conciliacion";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import {
  parseFiltrosConciliacion,
  TITULO_CONCILIACION,
} from "@/lib/studio/reports/contables/conciliacion";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { ConciliacionBancariaView } from "./_components/ConciliacionBancariaView";

export const metadata = { title: "Conciliación bancaria · Reportes" };
export const dynamic = "force-dynamic";

export default async function ConciliacionBancariaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosConciliacion(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=conciliacion-bancaria"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          {TITULO_CONCILIACION}
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">
            {e}
          </Aviso>
        ))}
        <Link
          href="/studio/reportes/conciliacion-bancaria"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const consulta = await consultarConciliacionBancaria(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <ConciliacionBancariaView
        resultado={consulta.reporte}
        opciones={consulta.opciones}
        filtros={filtros}
      />
    </div>
  );
}
