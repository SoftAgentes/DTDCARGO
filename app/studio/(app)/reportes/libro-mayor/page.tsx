import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarLibroMayor } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosLibroMayor } from "@/lib/studio/reports/contables/libros";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { LibroMayorView } from "./_components/LibroMayorView";

export const metadata = { title: "Libro mayor por cuenta · Reportes" };
export const dynamic = "force-dynamic";

export default async function LibroMayorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  if (denegacion) return <SinPermisoReportes mensaje={denegacion} />;

  const raw = await searchParams;
  const { filtros, errores } = parseFiltrosLibroMayor(raw, fechaCaracas());

  if (errores.length > 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=libro-mayor"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>
          Libro mayor por cuenta
        </h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">
            {e}
          </Aviso>
        ))}
        <Link
          href="/studio/reportes/libro-mayor"
          className="studio-btn studio-btn-primary"
          style={{ alignSelf: "flex-start" }}
        >
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const consulta = await consultarLibroMayor(supabase, filtros);

  return (
    <div style={{ maxWidth: 1360 }}>
      <LibroMayorView
        resultado={consulta.reporte}
        opciones={consulta.opciones}
        filtros={filtros}
      />
    </div>
  );
}
