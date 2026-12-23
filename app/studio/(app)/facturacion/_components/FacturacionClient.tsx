"use client";

/**
 * Orquestador client del módulo Facturación (SDD-0021).
 *
 * Header + 3 KPIs (Facturado YTD · Por cobrar · Vencido) + tabs (Todas ·
 * Por cobrar · Vencidas · Pagadas) + toolbar de búsqueda + tabla con link al
 * detalle + InvoiceDrawer para crear.
 */

import Link from "next/link";
import { fmtMonto } from "@/lib/money";
import { fmtDocEnDolares } from "@/lib/shared/montos-en-dolares";
import { kpiSubSinTasa } from "@/app/studio/_components/KpiSubSinTasa";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useState, useTransition } from "react";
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
import {
  codigoNotaEntrega,
  DEFAULT_INVOICE_NUMBERING,
  type InvoiceNumberingConfig,
} from "@/lib/studio/invoice-numbering";
import { InvoiceDrawer } from "./InvoiceDrawer";

const TABS: { value: InvoiceTab; label: string }[] = [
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
  numbering = DEFAULT_INVOICE_NUMBERING,
}: {
  invoices: Invoice[];
  filters: InvoiceFilters;
  kpis: InvoiceKpis;
  counts: Record<InvoiceTab, number>;
  ivaOn: boolean;
  fiscalModuleEnabled?: boolean;
  defaultIvaMode?: InvoiceIvaMode;
  ivaRateGeneral?: number;
  /** SDD-0728: prefijo y relleno para mostrar el código de nota de entrega. */
  numbering?: InvoiceNumberingConfig;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  // SDD-0735: `?nuevo=1` (deep link del menú +) abre el alta existente.
  const [showCreate, setShowCreate] = useState(() => params.get("nuevo") === "1");

  const [q, setQ] = useState(params.get("q") ?? "");
  const paramsKey = params.toString();
  const [filtersKey, setFiltersKey] = useState(paramsKey);
  if (filtersKey !== paramsKey) {
    setFiltersKey(paramsKey);
    setQ(params.get("q") ?? "");
    if (params.get("nuevo") === "1") setShowCreate(true);
  }
  const cerrarCrear = () => {
    setShowCreate(false);
    if (params.get("nuevo")) {
      const s = new URLSearchParams(params.toString());
      s.delete("nuevo");
      const qs = s.toString();
      router.replace(qs ? `/studio/facturacion?${qs}` : "/studio/facturacion");
    }
  };
  const activeTab = (params.get("tab") as InvoiceTab) ?? "all";
  // Una factura vencida sin tasa también requiere cobro, aunque no sume.
  const hayVencido =
    kpis.overdue > 0 || (kpis.sinTasa?.overdue ?? []).length > 0;

  const pushFilters = (next: { q?: string; tab?: InvoiceTab }) => {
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
            Emite notas de entrega con código {numbering.prefix}-NNNN, registra
            pagos que bajan el saldo y sigue los vencimientos.
            {ivaOn ? " IVA 16% discriminado." : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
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
            + Nueva nota de entrega
          </button>
        </div>
      </div>

      {/* KPIs · SDD-0687 §23: todo en USD, cada factura con su tasa guardada;
          las que no tienen tasa quedan fuera y se avisan en su moneda. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <KpiCard
          value={fmtMonto(kpis.billedYtd, { max: 0 })}
          label="Facturado YTD"
          sub={kpiSubSinTasa(`Año ${new Date().getFullYear()}`, kpis.sinTasa?.billedYtd)}
        />
        <KpiCard
          value={fmtMonto(kpis.outstanding, { max: 0 })}
          label="Por cobrar"
          sub={kpiSubSinTasa(
            `${counts.pending + counts.overdue} nota(s) de entrega con saldo`,
            kpis.sinTasa?.outstanding,
          )}
        />
        <KpiCard
          value={fmtMonto(kpis.overdue, { max: 0 })}
          label="Vencido"
          status={hayVencido ? { tono: "danger", texto: "Requiere cobro" } : undefined}
          sub={kpiSubSinTasa(
            hayVencido ? "Acción requerida" : "Al día",
            kpis.sinTasa?.overdue,
          )}
        />
      </div>

      {/* Tabs */}
      <div
        role="group"
        aria-label="Notas de entrega por estado"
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
            placeholder="Nota de entrega, cliente, Shipping Mark, embarque…"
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
          eyebrow={hasFiltersApplied ? "Sin resultados" : "Sin notas de entrega"}
          title={
            hasFiltersApplied
              ? "Ninguna nota de entrega coincide con esta vista."
              : "Aún no hay notas de entrega."
          }
          description={
            hasFiltersApplied
              ? "Prueba ajustar los filtros o limpia la búsqueda."
              : "Emite tu primera nota de entrega. El total se calcula a partir de las líneas que cargues."
          }
          action={
            !hasFiltersApplied ? (
              <button
                type="button"
                className="studio-btn studio-btn-primary"
                onClick={() => setShowCreate(true)}
              >
                + Nueva nota de entrega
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
          onClose={cerrarCrear}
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

function InvoicesTable({ invoices }: { invoices: Invoice[] }) {
  const flashClassFor = useRowHighlight();
  const GRID =
    "130px 1.4fr 120px 96px 96px 100px 100px 96px";
  return (
    <div
      role="region"
      aria-label="Notas de entrega"
      tabIndex={0}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        overflowX: "auto",
        overscrollBehaviorX: "contain",
      }}
    >
      <div style={{ minWidth: 1020 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: GRID,
          gap: 12,
          padding: "var(--s-3) var(--s-5)",
          background: "var(--bg-elevated)",
          borderBottom: "1px solid var(--border)",
          font: "700 10px/1 var(--f-sans)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--ink-soft)",
        }}
      >
        <span>Nota de entrega</span>
        <span>Cliente</span>
        <span>Embarque</span>
        <span>Emitida</span>
        <span>Vence</span>
        <span style={{ textAlign: "right" }}>Total</span>
        <span style={{ textAlign: "right" }}>Saldo</span>
        <span>Estado</span>
      </div>

      {invoices.map((inv, i) => {
        const ds = displayStatus(inv);
        const overdue = isOverdue(inv);
        const balance = computeBalance(inv);
        return (
          <Link
            key={inv.id}
            href={`/studio/facturacion/${inv.invoice_code}`}
            data-row-id={inv.invoice_code}
            className={`studio-tracking-row ${flashClassFor(inv.invoice_code)}`.trim()}
            style={{
              display: "grid",
              gridTemplateColumns: GRID,
              gap: 12,
              padding: "14px 20px",
              borderTop: i > 0 ? "1px solid var(--border)" : 0,
              alignItems: "center",
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <span
              style={{
                font: "700 12px/1 var(--f-mono)",
                color: "var(--ink)",
                letterSpacing: "0.02em",
              }}
            >
              {codigoNotaEntrega(inv.invoice_code)}
            </span>
            <div style={{ overflow: "hidden" }}>
              <div
                style={{
                  font: "700 12px/1.3 var(--f-sans)",
                  color: "var(--ink)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {inv.client_name}
              </div>
              <div
                style={{
                  font: "600 11px/1 var(--f-mono)",
                  color: "var(--ink)",
                  marginTop: 3,
                }}
              >
                {inv.client_markbox}
              </div>
            </div>
            <span
              style={{
                font: "600 11.5px/1 var(--f-mono)",
                color: inv.shipment_code ? "var(--ink)" : "var(--ink-soft)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {inv.shipment_code ?? "—"}
            </span>
            <span
              style={{ font: "500 11px/1 var(--f-mono)", color: "var(--ink-soft)" }}
            >
              {inv.issued_at ?? "—"}
            </span>
            <span
              style={{
                font: "500 11px/1 var(--f-mono)",
                color: overdue ? "var(--danger)" : "var(--ink-soft)",
              }}
            >
              {inv.due_date ?? "—"}
            </span>
            <span
              style={{
                font: "800 12.5px/1 var(--f-mono)",
                color: "var(--ink)",
                textAlign: "right",
              }}
            >
              {fmtDocEnDolares(inv.total_amount, inv)}
            </span>
            <span
              style={{
                font: "800 12.5px/1 var(--f-mono)",
                color: balance > 0 ? "var(--ink)" : "var(--ink-soft)",
                textAlign: "right",
              }}
            >
              {fmtDocEnDolares(balance, inv)}
            </span>
            <span>
              <Badge tone={statusBadgeTone(ds)} size="sm">
                {statusLabel(ds)}
              </Badge>
            </span>
          </Link>
        );
      })}
      </div>
    </div>
  );
}
