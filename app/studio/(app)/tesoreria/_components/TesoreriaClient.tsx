"use client";

/**
 * Orquestador client del módulo Tesorería (SDD-0044) — espejo de Cobranzas.
 *
 * Header + 4 KPIs (Por pagar · Vencido · Pagado mes · Proveedores activos) +
 * 3 tabs: Cuentas por pagar (cola CxP con aging) · Pagos (historial de órdenes
 * + remesas a China) · Proveedores (alta/edición supplier-lite).
 *
 * La cola se deriva de las CxP con saldo (no es una tabla). El stage
 * (vencida/por_vencer/parcial/pagada) se calcula server-side.
 */

import { useState } from "react";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { getPayableForBill } from "../actions";
import {
  isChinaRemittance,
  paymentMethodLabel,
  supplierTypeLabel,
  SUPPLIER_TYPE_OPTIONS,
  type Supplier,
} from "@/lib/studio/treasury/types";
import type {
  Payable,
  PaymentTotalsUsd,
  SupplierPaymentView,
  TreasuryKpis,
} from "@/lib/studio/treasury/bill-queries";
import { cifraTesoreria, fueraPorSinTasa, type TasasRecientes } from "./monto-en-usd";
import { EtiquetaSinTasa } from "./EtiquetaSinTasa";
import type { CostLinkData } from "@/lib/studio/treasury/cost-link-queries";

/** SDD-0631: sin datos de vínculo (prueba o base sin la 0536) no hay selector. */
const NO_COST_LINKS: CostLinkData = { available: false, containers: [], links: {} };
import {
  BillDrawer,
  NewBillDrawer,
  type AccountOption,
} from "./BillDrawer";
import { PagosPrevios } from "./PagosPrevios";
import { SupplierDrawer } from "./SupplierDrawer";
import { fmtMonto } from "@/lib/money";

type Tab = "payables" | "payments" | "previos" | "suppliers";

const TABS: { value: Tab; label: string }[] = [
  { value: "payables", label: "Cuentas por pagar" },
  { value: "payments", label: "Pagos" },
  { value: "previos", label: "Pagos previos" },
  { value: "suppliers", label: "Proveedores" },
];

export function TesoreriaClient({
  canPay = true,
  canPostBill = false,
  previos = false,
  billIdPrevios = null,
  payables,
  kpis,
  payments,
  paymentTotals,
  suppliers,
  expenseAccounts,
  cashAccounts,
  costLinks = NO_COST_LINKS,
  tasasRecientes = {},
}: {
  canPay?: boolean;
  canPostBill?: boolean;
  previos?: boolean;
  billIdPrevios?: string | null;
  payables: Payable[];
  kpis: TreasuryKpis;
  payments: SupplierPaymentView[];
  /** Totales del tab «Pagos» en USD, calculados en el servidor. */
  paymentTotals: PaymentTotalsUsd;
  suppliers: Supplier[];
  expenseAccounts: AccountOption[];
  cashAccounts: AccountOption[];
  costLinks?: CostLinkData;
  /** Filas recientes del catálogo por moneda, para «Nueva CxP» (SDD-0687 §22). */
  tasasRecientes?: TasasRecientes;
}) {
  const toast = useToast();
  // La alerta de «Vencido» mira dólares más las vencidas sin tasa: nunca la
  // suma mezclada de monedas (`kpis.vencido`).
  const hayVencidas = kpis.vencidoUsd > 0 || kpis.vencidasSinTasa > 0;
  const [intento, setIntento] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(previos ? "previos" : "payables");
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [showNewBill, setShowNewBill] = useState(false);
  const [editSupplier, setEditSupplier] = useState<Supplier | null>(null);
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  /**
   * CxP abierta desde el tab «Pagos» que NO está en la cola (SDD-0494): la
   * saldó su propia orden de pago. Se trae por action porque la cola, que es
   * de pagos pendientes, no la carga.
   */
  const [consultPayable, setConsultPayable] = useState<Payable | null>(null);
  const [openingBillId, setOpeningBillId] = useState<string | null>(null);

  /**
   * La cola MANDA sobre la consulta. Al anular una orden desde una CxP saldada,
   * el drawer hace `router.refresh()`: la CxP recupera saldo y vuelve a
   * `payables`, pero `consultPayable` es estado del cliente y sigue con el
   * snapshot viejo (saldo 0, «pagada»). Resolver por id contra la cola fresca
   * es lo que evita que la pantalla siga mostrando el saldo de antes.
   */
  const openBillId = selectedBillId ?? consultPayable?.bill.id ?? null;
  // Mismo resultado que antes; separado en dos pasos porque TypeScript 6
  // marcaba el `?? null` anidado en el ternario (TS2871, SDD-0656 B).
  const payableDeLaCola =
    openBillId != null ? payables.find((p) => p.bill.id === openBillId) ?? null : null;
  const selectedPayable =
    payableDeLaCola ?? (consultPayable?.bill.id === openBillId ? consultPayable : null);

  const closeDrawer = () => {
    setSelectedBillId(null);
    setConsultPayable(null);
  };

  /**
   * Abre la CxP de una orden de pago. Si está en la cola se usa esa fila; si no
   * (la orden la saldó), se lee en consulta. Sin este camino, una orden que
   * saldaba su CxP no se podía anular: el botón vive solo en ese drawer.
   */
  const openBillFromPayment = async (billId: string) => {
    if (openingBillId) return;
    if (payables.some((p) => p.bill.id === billId)) {
      setConsultPayable(null);
      setSelectedBillId(billId);
      return;
    }
    setOpeningBillId(billId);
    try {
      const { payable, error } = await getPayableForBill(billId);
      if (!payable) {
        // El motivo real si la action lo da (p. ej. el gate de rol); si no, el
        // genérico, que cubre «no existe» y «la RLS la oculta».
        toast.error(error ?? "No se pudo abrir la cuenta por pagar de esta orden.");
        return;
      }
      setSelectedBillId(null);
      setConsultPayable(payable);
    } catch {
      // `payableForBill` re-lanza el error de PostgREST y acá nadie consume la
      // promesa del onClick: sin este catch, un timeout o un 500 se va como
      // unhandled rejection y la fila vuelve de «Abriendo…» a «Ver CxP» SIN
      // decir nada. Como el «Anular» de la orden vive solo en ese drawer, el
      // usuario se queda sin camino y sin explicación.
      toast.error("No se pudo abrir la cuenta por pagar de esta orden.");
    } finally {
      setOpeningBillId(null);
    }
  };

  const supplierById = new Map(suppliers.map((s) => [s.id, s]));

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
          <span className="studio-eyebrow">Finanzas · Cuentas por pagar</span>
          <h1
            className="studio-display"
            style={{ fontSize: 30, margin: "var(--s-2) 0 var(--s-2)", color: "var(--ink)" }}
          >
            Tesorería.
          </h1>
          <p
            style={{
              font: "400 13px/1.4 var(--f-sans)",
              color: "var(--ink-soft)",
              margin: 0,
              maxWidth: "62ch",
            }}
          >
            Cola de pagos sobre las cuentas por pagar a proveedores. Causa la CxP
            (con asiento), registra la orden de pago (que baja el saldo y asienta
            la salida de caja) y sigue las remesas a China.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className="studio-btn studio-btn-primary"
            onClick={() => setShowNewBill(true)}
            disabled={!canPay || suppliers.length === 0}
            title={
              suppliers.length === 0
                ? "Primero agrega un proveedor en el tab Proveedores"
                : undefined
            }
          >
            + Nueva CxP
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <KpiCard
          value={fmtMonto(kpis.porPagarUsd, { max: 0 })}
          label="Por pagar"
          sub={`${kpis.proveedoresActivos} proveedor(es) con saldo${fueraPorSinTasa(kpis.cxpSinTasa)}`}
        />
        <KpiCard
          value={fmtMonto(kpis.vencidoUsd, { max: 0 })}
          label="Vencido"
          status={hayVencidas ? { tono: "danger", texto: "Requiere pago" } : undefined}
          sub={hayVencidas ? `Requiere pago${fueraPorSinTasa(kpis.vencidasSinTasa)}` : "Sin vencidos"}
        />
        <KpiCard
          value={fmtMonto(kpis.pagadoMesUsd, { max: 0 })}
          label="Pagado en el mes"
          sub={`Órdenes de pago del mes en curso${fueraPorSinTasa(kpis.pagosMesSinTasa)}`}
        />
        <KpiCard
          value={`${kpis.proveedoresActivos}`}
          label="Proveedores activos"
          sub="Con CxP con saldo abierto"
        />
      </div>

      {/* Tabs */}
      <div
        role="group"
        aria-label="Secciones de tesorería"
        className="studio-tabs"
        style={{ marginBottom: 18 }}
      >
        {TABS.map((tDef) => {
          const active = tab === tDef.value;
          return (
            <button
              key={tDef.value}
              type="button"
              aria-pressed={active}
              data-activa={active ? "true" : undefined}
              onClick={() => { setIntento(null); setTab(tDef.value); }}
              className="studio-tab"
            >
              {tDef.label}
            </button>
          );
        })}
      </div>

      {tab === "payables" && (
        <PayablesTab
          payables={payables}
          onSelect={(id) => setSelectedBillId(id)}
          selectedId={selectedBillId}
        />
      )}

      {tab === "payments" && (
        <PaymentsTab
          payments={payments}
          totals={paymentTotals}
          onSelectBill={openBillFromPayment}
          openingBillId={openingBillId}
        />
      )}

      {tab === "previos" && <PagosPrevios billId={intento ? null : billIdPrevios} canPay={canPay} canPostBill={canPostBill} intento={intento} />}

      {tab === "suppliers" && (
        <SuppliersTab
          canEdit={canPay}
          suppliers={suppliers}
          onNew={() => setShowNewSupplier(true)}
          onEdit={(s) => setEditSupplier(s)}
        />
      )}

      {/* Drawers */}
      {selectedPayable && (
        <BillDrawer
          key={selectedPayable.bill.id}
          payable={selectedPayable}
          canPay={canPay}
          onPrevios={(id) => { closeDrawer(); setIntento(id); setTab("previos"); }}
          supplier={supplierById.get(selectedPayable.bill.supplier_id) ?? null}
          cashAccounts={cashAccounts}
          costLinks={costLinks}
          onClose={closeDrawer}
        />
      )}

      {showNewBill && (
        <NewBillDrawer
          suppliers={suppliers}
          expenseAccounts={expenseAccounts}
          costLinks={costLinks}
          tasasRecientes={tasasRecientes}
          onClose={() => setShowNewBill(false)}
        />
      )}

      {showNewSupplier && (
        <SupplierDrawer
          expenseAccounts={expenseAccounts}
          onClose={() => setShowNewSupplier(false)}
        />
      )}

      {editSupplier && (
        <SupplierDrawer
          supplier={editSupplier}
          expenseAccounts={expenseAccounts}
          onClose={() => setEditSupplier(null)}
        />
      )}
    </div>
  );
}

// ── Tab: Cuentas por pagar (cola) ──────────────────────────────

const PAYABLE_GRID = "130px 1.4fr 1fr 130px 130px 110px";

function PayablesTab({
  payables,
  onSelect,
  selectedId,
}: {
  payables: Payable[];
  onSelect: (id: string) => void;
  selectedId: string | null;
}) {
  const [stageFilter, setStageFilter] = useState<"all" | Payable["stage"]>(
    "all",
  );

  // El filtro habla el mismo idioma que la columna Estado: el `stage` derivado
  // (vencida/por vencer/parcial), no el `status` crudo de la CxP — espejo de
  // Cobranzas, para que filtro y columna no usen vocabularios distintos.
  const rows = payables.filter((p) =>
    stageFilter === "all" ? true : p.stage === stageFilter,
  );

  return (
    <>
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "flex-end",
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ minWidth: 200 }}>
          <label className="studio-label" htmlFor="tes-status">
            Estado
          </label>
          <select
            id="tes-status"
            className="studio-input"
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as "all" | Payable["stage"])
            }
          >
            <option value="all">Todas</option>
            {(["vencida", "por_vencer", "parcial"] as Payable["stage"][]).map(
              (s) => (
                <option key={s} value={s}>
                  {STAGE_META[s].label}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={payables.length === 0 ? "Sin saldos" : "Sin resultados"}
          title={
            payables.length === 0
              ? "No hay cuentas por pagar abiertas."
              : "Ninguna CxP coincide con este estado."
          }
          description={
            payables.length === 0
              ? "Cuando crees una CxP con saldo aparecerá acá para gestionar el pago."
              : "Prueba cambiar el filtro de estado."
          }
        />
      ) : (
        <div
          role="region"
          aria-label="Cuentas por pagar"
          tabIndex={0}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            overflowX: "auto",
            overscrollBehaviorX: "contain",
          }}
        >
          <div style={{ minWidth: 960 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: PAYABLE_GRID,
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
            <span>CxP</span>
            <span>Proveedor</span>
            <span>Concepto</span>
            <span style={{ textAlign: "right" }}>Saldo</span>
            <span>Vencimiento</span>
            <span style={{ textAlign: "right" }}>Estado</span>
          </div>

          {rows.map((p, i) => {
            const bill = p.bill;
            const isSel = selectedId === bill.id;
            // Tinte rojo persistente de fila solo para lo realmente crítico
            // (>30d), como Cobranzas. El "vencido Xd" en --danger ya avisa el
            // atraso temprano sin pintar toda la cola de rojo.
            const veryOverdue = (p.daysOverdue ?? 0) > 30 && p.stage !== "pagada";
            const rowClass = isSel
              ? "studio-tracking-row studio-row-selected"
              : veryOverdue
                ? "studio-tracking-row studio-row-overdue"
                : "studio-tracking-row";
            return (
              <div
                key={bill.id}
                role="button"
                tabIndex={0}
                aria-label={`Abrir la CxP ${bill.bill_code}`}
                onClick={() => onSelect(bill.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(bill.id);
                  }
                }}
                className={rowClass}
                style={{
                  display: "grid",
                  gridTemplateColumns: PAYABLE_GRID,
                  gap: 12,
                  padding: "14px 20px",
                  borderTop: i > 0 ? "1px solid var(--border)" : 0,
                  alignItems: "center",
                  cursor: "pointer",
                }}
              >
                <span
                  style={{
                    font: "700 12px/1 var(--f-mono)",
                    color: "var(--ink)",
                    letterSpacing: "0.02em",
                  }}
                >
                  {bill.bill_code}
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
                    {bill.supplier_name}
                  </div>
                  {bill.currency !== "USD" && (
                    <div
                      style={{
                        font: "600 10.5px/1 var(--f-mono)",
                        color: "var(--ink-soft)",
                        marginTop: 3,
                      }}
                    >
                      {bill.currency}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    font: "500 12px/1.3 var(--f-sans)",
                    color: "var(--ink-soft)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {bill.concept ?? "—"}
                </div>
                <span
                  style={{
                    font: "800 12.5px/1 var(--f-mono)",
                    color: "var(--ink)",
                    textAlign: "right",
                  }}
                >
                  {cifraTesoreria(p.balanceUsd, p.balance, bill.currency).texto}
                  {p.balanceUsd === null && <EtiquetaSinTasa />}
                </span>
                <div>
                  <div
                    style={{
                      font: "500 11px/1 var(--f-mono)",
                      color: "var(--ink-soft)",
                    }}
                  >
                    {bill.due_date}
                  </div>
                  {p.daysOverdue != null && (
                    <div
                      style={{
                        font: "700 10px/1 var(--f-sans)",
                        color:
                          p.daysOverdue > 0 ? "var(--danger)" : "var(--ink-soft)",
                        marginTop: 3,
                      }}
                    >
                      {p.daysOverdue > 0
                        ? `vencido ${p.daysOverdue}d`
                        : p.daysOverdue === 0
                          ? "vence hoy"
                          : `en ${Math.abs(p.daysOverdue)}d`}
                    </div>
                  )}
                </div>
                <span style={{ textAlign: "right" }}>
                  <Badge tone={stageTone(p.stage)} size="sm">
                    {stageLabel(p.stage)}
                  </Badge>
                </span>
              </div>
            );
          })}
          </div>
        </div>
      )}
    </>
  );
}

// ── Tab: Pagos ─────────────────────────────────────────────────

const PAYMENT_GRID = "130px 100px 1.4fr 120px 130px 120px 70px";

function PaymentsTab({
  payments,
  totals,
  onSelectBill,
  openingBillId,
}: {
  payments: SupplierPaymentView[];
  totals: PaymentTotalsUsd;
  /** Abre la CxP de la orden. Es el único camino para anular una orden que saldó su CxP (SDD-0494). */
  onSelectBill: (billId: string) => void;
  openingBillId: string | null;
}) {
  const remesas = payments.filter((p) =>
    isChinaRemittance(p.method, p.currency),
  );

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 14,
          marginBottom: 18,
        }}
      >
        <KpiCard
          value={fmtMonto(totals.pagadoUsd, { max: 0 })}
          label="Pagado (histórico)"
          sub={`${payments.length} orden(es) de pago${fueraPorSinTasa(totals.pagadoSinTasa)}`}
        />
        <KpiCard
          value={fmtMonto(totals.remesasUsd, { max: 0 })}
          label="Remesas a China"
          sub={`${remesas.length} orden(es) USDT / CNY / Alipay${fueraPorSinTasa(totals.remesasSinTasa)}`}
        />
      </div>

      {payments.length === 0 ? (
        <EmptyState
          eyebrow="Sin pagos"
          title="Todavía no se registraron órdenes de pago."
          description="Registra un pago desde una CxP (tab Cuentas por pagar) para que aparezca acá."
        />
      ) : (
        <div
          role="region"
          aria-label="Pagos a proveedores"
          tabIndex={0}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            overflowX: "auto",
            overscrollBehaviorX: "contain",
          }}
        >
          <div style={{ minWidth: 960 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: PAYMENT_GRID,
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
            <span>Orden</span>
            <span>Fecha</span>
            <span>Proveedor</span>
            <span>Método</span>
            <span style={{ textAlign: "right" }}>Monto</span>
            <span>CxP origen</span>
            <span style={{ textAlign: "right" }}>Asiento</span>
          </div>

          {payments.map((p, i) => (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              aria-busy={openingBillId === p.bill_id || undefined}
              // Sin el label, el nombre accesible sería el texto de las siete
              // celdas encadenado; con él, la fila se anuncia por lo que hace.
              aria-label={`Abrir la CxP de la orden ${p.payment_code}`}
              title={`Abrir la CxP de la orden ${p.payment_code}`}
              // La misma clase que la fila del tab «Cuentas por pagar»: trae
              // hover y focus-visible. El fondo NO va inline, o ganaría por
              // especificidad sobre ese :hover.
              className="studio-tracking-row"
              onClick={() => onSelectBill(p.bill_id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectBill(p.bill_id);
                }
              }}
              style={{
                display: "grid",
                gridTemplateColumns: PAYMENT_GRID,
                gap: 12,
                padding: "14px 20px",
                borderTop: i > 0 ? "1px solid var(--border)" : 0,
                alignItems: "center",
                cursor: "pointer",
                opacity: openingBillId === p.bill_id ? 0.6 : 1,
              }}
            >
              <span
                style={{ font: "700 12px/1 var(--f-mono)", color: "var(--ink)" }}
              >
                {p.payment_code}
              </span>
              <span
                style={{
                  font: "500 11px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                }}
              >
                {p.paid_at}
              </span>
              <span
                style={{
                  font: "600 12px/1.3 var(--f-sans)",
                  color: "var(--ink)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {p.supplier_name}
              </span>
              <span>
                {isChinaRemittance(p.method, p.currency) ? (
                  <Badge tone="neutral" size="sm">
                    {paymentMethodLabel(p.method)}
                  </Badge>
                ) : (
                  <span
                    style={{
                      font: "500 11.5px/1 var(--f-sans)",
                      color: "var(--ink-soft)",
                    }}
                  >
                    {paymentMethodLabel(p.method)}
                  </span>
                )}
              </span>
              <span
                style={{
                  font: "800 12.5px/1 var(--f-mono)",
                  color: "var(--ink)",
                  textAlign: "right",
                }}
              >
                {cifraTesoreria(p.amount_usd, p.amount, p.currency).texto}
                {p.amount_usd === null ? (
                  <EtiquetaSinTasa />
                ) : p.currency !== "USD" && (
                  <span
                    style={{
                      display: "block",
                      font: "500 9.5px/1 var(--f-mono)",
                      color: "var(--ink-soft)",
                      marginTop: 2,
                    }}
                  >
                    orig. {p.currency}
                  </span>
                )}
              </span>
              {/* Afordancia del clic: la fila abre la CxP, y es el único
                  camino para anular esta orden si saldó su CxP (SDD-0494). */}
              <span
                style={{
                  font: "600 10.5px/1 var(--f-sans)",
                  color: "var(--accion-text)",
                }}
              >
                {openingBillId === p.bill_id ? "Abriendo…" : "Ver CxP"}
              </span>
              <span style={{ textAlign: "right" }}>
                {p.journal_entry_id ? (
                  <Badge tone="success" size="sm">
                    Sí
                  </Badge>
                ) : (
                  <span
                    style={{
                      font: "500 11px/1 var(--f-sans)",
                      color: "var(--ink-soft)",
                    }}
                  >
                    —
                  </span>
                )}
              </span>
            </div>
          ))}
          </div>
        </div>
      )}
    </>
  );
}

// ── Tab: Proveedores ───────────────────────────────────────────

const SUPPLIER_GRID = "120px 1.4fr 130px 90px 1fr 100px";

function SuppliersTab({
  canEdit,
  suppliers,
  onNew,
  onEdit,
}: {
  suppliers: Supplier[];
  canEdit: boolean;
  onNew: () => void;
  onEdit: (s: Supplier) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const rows =
    typeFilter === "all"
      ? suppliers
      : suppliers.filter((s) => s.type === typeFilter);

  return (
    <>
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ minWidth: 200 }}>
          <label className="studio-label" htmlFor="tes-sup-type">
            Tipo
          </label>
          <select
            id="tes-sup-type"
            className="studio-input"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">Todos</option>
            {SUPPLIER_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="studio-btn studio-btn-primary"
          disabled={!canEdit}
          onClick={onNew}
        >
          + Nuevo proveedor
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={suppliers.length === 0 ? "Sin proveedores" : "Sin resultados"}
          title={
            suppliers.length === 0
              ? "Todavía no hay proveedores."
              : "Ningún proveedor coincide con este tipo."
          }
          description={
            suppliers.length === 0
              ? "Agrega tu primer proveedor (naviera, agente, proveedor CN) para empezar a cargar cuentas por pagar."
              : "Prueba cambiar el filtro de tipo."
          }
          action={
            canEdit && suppliers.length === 0 ? (
              <button
                type="button"
                className="studio-btn studio-btn-primary"
                onClick={onNew}
              >
                + Nuevo proveedor
              </button>
            ) : undefined
          }
        />
      ) : (
        <div
          role="region"
          aria-label="Proveedores"
          tabIndex={0}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            overflowX: "auto",
            overscrollBehaviorX: "contain",
          }}
        >
          <div style={{ minWidth: 880 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: SUPPLIER_GRID,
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
            <span>Código</span>
            <span>Nombre</span>
            <span>Tipo</span>
            <span>País</span>
            <span>Canal de pago</span>
            <span style={{ textAlign: "right" }}></span>
          </div>

          {rows.map((s, i) => (
            <div
              key={s.id}
              style={{
                display: "grid",
                gridTemplateColumns: SUPPLIER_GRID,
                gap: 12,
                padding: "14px 20px",
                borderTop: i > 0 ? "1px solid var(--border)" : 0,
                alignItems: "center",
              }}
            >
              <span
                style={{ font: "700 12px/1 var(--f-mono)", color: "var(--ink)" }}
              >
                {s.supplier_code}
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
                  {s.name}
                </div>
                {s.name_cn && (
                  <div
                    style={{
                      font: "500 11px/1.3 var(--f-cn)",
                      color: "var(--ink-soft)",
                      marginTop: 2,
                    }}
                  >
                    {s.name_cn}
                  </div>
                )}
              </div>
              <span>
                <Badge tone="neutral" size="sm">
                  {supplierTypeLabel(s.type, s.country)}
                </Badge>
              </span>
              <span
                style={{
                  font: "600 11.5px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                }}
              >
                {s.country}
              </span>
              <span
                style={{
                  font: "500 12px/1.3 var(--f-sans)",
                  color: "var(--ink-soft)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {s.payment_channel ?? "—"}
              </span>
              <span style={{ textAlign: "right" }}>
                <button
                  type="button"
                  className="studio-btn studio-btn-ghost studio-btn-sm"
                  disabled={!canEdit}
                  onClick={() => onEdit(s)}
                >
                  Editar
                </button>
              </span>
            </div>
          ))}
          </div>
        </div>
      )}
    </>
  );
}

// ── Helpers de stage (cola CxP) ────────────────────────────────

const STAGE_META: Record<
  Payable["stage"],
  { label: string; tone: "success" | "danger" | "warning" | "info" | "neutral" }
> = {
  vencida: { label: "Vencida", tone: "danger" },
  por_vencer: { label: "Por vencer", tone: "warning" },
  parcial: { label: "Parcial", tone: "info" },
  pagada: { label: "Pagada", tone: "success" },
};

function stageLabel(stage: Payable["stage"]): string {
  return STAGE_META[stage].label;
}
function stageTone(
  stage: Payable["stage"],
): "success" | "danger" | "warning" | "info" | "neutral" {
  return STAGE_META[stage].tone;
}
