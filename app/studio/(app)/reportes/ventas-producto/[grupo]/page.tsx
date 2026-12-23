import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarVentasPorProducto } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosVentas } from "@/lib/studio/reports/contables/ventas";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";
import { VentasProductoView } from "../_components/VentasProductoView";

export const metadata = { title: "Ventas por producto · Reportes" };
export const dynamic = "force-dynamic";

export default async function VentasProductoDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ grupo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const rawParams = await params;
  const clave = decodeURIComponent(String(rawParams.grupo ?? "")).trim();
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosVentas(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes/ventas-producto"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Ventas por producto
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Ventas por producto · detalle
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/ventas-producto"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const filtrosDetalle = filtros;
  const consulta = await consultarVentasPorProducto(supabase, filtrosDetalle);

  return (
    <div style={{ maxWidth: 1360 }}>
      <VentasProductoView resultado={consulta.resultado} opciones={consulta.opciones} modo="detalle" grupoKey={clave} />
    </div>
  );
}
