import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarAging } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosReporte } from "@/lib/studio/reports/contables/types";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { AgingView } from "./_components/AgingView";

export const metadata = { title: "Aging CxC y CxP · Reportes" };
export const dynamic = "force-dynamic";

export default async function AgingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;
  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosReporte(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link href="/studio/reportes?cat=mod&rep=aging" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>Aging CxC / CxP</h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link href="/studio/reportes/aging" className="studio-btn studio-btn-primary" style={{ alignSelf: "flex-start" }}>
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const consulta = await consultarAging(supabase, filtros);
  const ladoRaw = Array.isArray(raw.lado) ? raw.lado[0] : raw.lado;
  const ladoVisible = ladoRaw === "cxc" || ladoRaw === "cxp" ? ladoRaw : null;
  return (
    <div style={{ maxWidth: 1400 }}>
      <AgingView
        key={JSON.stringify(filtros)}
        resultado={consulta.resultado}
        opciones={consulta.opciones}
        ladoVisible={ladoVisible}
      />
    </div>
  );
}
