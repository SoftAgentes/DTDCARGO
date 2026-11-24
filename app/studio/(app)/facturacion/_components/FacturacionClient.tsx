"use client";

/**
 * Orquestador client del módulo Facturación (SDD-0021).
 *
 * Header + 3 KPIs (Facturado YTD · Por cobrar · Vencido) + tabs (Todas ·
 * Por cobrar · Vencidas · Pagadas) + toolbar de búsqueda + tabla con link al
 * detalle + InvoiceDrawer para crear.
 */

import Link from "next/link";
import { presentacionKpiPantalla, formatoImportePantalla, saldoDisponiblePantalla } from "@/lib/shared/importe-pantalla";
import { TableFrame, Cell } from "@/app/studio/_components/ui/DataTable";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useState, useTransition, type ComponentProps } from "react";
import {
  computeBalance,
  displayStatus,
  isOverdue,
  statusBadgeTone,
  statusLabel,
  type Invoice,
  type InvoiceIvaMode,
} from "@/lib/studio/invoice-types";
import type {
  InvoiceFilters,
  InvoiceKpis,
  InvoiceTab,
} from "@/lib/studio/invoice-queries";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { useRowHighlight } from "@/app/studio/_components/ui/useRowHighlight";
import { InvoiceDrawer } from "./InvoiceDrawer";

const TABS: { value: InvoiceTab; label: string; }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Por cobrar" },
  { value: "overdue", label: "Vencidas" },
  { value: "paid", label: "Pagadas" },
];

export function FacturacionClient({
  invoices,
  filters,
  kpis,
  counts,
  ivaOn,
  fiscalModuleEnabled = false,
  defaultIvaMode = "sin_iva",
  ivaRateGeneral = 16,
}: {
  invoices: Invoice[];
  filters: InvoiceFilters;
  kpis: InvoiceKpis;
  counts: Record<InvoiceTab, number>;
  ivaOn: boolean;
  fiscalModuleEnabled?: boolean;
  defaultIvaMode?: InvoiceIvaMode;
  ivaRateGeneral?: number;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [showCreate, setShowCreate] = useState(false);

  const [q, setQ] = useState(params.get("q") ?? "");
  const paramsKey = params.toString();
  const [filtersKey, setFiltersKey] = useState(paramsKey);
  if (filtersKey !== paramsKey) {
    setFiltersKey(paramsKey);
    setQ(params.get("q") ?? "");
  }
  const activeTab = (params.get("tab") as InvoiceTab) ?? "all";

  const pushFilters = (next: { q?: string; tab?: InvoiceTab; }) => {
    const s = new URLSearchParams();
    if (next.q && next.q.trim()) s.set("q", next.q.trim());
    if (next.tab && next.tab !== "all") s.set("tab", next.tab);
    const qs = s.toString();
    startTransition(() => {
      router.push(qs ? `/studio/facturacion?${qs}` : "/studio/facturacion");
    });
  };
  const pushFiltersEvent = useEffectEvent(pushFilters);
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => pushFiltersEvent({ q, tab: activeTab }), 350);
    return () => clearTimeout(t);
  }, [activeTab, params, q]);

  const rows = filterRowsByTab(invoices, activeTab);
  const hasFiltersApplied = !!filters.q || activeTab !== "all";

  return (
    <div style={{ maxWidth: 1280 }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 24,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <div>
          <span className="studio-eyebrow">Operación financiera</span>
          <h1
            className="studio-display"
            style={{ fontSize: 30, margin: "var(--s-2) 0 var(--s-2)", color: "var(--ink)" }}
          >
            Facturación.
          </h1>
          <p
            style={{
              font: "400 13px/1.4 var(--f-sans)",
              color: "var(--ink-soft)",
              margin: 0,
              maxWidth: "62ch",
            }}
          >
            Emite facturas con código F-{new Date().getFullYear()}-NNNN, registra
            pagos que bajan el saldo y sigue los vencimientos.
            {ivaOn ? " IVA 16% discriminado." : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {/* SDD-0281 · el export ES la vista: viaja con la query string tal
              cual, así que el CSV trae lo que la tabla está mostrando (búsqueda
              y pestaña incluidas), no la tabla entera. */}
          <a
            href={`/api/studio/comercial/export?tipo=facturas${paramsKey ? `&${paramsKey}` : ""}`}
            className="studio-btn studio-btn-ghost"
            title="Descarga en CSV lo que muestra esta vista"
          >
            Exportar
          </a>
          <button
            type="button"
            className="studio-btn studio-btn-primary"
            onClick={() => setShowCreate(true)}
          >
            + Nueva factura
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <KpiCard
          {...presentacionKpiPantalla(
            kpis.billedYtd,
            kpis.importesPantallaValidos?.billedYtd,
            `Año ${new Date().getFullYear()}`,
            true,
          )}
          label="Facturado YTD"
        />
        <KpiCard
          {...presentacionKpiPantalla(
            kpis.outstanding,
            kpis.importesPantallaValidos?.outstanding,
            `${counts.pending + counts.overdue} factura(s) con saldo`,
            true,
          )}
          label="Por cobrar"
        />
        <KpiCard
          {...presentacionKpiPantalla(
            kpis.overdue,
            kpis.importesPantallaValidos?.overdue,
            kpis.overdue > 0 ? "Acción requerida" : "Al día",
            false,
          )}
          label="Vencido"
          status={kpis.overdue > 0 ? { tono: "danger", texto: "Requiere cobro" } : undefined}
        />
      </div>

      {/* Tabs */}
      <div
        role="group"
        aria-label="Facturas por estado"
        className="studio-tabs"
        style={{ marginBottom: 16 }}
      >
        {TABS.map((t) => {
          const active = activeTab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              aria-pressed={active}
              data-activa={active ? "true" : undefined}
              onClick={() => pushFilters({ q, tab: t.value })}
              className="studio-tab"
            >
              {t.label}{" "}
              <span className="studio-tab-n">{counts[t.value]}</span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "flex-end",
          marginBottom: 16,
          flexWrap: "wrap",
          opacity: isPending ? 0.6 : 1,
          transition: "opacity var(--dur-fast) var(--ease)",
        }}
      >
        <div style={{ flex: "1 1 280px", minWidth: 240 }}>
          <label className="studio-label" htmlFor="inv-q">
            Buscar
          </label>
          <input
            id="inv-q"
            type="search"
            className="studio-input"
            placeholder="Factura, cliente, Shipping Mark, embarque…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {(q || activeTab !== "all") && (
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-sm"
            style={{ height: 38 }}
            onClick={() => {
              setQ("");
              pushFilters({});
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={hasFiltersApplied ? "Sin resultados" : "Sin facturas"}
          title={
            hasFiltersApplied
              ? "Ninguna factura coincide con esta vista."
              : "Aún no hay facturas."
          }
          description={
            hasFiltersApplied
              ? "Prueba ajustar los filtros o limpia la búsqueda."
              : "Emite tu primera factura. El total se calcula a partir de las líneas que cargues."
          }
          action={
            !hasFiltersApplied ? (
              <button
                type="button"
                className="studio-btn studio-btn-primary"
                onClick={() => setShowCreate(true)}
              >
                + Nueva factura
              </button>
            ) : null
          }
        />
      ) : (
        <InvoicesTable invoices={rows} />
      )}

      {showCreate && (
        <InvoiceDrawer
          mode="create"
          ivaOn={ivaOn}
          fiscalModuleEnabled={fiscalModuleEnabled}
          defaultIvaMode={defaultIvaMode}
          ivaRateGeneral={ivaRateGeneral}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}

function filterRowsByTab(rows: Invoice[], tab: InvoiceTab): Invoice[] {
  if (tab === "all") return rows;
  if (tab === "paid") return rows.filter((i) => i.status === "pagada");
  if (tab === "overdue") return rows.filter((i) => isOverdue(i));
  return rows.filter(
    (i) =>
      computeBalance(i) > 0 &&
      i.status !== "anulada" &&
      i.status !== "pagada" &&
      !isOverdue(i),
  );
}

function InvoicesTable({ invoices }: { invoices: Invoice[]; }) {
  const flashClassFor = useRowHighlight();
  return (
    <>
      <p id="facturas-desplazamiento">Desplázate horizontalmente para consultar todas las columnas.</p>
      <TableFrame
        tabIndex={0} role="region"

        aria-label="Facturas: tabla con desplazamiento horizontal"

        aria-describedby="facturas-desplazamiento"
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          const paso = event.currentTarget.clientWidth / 2;
          event.currentTarget.scrollBy({ left: event.key === "ArrowRight" ? paso : -paso });
        }}>
        <table
          style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <caption
            style={{ padding: "var(--s-3)", textAlign: "left" }}>Facturas</caption>
          <thead
            style={{ background: "var(--bg-elevated)" }}>
            <tr>
              {["Factura", "Cliente", "Embarque", "Emitida", "Vence", "Total", "Saldo", "Estado"].map((label) => <th

                scope="col"

                key={label}
                style={{ padding: "var(--s-3) var(--s-4)", whiteSpace: "nowrap" }}>
                {label}
              </th>)}
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => {
              const ds = displayStatus(inv);
              const balance = saldoDisponiblePantalla(inv) ? computeBalance(inv) : null;
              const
                href = `/studio/facturacion/${inv.invoice_code}`;
              return (
                <tr

                  key={inv.id}
                  data-row-id={inv.invoice_code}
                  className={`studio-actionable-row ${flashClassFor(inv.invoice_code)}`.trim()}
                  style={{ borderTop: "1px solid var(--border)", cursor: "pointer" }}>
                  <InvoiceNavigationCell
                    href={href} primary>
                    {inv.invoice_code}
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href}
                    style={{ minWidth: 180 }}>
                    <div>
                      {inv.client_name}
                    </div>
                    <div>
                      {inv.client_markbox}
                    </div>
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href}>
                    {inv.shipment_code ?? "—"}
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href}
                    style={{ whiteSpace: "nowrap" }}>
                    {inv.issued_at ?? "—"}
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href}
                    style={{ whiteSpace: "nowrap", color: isOverdue(inv) ? "var(--danger)" : "var(--ink-soft)" }}>
                    {inv.due_date ?? "—"}
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href} numeric
                    style={{ whiteSpace: "nowrap", font: "800 12.5px/1.4 var(--f-mono)" }}>
                    {formatoImportePantalla(inv.validezImportesPantalla?.total === false ? null : inv.total_amount, inv.currency)}
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href} numeric
                    style={{ whiteSpace: "nowrap", font: "800 12.5px/1.4 var(--f-mono)" }}>
                    {formatoImportePantalla(balance, inv.currency)}
                  </InvoiceNavigationCell>
                  <InvoiceNavigationCell
                    href={href}
                    style={{ whiteSpace: "nowrap" }}>
                    <Badge tone={statusBadgeTone(ds)} size="sm">
                      {statusLabel(ds)}
                    </Badge>
                  </InvoiceNavigationCell>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableFrame>
    </>
  );
}

/** Un enlace nativo por celda conserva selección de texto y Ctrl/cmd+clic.
 * Solo el código entra al orden de Tab, como la fila-enlace anterior.
 */
function InvoiceNavigationCell({ href, primary = false, children, style, ...props }:
  ComponentProps<typeof Cell> & { href: string; primary?: boolean; }) {
  return (
    <Cell {...props}
      style={{
        ...style,
        padding: 0,
        ...(primary ? { whiteSpace: "nowrap", font: "700 12px/1.4 var(--f-mono)" } : {}),
      }}>
      <Link
        href={href}
        tabIndex={primary ? undefined : -1}
        className="studio-link"
        style={{ display: "block", padding: "var(--s-3) var(--s-4)", color: "inherit", textDecoration: "none" }}>
        {children}
      </Link>
    </Cell>
  );
}
