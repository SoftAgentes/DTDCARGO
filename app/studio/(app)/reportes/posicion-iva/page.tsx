import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarPosicionIva } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import {
  parseFiltrosPosicionIva,
  TITULO_POSICION_IVA,
} from "@/lib/studio/reports/contables/iva";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { PosicionIvaView } from "./_components/PosicionIvaView";

export const metadata = { title: "Posición IVA · Reportes" };
export const dynamic = "force-dynamic";

export default async function PosicionIvaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosPosicionIva(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=posicion-iva"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          {TITULO_POSICION_IVA}
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/posicion-iva"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const resultado = await consultarPosicionIva(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <PosicionIvaView resultado={resultado} />
    </div>
  );
}
