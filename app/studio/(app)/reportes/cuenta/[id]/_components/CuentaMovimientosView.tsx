import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { ACCT_TYPE_LABEL, type AcctType } from "@/lib/studio/account-types";
import type { ConsultaCuentaReporte } from "@/lib/studio/reports/contables/queries";
import {
  formatearMontoReporte,
  nombreMoneda,
} from "@/lib/studio/reports/contables/types";
import type { FiltrosCuenta } from "@/lib/studio/reports/contables/estados";

export function CuentaMovimientosView({
  detalle,
  filtros,
  volverReporte,
  volverAsiento,
}: {
  detalle: ConsultaCuentaReporte;
  filtros: FiltrosCuenta;
  /** URL del reporte de origen (o del módulo si no vino `volver` válido). */
  volverReporte: string;
  /** URL de esta página de cuenta con sus filtros, para el retorno del asiento. */
  volverAsiento: string;
}) {
  const f = filtros;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const asientoHref = (entryId: string) =>
    `/studio/reportes/asiento/${encodeURIComponent(entryId)}?volver=${encodeURIComponent(volverAsiento)}`;
  const rangoTexto = f.desde
    ? `del ${f.desde} al ${f.hasta}`
    : `hasta el ${f.hasta}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", maxWidth: 1280 }}>
      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link href={volverReporte} className="studio-btn studio-btn-ghost studio-btn-sm">
          ← Volver al reporte
        </Link>
        <Link
          href={`/studio/contabilidad?tab=mayor&cuenta=${encodeURIComponent(detalle.cuenta.id)}`}
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          Abrir libro mayor en Contabilidad
        </Link>
      </div>

      <header>
        <span className="studio-eyebrow">Drill-down · Mayor de la cuenta</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {detalle.cuenta.code} · {detalle.cuenta.name}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0 }}>
          {ACCT_TYPE_LABEL[detalle.cuenta.type as AcctType] ?? detalle.cuenta.type} ·{" "}
          {rangoTexto} · movimientos en {nombreMoneda(f.moneda)} (mayor en USD funcional).
        </p>
      </header>

      {!detalle.enlacesOrigenDisponibles && (
        <Aviso tono="atencion" compacto>
          Algunas tablas de origen documental no están disponibles en esta base: los montos
          del mayor son completos, pero faltan enlaces a documentos origen.
        </Aviso>
      )}

      <section aria-label="Resumen del mayor de la cuenta">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
            gap: "var(--s-3)",
          }}
        >
          <div style={{ padding: "var(--s-3)", border: "1px solid var(--border)", borderRadius: "var(--r-lg)", background: "var(--bg-surface)" }}>
            <div className="studio-eyebrow">Debe</div>
            <div style={{ font: "900 20px/1.2 var(--f-display)", marginTop: 6 }}>{fmt(detalle.totalDebe)}</div>
          </div>
          <div style={{ padding: "var(--s-3)", border: "1px solid var(--border)", borderRadius: "var(--r-lg)", background: "var(--bg-surface)" }}>
            <div className="studio-eyebrow">Haber</div>
            <div style={{ font: "900 20px/1.2 var(--f-display)", marginTop: 6 }}>{fmt(detalle.totalHaber)}</div>
          </div>
          <div style={{ padding: "var(--s-3)", border: "1px solid var(--border)", borderRadius: "var(--r-lg)", background: "var(--bg-surface)" }}>
            <div className="studio-eyebrow">Saldo natural</div>
            <div style={{ font: "900 20px/1.2 var(--f-display)", marginTop: 6 }}>{fmt(detalle.saldoNatural)}</div>
          </div>
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Movimientos</h2>
        {detalle.movimientos.length === 0 ? (
          <EmptyState
            eyebrow="Mayor de la cuenta"
            title="Sin movimientos asentados en el rango"
            description="No hay líneas asentadas y vivas para esta cuenta (ni sus subcuentas) en el período indicado."
          />
        ) : (
          <div
            role="region"
            aria-label="Movimientos del mayor de la cuenta"
            tabIndex={0}
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. {detalle.movimientos.length} movimiento(s) asentado(s).
              </caption>
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Asiento</th>
                  <th scope="col">Documento origen</th>
                  <th scope="col">Detalle</th>
                  <th scope="col" style={{ textAlign: "right" }}>Debe</th>
                  <th scope="col" style={{ textAlign: "right" }}>Haber</th>
                  <th scope="col" style={{ textAlign: "right" }}>Saldo corrido</th>
                </tr>
              </thead>
              <tbody>
                {detalle.movimientos.map((m) => (
                  <tr key={m.lineId}>
                    <td style={{ whiteSpace: "nowrap" }}>{m.entryDate}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <Link href={asientoHref(m.entryId)} style={{ color: "var(--accion-text)", fontWeight: 700 }}>
                        {m.entryCode || "Ver asiento"}
                      </Link>
                    </td>
                    <td>
                      {m.origenes.length === 0 ? (
                        <span style={{ color: "var(--ink-soft)" }}>Sin documento</span>
                      ) : (
                        <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          {m.origenes.map((o) => (
                            <Link key={o.href + o.label} href={o.href} style={{ color: "var(--accion-text)" }}>
                              {o.label}
                            </Link>
                          ))}
                        </span>
                      )}
                    </td>
                    <td>
                      {m.lineMemo ?? m.memo ?? "—"}
                      {m.source && (
                        <span style={{ color: "var(--ink-soft)" }}> · {m.source}</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>{m.debit ? fmt(m.debit) : "—"}</td>
                    <td style={{ textAlign: "right" }}>{m.credit ? fmt(m.credit) : "—"}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(m.saldoCorrienteUsd)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={4}>Totales</th>
                  <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(detalle.totalDebe)}</td>
                  <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(detalle.totalHaber)}</td>
                  <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(detalle.saldoNatural)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
