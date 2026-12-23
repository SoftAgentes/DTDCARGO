import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarPylContenedores } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosReporte } from "@/lib/studio/reports/contables/types";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";
import { PlContenedorDetalleView } from "./_components/PlContenedorDetalleView";

export const metadata = { title: "Detalle P&L por contenedor · Reportes" };
export const dynamic = "force-dynamic";

export default async function PlContenedorDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;
  const { id } = await params;
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosReporte(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href="/studio/reportes/pl-contenedor" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← P&amp;L por contenedor
        </Link>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link href={`/studio/reportes/pl-contenedor/${encodeURIComponent(id)}`} className="studio-btn studio-btn-primary" style={{ alignSelf: "flex-start" }}>
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const filtrosDetalle = { ...filtros, contenedor: id };
  const consulta = await consultarPylContenedores(supabase, filtrosDetalle);
  const contenedor = consulta.resultado.contenedores.find((c) => c.id === id);

  if (!contenedor) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href="/studio/reportes/pl-contenedor" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← P&amp;L por contenedor
        </Link>
        <Aviso tono="atencion" titulo="Contenedor no disponible">
          El contenedor no existe, está borrado o no pertenece a tu empresa.
        </Aviso>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1480 }}>
      <PlContenedorDetalleView
        key={`${id}-${JSON.stringify(filtrosDetalle)}`}
        contenedor={contenedor}
        resultado={consulta.resultado}
        opciones={consulta.opciones}
      />
    </div>
  );
}
