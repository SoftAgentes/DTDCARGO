"use client";

/**
 * Orquestador client del módulo Facturación (SDD-0021).
 *
 * Header + 3 KPIs (Facturado YTD · Por cobrar · Vencido) + tabs (Todas ·
 * Por cobrar · Vencidas · Pagadas) + toolbar de búsqueda + tabla con link al
 * detalle + InvoiceDrawer para crear.
 */

import Link from "next/link";
import { KpiMonetario } from "@/app/studio/_components/KpiMonetario";
import { formatoImportePantalla, saldoDisponiblePantalla } from "@/lib/shared/importe-pantalla";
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
import { useRowHighlight } from "@/app/studio/_components/ui/useRowHighlight";
import { InvoiceDrawer } from "./InvoiceDrawer";
import { invoiceListHref, invoiceListExportHref, parseInvoiceListSearchParams, type InvoiceListState, type InvoicePageMeta, type InvoiceSort } from '@/lib/studio/invoice-list-page';
import { fmtNumeroPantalla } from '@/lib/shared/cifras';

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
  pagination,
  ivaOn,
  fiscalModuleEnabled = false,
  defaultIvaMode = "sin_iva",
  ivaRateGeneral = 16,
}: {
  invoices: Invoice[];
  filters: InvoiceFilters & Partial<InvoiceListState>;
  kpis: InvoiceKpis;
  counts: Record<InvoiceTab, number>;
  pagination?: InvoicePageMeta;
  ivaOn: boolean;
  fiscalModuleEnabled?: boolean;
  defaultIvaMode?: InvoiceIvaMode;
  ivaRateGeneral?: number;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [showCreate, setShowCreate] = useState(false);

  const paramsKey = params.toString();
  const [navigation, setNavigation] = useState(() => ({
    confirmedKey: paramsKey, intentKey: paramsKey, q: params.get('q') ?? '', pendingKeys: [] as string[],
  }));
  if (navigation.confirmedKey !== paramsKey) {
    const acknowledged = navigation.pendingKeys.indexOf(paramsKey);
    const pendingKeys = navigation.pendingKeys.slice(acknowledged + 1);
    // Una confirmación propia no borra escritura posterior ni controles nuevos.
    // Un cambio ajeno a los pedidos pendientes (Volver/Adelante) restaura la URL.
    setNavigation(acknowledged >= 0
      ? { ...navigation, confirmedKey: paramsKey, intentKey: pendingKeys.at(-1) ?? paramsKey, pendingKeys }
      : { confirmedKey: paramsKey, intentKey: paramsKey, q: params.get('q') ?? '', pendingKeys: [] });
  }
  const q = navigation.q;
  const setQ = (value: string) => setNavigation(current => ({ ...current, q: value }));
  const intent = parseInvoiceListSearchParams(new URLSearchParams(navigation.intentKey));
  const tabFromUrl = params.get('tab');
  const activeTab: InvoiceTab = filters.tab ?? (tabFromUrl === 'paid' || tabFromUrl === 'pending' || tabFromUrl === 'overdue' ? tabFromUrl : 'all');
  const selectedSort = filters.sort ?? 'created_at';
  const direction = filters.direction ?? 'desc';
  const intendedPage = navigation.pendingKeys.length ? intent.page : pagination?.page ?? 1;

  const pushFilters = (next: Partial<InvoiceListState>) => {
    const url = invoiceListHref(navigation.intentKey, next, next.page === undefined);
    const intentKey = url.split('?')[1] ?? '';
    // El timer y un control pueden expresar la misma intención mientras Next
    // mantiene los parámetros anteriores. No crear otra entrada de historial.
    if (intentKey === navigation.intentKey) return;
    setNavigation(current => ({ ...current, intentKey, pendingKeys: [...current.pendingKeys, intentKey] }));
    startTransition(() => {
      router.push(url);
    });
  };
  const pushFiltersEvent = useEffectEvent(pushFilters);
  useEffect(() => {
    if (q.trim() === (intent.q ?? '')) return;
    const t = setTimeout(() => pushFiltersEvent({ q }), 350);
    return () => clearTimeout(t);
  }, [intent.q, navigation.intentKey, q]);

  // El servidor ya aplicó tab y página; nunca filtrar una muestra parcial.
  const rows = pagination ? invoices : filterRowsByTab(invoices, activeTab);
  const hasFiltersApplied = !!filters.q || !!filters.clientMarkbox || activeTab !== "all";
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize)) : 1;

  return (
    <div style={{ maxWidth: 1280 }} aria-busy={isPending}>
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
        <div style={{ display: "flex", gap: 10, flexWrap: 'wrap' }}>
          {/* F18 opta por página/orden/filtros reales; otros llamadores conservan
              el exportador histórico. Solo se exporta el query confirmado. */}
          <a
            href={pagination ? invoiceListExportHref(paramsKey) : `/api/studio/comercial/export?tipo=facturas${paramsKey ? `&${paramsKey}` : ""}`}
            className="studio-btn studio-btn-ghost"
            title={pagination ? 'CSV de esta página, con su búsqueda, pestaña y orden' : 'CSV de la búsqueda y pestaña, con el límite histórico de 200 facturas'}
            aria-label={pagination ? 'Exportar página de facturas en CSV' : 'Exportar CSV, límite histórico de 200 facturas'}
          >
            {pagination ? 'Exportar página' : 'Exportar'}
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
        <KpiMonetario
          label="Facturado YTD"
          resumen={kpis.presentacionMonetaria?.billedYtd}
          sub={`Año ${new Date().getFullYear()}`}
        />
        <KpiMonetario
          label="Por cobrar"
          resumen={kpis.presentacionMonetaria?.outstanding}
          sub={kpis.presentacionMonetaria?.outstanding
            ? `${kpis.presentacionMonetaria.outstanding.documentos} ${kpis.presentacionMonetaria.outstanding.documentos === 1 ? "factura" : "facturas"} con saldo`
            : "Cantidad no disponible"}
        />
        <KpiMonetario
          label="Vencido"
          status={(kpis.presentacionMonetaria?.overdue.positivos ?? 0) > 0 ? { tono: "danger", texto: "Requiere cobro" } : undefined}
          resumen={kpis.presentacionMonetaria?.overdue}
          sub={"Saldo vencido"}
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
              <span className="studio-tab-n">{fmtNumeroPantalla(counts[t.value])}</span>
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
            Buscar factura, cliente, Shipping Mark o embarque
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
        {pagination && <>
          <div>
            <label className="studio-label" htmlFor="inv-sort">Ordenar facturas por</label>
            <select id="inv-sort" className="studio-input" value={selectedSort} disabled={isPending}
              onChange={event => pushFilters({ q, sort: event.target.value as InvoiceSort })}>
              <option value="created_at">Fecha de creación</option>
              <option value="invoice_code">Código de factura</option>
              <option value="client_name">Cliente</option>
              <option value="issued_at">Fecha de emisión</option>
              <option value="due_date">Fecha de vencimiento</option>
              <option value="total_amount">Total en moneda original</option>
            </select>
          </div>
          <button type="button" className="studio-btn studio-btn-ghost" disabled={isPending}
            aria-label={`Cambiar orden ${direction === 'asc' ? 'ascendente a descendente' : 'descendente a ascendente'}`}
            onClick={() => pushFilters({ q, direction: intent.direction === 'asc' ? 'desc' : 'asc' })}>
            {direction === 'asc' ? 'Ascendente' : 'Descendente'}
          </button>
        </>}
        {(q || filters.clientMarkbox || activeTab !== "all") && (
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-sm"
            style={{ height: 38 }}
            onClick={() => {
              setQ("");
              pushFilters({ q: undefined, clientMarkbox: undefined, tab: 'all' });
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      {filters.clientMarkbox && <p>Cliente: {filters.clientMarkbox}</p>}
      {pagination && <p role="status">
        {fmtNumeroPantalla(pagination.total)} {pagination.total === 1 ? 'factura' : 'facturas'} en esta vista.
        {' '}Página {fmtNumeroPantalla(pagination.page)} de {fmtNumeroPantalla(totalPages)}.
      </p>}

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
        <InvoicesTable invoices={rows} sort={pagination ? selectedSort : undefined} direction={direction} today={pagination?.today} />
      )}

      {pagination && <nav aria-label="Páginas de facturas" style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', marginTop: 'var(--s-4)' }}>
        <button type="button" className="studio-btn studio-btn-ghost" disabled={isPending || pagination.page <= 1}
          onClick={() => pushFilters({ q, page: intendedPage - 1 })}>Página anterior</button>
        <span>Página {fmtNumeroPantalla(pagination.page)} de {fmtNumeroPantalla(totalPages)}</span>
        <button type="button" className="studio-btn studio-btn-ghost" disabled={isPending || pagination.page >= totalPages}
          onClick={() => pushFilters({ q, page: intendedPage + 1 })}>Página siguiente</button>
      </nav>}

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

function InvoicesTable({ invoices, sort, direction = 'desc', today }: { invoices: Invoice[]; sort?: InvoiceSort; direction?: 'asc' | 'desc'; today?: string; }) {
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
              {["Factura", "Cliente", "Embarque", "Emitida", "Vence", "Total", "Saldo", "Estado"].map((label, index) => <th

                scope="col"
                aria-sort={sort && sort === ['invoice_code', 'client_name', '', 'issued_at', 'due_date', 'total_amount', '', ''][index] ? direction === 'asc' ? 'ascending' : 'descending' : undefined}

                key={label}
                style={{ padding: "var(--s-3) var(--s-4)", whiteSpace: "nowrap" }}>
                {label}
              </th>)}
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => {
              const ds = displayStatus(inv, today);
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
                    style={{ whiteSpace: "nowrap", color: isOverdue(inv, today) ? "var(--danger)" : "var(--ink-soft)" }}>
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
