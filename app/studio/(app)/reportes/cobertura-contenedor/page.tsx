import Link from "next/link";
import { createClient } from "@/lib/db/server";
import { requireModuleView, moduleViewDenial } from "@/lib/studio/rbac-guard";
import { consultarCobertura } from "@/lib/studio/reports/container-coverage-queries";
import { CoberturaContenedor } from "./CoberturaContenedor";

export const metadata = { title: "Cobertura de facturación por contenedor · Reportes" };
export const dynamic = "force-dynamic";
export default async function CoberturaContenedorPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireModuleView("reports");
  const raw = await searchParams;
  const contenedor = typeof raw.contenedor === "string" ? raw.contenedor : undefined;
  const supabase = await createClient();
  const datos = await consultarCobertura(supabase, contenedor);
  const puedeEmbarques = !(await moduleViewDenial(supabase, "tracking"));
  return <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
    <Link href="/studio/reportes?cat=mod" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>← Reportes</Link>
    <header><span className="studio-eyebrow">Reportes · Consulta documental</span>
      <h1 className="studio-display">Cobertura de facturación por contenedor</h1>
      <p>Una fila por embarque del contenedor vigente. Un documento puede cubrir varios embarques. La cobertura documental no confirma tarifa, impuesto ni importe.</p>
    </header>
    <CoberturaContenedor key={datos.seleccionado?.id ?? "sin-contenedor"} datos={datos} puedeEmbarques={puedeEmbarques} />
  </div>;
}
