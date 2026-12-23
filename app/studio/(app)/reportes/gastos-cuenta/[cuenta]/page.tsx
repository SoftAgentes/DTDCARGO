import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarGastosPorCuenta } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosGastos } from "@/lib/studio/reports/contables/gastos";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";
import { GastosReporteView } from "../../_components/GastosReporteView";

export const metadata = { title: "Gastos por cuenta · Reportes" };
export const dynamic = "force-dynamic";

export default async function GastosReporteDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ cuenta: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const rawParams = await params;
  const clave = decodeURIComponent(String(rawParams.cuenta ?? "")).trim();
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosGastos(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes/gastos-cuenta"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Gastos por cuenta
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Gastos por cuenta · detalle
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/gastos-cuenta"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const filtrosDetalle = { ...filtros, cuenta: clave };
  const consulta = await consultarGastosPorCuenta(supabase, filtrosDetalle);

  return (
    <div style={{ maxWidth: 1360 }}>
      <GastosReporteView resultado={consulta.resultado} opciones={consulta.opciones} modo="detalle" />
    </div>
  );
}
