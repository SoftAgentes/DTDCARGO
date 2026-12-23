import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { consultarPylContenedores } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { parseFiltrosReporte } from "@/lib/studio/reports/contables/types";
import { SinPermisoReportes } from "../_components/SinPermisoReportes";
import { PlContenedorView } from "./_components/PlContenedorView";

export const metadata = { title: "P&L por contenedor · Reportes" };
export const dynamic = "force-dynamic";

export default async function PlContenedorPage({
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
        <Link href="/studio/reportes?cat=mod&rep=pl-contenedor" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
          ← Reportes
        </Link>
        <h1 className="studio-display" style={{ margin: 0 }}>P&amp;L por contenedor</h1>
        {errores.map((e) => (
          <Aviso key={e} tono="error" titulo="Revisa los filtros">{e}</Aviso>
        ))}
        <Link href="/studio/reportes/pl-contenedor" className="studio-btn studio-btn-primary" style={{ alignSelf: "flex-start" }}>
          Abrir con el período actual
        </Link>
      </div>
    );
  }

  const consulta = await consultarPylContenedores(supabase, filtros);
  const adversarios = [
    ...consulta.resultado.advertencias,
    ...(consulta.enlacesContenedorDisponibles
      ? []
      : ["La base todavía no tiene los vínculos de CxP a contenedor (0536) o de gastos a contenedor (0580): el P&L muestra solo lo que está vinculado por embarque."]),
  ];

  return (
    <div style={{ maxWidth: 1360 }}>
      <PlContenedorView
        key={JSON.stringify(filtros)}
        resultado={{ ...consulta.resultado, advertencias: adversarios }}
        opciones={consulta.opciones}
      />
    </div>
  );
}
