import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarAging } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import {
  parseFiltrosReporte,
  recortarAging,
  TRAMOS_AGING,
  type TramoAging,
} from "@/lib/studio/reports/contables/types";
import { SinPermisoReportes } from "../../../_components/SinPermisoReportes";
import { AgingDetalleView } from "./_components/AgingDetalleView";

export const metadata = { title: "Detalle Aging · Reportes" };
export const dynamic = "force-dynamic";

function asTramo(raw: string | string[] | undefined): TramoAging | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return TRAMOS_AGING.some((t) => t.id === v) ? (v as TramoAging) : null;
}

export default async function AgingDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ lado: string; grupo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;
  const { lado, grupo: grupoRaw } = await params;
  if (lado !== "cxc" && lado !== "cxp") notFound();
  const grupoKey = decodeURIComponent(grupoRaw);
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosReporte(raw, fechaCaracas());
  const tramo = asTramo(raw.tramo);

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href="/studio/reportes/aging" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← Aging CxC / CxP
        </Link>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
      </div>
    );
  }

  const consulta = await consultarAging(supabase, filtros);
  const ladoResumen = lado === "cxc" ? consulta.resultado.cxc : consulta.resultado.cxp;
  const grupo = ladoResumen.grupos.find((g) => g.key === grupoKey);
  if (!grupo) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href="/studio/reportes/aging" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← Aging CxC / CxP
        </Link>
        <Aviso tono="atencion" titulo="Grupo sin saldo a la fecha de corte">
          No hay documentos con saldo para ese cliente/proveedor en los filtros elegidos. Prueba otro
          rango de fechas o limpia el filtro de contenedor/cliente.
        </Aviso>
      </div>
    );
  }

  const recortados = recortarAging(ladoResumen, { grupo: grupo.key, tramo });
  const recortado = recortados[0] ?? grupo;
  return (
    <div style={{ maxWidth: 1480 }}>
      <AgingDetalleView
        key={`${lado}-${grupoKey}-${JSON.stringify(filtros)}-${tramo ?? ""}`}
        ladoResumen={ladoResumen}
        grupo={grupo}
        docs={recortado.documentos}
        tramo={tramo}
        resultado={consulta.resultado}
        opciones={consulta.opciones}
      />
    </div>
  );
}
