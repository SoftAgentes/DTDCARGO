import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarSaldosPorProveedor } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosSaldos } from "@/lib/studio/reports/contables/saldos";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";
import { SaldosReporteView } from "../../_components/SaldosReporteView";

export const metadata = { title: "Saldos por proveedor — detalle — Reportes" };
export const dynamic = "force-dynamic";

export default async function SaldosProveedorDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ proveedor: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const rawParams = await params;
  const clave = decodeURIComponent(String(rawParams.proveedor ?? "")).trim();
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosSaldos(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes/saldos-proveedor"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Saldos por proveedor
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Saldos por proveedor — detalle
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/saldos-proveedor"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el corte de hoy
        </Link>
      </div>
    );
  }

  const filtrosDetalle = { ...filtros, proveedor: clave };
  const consulta = await consultarSaldosPorProveedor(supabase, filtrosDetalle);

  return (
    <div style={{ maxWidth: 1360 }}>
      <SaldosReporteView
        resultado={consulta.resultado}
        opciones={consulta.opciones}
        modo="detalle"
        grupoKey={clave}
      />
    </div>
  );
}
