import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { createClient } from "@/lib/db/server";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { fmtUsd } from "@/lib/shared/cifras";
import { entrySourceLabel, type EntrySource } from "@/lib/studio/journal-types";
import { consultarAsientoReporte } from "@/lib/studio/reports/contables/queries";
import { denegacionLecturaReportesContables } from "@/lib/studio/reports/contables/access";
import { SinPermisoReportes } from "../../_components/SinPermisoReportes";

export const metadata = { title: "Asiento contable · Reportes" };
export const dynamic = "force-dynamic";

function volverSeguro(raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || typeof v !== "string") return null;
  if (!v.startsWith("/studio/reportes/")) return null;
  return v;
}

export default async function AsientoReportePage({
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
  const raw = await searchParams;
  const volver = volverSeguro(raw.volver);

  const asiento = await consultarAsientoReporte(supabase, decodeURIComponent(id));

  if (!asiento) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
        <Link
          href={volver ?? "/studio/reportes?cat=mod&rep=pl-contenedor"}
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Volver al reporte
        </Link>
        <Aviso tono="atencion" titulo="Asiento no disponible">
          El asiento no existe, está borrado o no pertenece a tu empresa.
        </Aviso>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", maxWidth: 1180 }}>
      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link
          href={volver ?? "/studio/reportes?cat=mod&rep=pl-contenedor"}
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          ← Volver al reporte
        </Link>
        <Link
          href="/studio/contabilidad?tab=diario"
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          Abrir libro diario en Contabilidad
        </Link>
      </div>

      <header>
        <span className="studio-eyebrow">Asiento contable · Drill-down</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {asiento.entryCode}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0 }}>
          Fecha: {asiento.entryDate} · Origen: {entrySourceLabel(asiento.source as EntrySource)} ·{" "}
          <Badge tone={asiento.status === "asentado" ? "success" : asiento.status === "anulado" ? "danger" : "neutral"} size="sm">
            {asiento.status}
          </Badge>
        </p>
        {asiento.memo && <p style={{ margin: "var(--s-2) 0 0" }}>{asiento.memo}</p>}
      </header>

      {!asiento.balanced && (
        <Aviso tono="error" titulo="Asiento descuadrado">
          El debe ({fmtUsd(asiento.totalDebit)}) no coincide con el haber ({fmtUsd(asiento.totalCredit)}).
          Revisa el asiento en Contabilidad.
        </Aviso>
      )}

      {asiento.origenes.length > 0 && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Documento origen</h2>
          <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
            {asiento.origenes.map((o) => (
              <Link key={o.href + o.label} href={o.href} className="studio-btn studio-btn-ghost studio-btn-sm">
                {o.label} →
              </Link>
            ))}
          </div>
        </section>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Líneas del asiento</h2>
        <div
          role="region"
          aria-label="Líneas del asiento contable"
          tabIndex={0}
          style={{ overflowX: "auto", maxWidth: "100%" }}
        >
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <thead>
              <tr>
                <th scope="col">Cuenta</th>
                <th scope="col">Nombre de la cuenta</th>
                <th scope="col">Detalle</th>
                <th scope="col" style={{ textAlign: "right" }}>Debe (USD)</th>
                <th scope="col" style={{ textAlign: "right" }}>Haber (USD)</th>
              </tr>
            </thead>
            <tbody>
              {asiento.lines.map((l) => (
                <tr key={l.id}>
                  <th scope="row">{l.accountCode || "—"}</th>
                  <td>{l.accountName || "—"}</td>
                  <td>{l.lineMemo ?? "—"}</td>
                  <td style={{ textAlign: "right" }}>{l.debit ? fmtUsd(l.debit) : "—"}</td>
                  <td style={{ textAlign: "right" }}>{l.credit ? fmtUsd(l.credit) : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={3}>Total</th>
                <td style={{ textAlign: "right", fontWeight: 700 }}>{fmtUsd(asiento.totalDebit)}</td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>{fmtUsd(asiento.totalCredit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
