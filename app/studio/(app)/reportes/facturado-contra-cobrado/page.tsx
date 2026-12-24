import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarFacturadoContraCobrado } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosPeriodo } from "@/lib/studio/reports/contables/estados";
import { TITULO_FACTURADO_CONTRA_COBRADO } from "@/lib/studio/reports/contables/facturado";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { FacturadoContraCobradoView } from "./_components/FacturadoContraCobradoView";

export const metadata = { title: "Facturado contra cobrado · Reportes" };
export const dynamic = "force-dynamic";

export default async function FacturadoContraCobradoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosPeriodo(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=facturado-contra-cobrado"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          {TITULO_FACTURADO_CONTRA_COBRADO}
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/facturado-contra-cobrado"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const resultado = await consultarFacturadoContraCobrado(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <FacturadoContraCobradoView resultado={resultado} />
    </div>
  );
}
