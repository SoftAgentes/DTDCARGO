/**
 * Reportes & Analytics (SDD-0052 · Slices A+B) — reemplaza el stub.
 *
 * Server component, READ-ONLY: lee ?cat= (categoría) + ?rep= (reporte) +
 * ?period= (default 1A). Según la categoría activa carga SOLO los agregados que
 * esa categoría necesita (en paralelo) y delega la UI a ReportesClient. Capa de
 * presentación sobre tablas existentes (patrón Dirección 0048) — sin migración,
 * sin mutaciones.
 *
 * Categorías operables: Operacionales, Comerciales, Constructor, Combinados y
 * Módulo Reportes. La antigua categoría «Contables & financieros» (SDD-0757)
 * redirige al Módulo Reportes conservando filtros. NUNCA se fabrica
 * costo/margen (regla §3.2).
 *
 * Frontera RSC: de ReportesClient importamos SOLO el componente (JSX), nunca un
 * helper/constante. Los tipos/helpers compartidos viven en
 * lib/studio/reports/types.ts (server-safe).
 */

import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";
import {
  operationalOverview,
  reportByRoute,
  reportByService,
  reportByCarrier,
  commercialByClient,
  commercialByAgent,
  commercialPipeline,
  commercialRepurchase,
  builderRows,
  combinedReport,
} from "@/lib/studio/reports/queries";
import { asPeriod } from "@/lib/studio/reports/types";
import { asSourceId } from "@/lib/studio/reports/builder-types";
import { destinoCentralContable } from "@/lib/studio/reports/redirects";
import { ReportesClient } from "./_components/ReportesClient";
import { CentroReportes } from "./_components/CentroReportes";
import { SinPermisoReportes } from "./_components/SinPermisoReportes";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { canAccessModule } from "@/lib/studio/rbac";
import { getStudioAccess, requireModuleView } from "@/lib/studio/rbac-guard";
import { isPlatformAdmin } from "@/lib/studio/platform-admin";
import { listarReportesVisibles } from "@/lib/studio/reportes/catalogo-reportes";

export const dynamic = "force-dynamic";

type Category = "op" | "com" | "con" | "build" | "mix" | "mod";

function asCategory(raw: unknown): Category {
  return raw === "com" ||
    raw === "con" ||
    raw === "build" ||
    raw === "mix" ||
    raw === "mod"
    ? raw
    : "op";
}

type RawParams = Record<string, string | string[] | undefined>;

function esRutaCentro(raw: RawParams): boolean {
  const single = (k: string): string | undefined => {
    const v = raw[k];
    return Array.isArray(v) ? v[0] : v;
  };
  return (
    !single("cat") &&
    !single("rep") &&
    !single("src") &&
    !single("period") &&
    !single("desde") &&
    !single("hasta") &&
    !single("moneda")
  );
}

// SDD-0760: el título «Centro de reportes» solo aplica a la portada limpia.
// La central heredada (?cat=, ?rep=, ?period=, etc.) conserva su título previo.
export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Promise<RawParams>;
}): Promise<{ title: string }> {
  const raw = (await searchParams) ?? {};
  return { title: esRutaCentro(raw) ? "Centro de reportes" : "Reportes & Analytics" };
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  // SDD-0624: el gate va también en la página, no sólo en el layout: un
  // layout compartido no se vuelve a ejecutar en la navegación parcial.
  await requireModuleView("reports");

  const raw = await searchParams;
  const single = (k: string): string | undefined => {
    const v = raw[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const period = asPeriod(single("period"));
  const category = asCategory(single("cat"));
  const rep = single("rep");

  const supabase = await createClient();
  const denegacion = await denegacionLecturaReportesContables(supabase);
  const esCentro = esRutaCentro(raw);

  /**
   * DTD-AGT-038 · Regla exacta de acceso a Centro de reportes:
   * en la portada limpia (`esCentro`) la denegación por rol no contable no se
   * aplica si y solo si la persona tiene acceso al módulo `renditions`
   * (rol, override o grant por persona) y además es platform admin. En ese
   * caso el catálogo se pinta con `leeDinero: false` (cero reportes de dinero)
   * y solo se agrega la tarjeta admin-only de Rendiciones. Sin ese acceso la
   * denegación se mantiene igual, y las URLs heredadas con parámetros siguen
   * denegadas para roles no contables.
   */
  if (denegacion) {
    if (!esCentro) return <SinPermisoReportes mensaje={denegacion} />;
    const access = await getStudioAccess(supabase);
    const puedeVerRendiciones =
      canAccessModule(access.role, "renditions", access.overrides, access.grants) &&
      (await isPlatformAdmin(supabase));
    if (!puedeVerRendiciones) return <SinPermisoReportes mensaje={denegacion} />;
    const reportes = listarReportesVisibles({
      moduloReports: canAccessModule(access.role, "reports", access.overrides, access.grants),
      leeDinero: false,
    });
    return (
      <CentroReportes
        reportes={reportes}
        usuarioId={access.userId}
        puedeVerRendiciones
      />
    );
  }

  // SDD-0757: la categoría heredada «Contables & financieros» se unificó en el
  // Módulo Reportes. Redirigimos conservando el período como fechas y los
  // filtros compatibles; no se calcula nada en la central.
  if (category === "con") {
    redirect(destinoCentralContable(raw));
  }

  // SDD-0760: /studio/reportes sin parámetros heredados es el Centro de
  // Reportes (catálogo único). Las URLs con ?cat=/?rep=/?period=/?src=
  // conservan intacto su comportamiento anterior (compatibilidad de rutas).
  if (esCentro) {
    const access = await getStudioAccess(supabase);
    const reportes = listarReportesVisibles({
      moduloReports: canAccessModule(access.role, "reports", access.overrides, access.grants),
      leeDinero: access.role === "accounting" || access.role === "admin",
    });
    // DTD-AGT-038: Rendiciones (SDD-0069) sale del menú y se abre desde aquí.
    // Mismo gate que su página: módulo `renditions` (admin-only) + superadmin
    // de plataforma; la ruta `/studio/rendiciones` y su guard no cambian.
    const puedeVerRendiciones =
      canAccessModule(access.role, "renditions", access.overrides, access.grants) &&
      (await isPlatformAdmin(supabase));
    return (
      <CentroReportes
        reportes={reportes}
        usuarioId={access.userId}
        puedeVerRendiciones={puedeVerRendiciones}
      />
    );
  }

  // Cargar SOLO lo que la categoría activa necesita (las otras categorías ni se
  // consultan → menos round-trips por vista).
  if (category === "mod") {
    // SDD-0736: reportes contables con drill-down (páginas propias con filtros
    // por URL). La central registra la categoría y los enlaces.
    return (
      <ReportesClient
        period={period}
        category="mod"
        rep={rep}
      />
    );
  }

  if (category === "com") {
    const [byClient, byAgent, repurchase, pipeline] = await Promise.all([
      commercialByClient(supabase),
      commercialByAgent(supabase),
      commercialRepurchase(supabase),
      commercialPipeline(supabase, period),
    ]);
    return (
      <ReportesClient
        period={period}
        category="com"
        rep={rep}
        byClient={byClient}
        byAgent={byAgent}
        repurchase={repurchase}
        pipeline={pipeline}
      />
    );
  }

  if (category === "mix") {
    // Combinados (Slice C): rentabilidad REAL del período. Compone costingRows
    // (Costing 0053) — revenue real + costo real de `shipment_costs`. NUNCA se
    // fabrica costo (§3.2). Una sola query (costingRows) cruza todo.
    const combined = await combinedReport(supabase, period);
    return (
      <ReportesClient
        period={period}
        category="mix"
        rep={rep}
        combined={combined}
      />
    );
  }

  if (category === "build") {
    // El constructor carga las filas de la fuente activa (?src=); el agregado
    // (dim/métrica/filtro) lo arma el client sobre estas filas (sin volver al
    // server por cada combinación).
    const source = asSourceId(single("src"));
    const rows = await builderRows(supabase, source, period);
    return (
      <ReportesClient
        period={period}
        category="build"
        rep={rep}
        builderSource={source}
        builderData={rows}
      />
    );
  }

  // Operacionales (default, Slice A).
  const [overview, routes, carriers, services] = await Promise.all([
    operationalOverview(supabase, period),
    reportByRoute(supabase, period),
    reportByCarrier(supabase, period),
    reportByService(supabase, period),
  ]);

  return (
    <ReportesClient
      period={period}
      category="op"
      rep={rep}
      overview={overview}
      routes={routes}
      carriers={carriers}
      services={services}
    />
  );
}
