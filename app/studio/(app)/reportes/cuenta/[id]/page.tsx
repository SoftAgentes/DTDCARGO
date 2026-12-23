import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarCuentaReporte } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import {
  parseFiltrosCuenta,
  queryFiltrosCuenta,
} from "@/lib/studio/reports/contables/estados";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";
import { CuentaMovimientosView } from "./_components/CuentaMovimientosView";

export const metadata = { title: "Mayor de la cuenta · Reportes" };
export const dynamic = "force-dynamic";

function volverSeguro(raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || typeof v !== "string") return null;
  if (!v.startsWith("/studio/reportes/")) return null;
  return v;
}

export default async function CuentaReportePage({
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
  const cuentaId = decodeURIComponent(id);
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosCuenta(raw, cuentaId, fechaCaracas());
  const volverReporte =
    volverSeguro(raw.volver) ?? "/studio/reportes?cat=mod&rep=estado-resultados";

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href={volverReporte} className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← Volver al reporte
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Mayor de la cuenta
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
      </div>
    );
  }

  const detalle = await consultarCuentaReporte(supabase, filtros);

  if (!detalle) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href={volverReporte} className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← Volver al reporte
        </Link>
        <Aviso tono="atencion" titulo="Cuenta no disponible">
          La cuenta no existe, no pertenece a tu empresa o no está en el plan de cuentas.
        </Aviso>
      </div>
    );
  }

  // El asiento debe volver a esta página de cuenta (con sus filtros), no
  // saltársela; el botón «Volver al reporte» sí apunta al reporte de origen.
  const volverAsiento = `/studio/reportes/cuenta/${encodeURIComponent(detalle.cuenta.id)}?${queryFiltrosCuenta(filtros)}`;

  return (
    <CuentaMovimientosView
      detalle={detalle}
      filtros={filtros}
      volverReporte={volverReporte}
      volverAsiento={volverAsiento}
    />
  );
}
