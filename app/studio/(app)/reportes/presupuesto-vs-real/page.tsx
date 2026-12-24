import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarPresupuestoVsReal } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosPresupuesto, TITULO_PRESUPUESTO } from "@/lib/studio/reports/contables/presupuesto";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { PresupuestoVsRealView } from "./_components/PresupuestoVsRealView";

export const metadata = { title: "Presupuesto vs real — Reportes" };
export const dynamic = "force-dynamic";

export default async function PresupuestoVsRealPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosPresupuesto(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=presupuesto-vs-real"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          {TITULO_PRESUPUESTO}
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">
            {e}
          </Aviso>
        ))}
        <Link
          href="/studio/reportes/presupuesto-vs-real"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const resultado = await consultarPresupuestoVsReal(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <PresupuestoVsRealView resultado={resultado} />
    </div>
  );
}
