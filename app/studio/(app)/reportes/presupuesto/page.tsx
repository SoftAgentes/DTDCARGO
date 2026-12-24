import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView, moduleEditDenial } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarPresupuestoCaptura } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { primerDiaDeMes } from "@/lib/studio/reports/contables/presupuesto";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { PresupuestoCapturaClient } from "./_components/PresupuestoCapturaClient";

export const metadata = { title: "Captura de presupuesto — Reportes" };
export const dynamic = "force-dynamic";

export default async function PresupuestoCapturaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const edicion = await moduleEditDenial(supabase, "accounting");
  if (edicion) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=presupuesto-vs-real"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <Aviso tono="error" titulo="Sin permiso para editar el presupuesto">
          {edicion}
        </Aviso>
      </div>
    );
  }

  const raw = await searchParams;
  const hoy = fechaCaracas();
  const single = (k: string): string | undefined => {
    const v = raw[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const versionRaw = single("version");
  const mesRaw = single("mes");
  const mesNormalizado = mesRaw ? primerDiaDeMes(mesRaw) : null;
  const mesInicial = mesNormalizado ? mesNormalizado.slice(0, 7) : hoy.slice(0, 7);

  const insumos = await consultarPresupuestoCaptura(supabase);

  return (
    <div style={{ maxWidth: 1280 }}>
      <PresupuestoCapturaClient
        cuentas={insumos.cuentas}
        lineas={insumos.lineas}
        versiones={insumos.versiones}
        migracionPendiente={insumos.migracionPendiente}
        versionInicial={versionRaw?.trim() || null}
        mesInicial={mesInicial}
        hoy={hoy}
      />
    </div>
  );
}
