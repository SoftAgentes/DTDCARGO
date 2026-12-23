import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarBalanceGeneral } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosBalance } from "@/lib/studio/reports/contables/estados";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { BalanceGeneralView } from "./_components/BalanceGeneralView";

export const metadata = { title: "Balance general · Reportes" };
export const dynamic = "force-dynamic";

export default async function BalanceGeneralPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosBalance(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=balance-general"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Balance general a una fecha
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link
          href="/studio/reportes/balance-general"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el corte de hoy
        </Link>
      </div>
    );
  }

  const resultado = await consultarBalanceGeneral(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <BalanceGeneralView resultado={resultado} />
    </div>
  );
}
