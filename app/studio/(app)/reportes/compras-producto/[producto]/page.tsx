import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarComprasPorProducto } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosCompras } from "@/lib/studio/reports/contables/compras";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";
import { ComprasReporteView } from "../../_components/ComprasReporteView";

export const metadata = { title: "Compras por producto · Reportes" };
export const dynamic = "force-dynamic";

function decodificar(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

export default async function ComprasProductoDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ producto: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const rawParams = await params;
  const clave = decodificar(String(rawParams.producto ?? "")).trim();
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosCompras(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes/compras-producto"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Compras por producto
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Compras por producto / servicio · detalle
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/compras-producto"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const filtrosDetalle = { ...filtros, producto: clave };
  const consulta = await consultarComprasPorProducto(supabase, filtrosDetalle);

  return (
    <div style={{ maxWidth: 1360 }}>
      <ComprasReporteView resultado={consulta.resultado} opciones={consulta.opciones} modo="detalle" />
    </div>
  );
}
