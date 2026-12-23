"use client";

/**
 * Orquestador client del módulo Cobranzas (SDD-0041 + SDD-0068).
 *
 * Header + 4 KPIs (Por cobrar · Vencido · En promesa · Tasa de cobro) +
 * card de separación de fondos del mandato (third_party vs local_revenue,
 * insumo de la rendición SDD-D) + bandeja "Sin identificar" (pagos
 * recibido_sin_ref con acción Identificar) + filtro por stage + cola de CxC
 * (tabla con aging + stage) + drawer del receivable (registrar cobro con
 * pagador / gestión + historial con links al recibo imprimible).
 *
 * La cola se deriva de las facturas con saldo (no es una tabla). El stage
 * (vencido/promesa/contactado/al-día/pagado) se calcula server-side.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/app/studio/_components/icons";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard, KpiEstado } from "@/app/studio/_components/ui/KpiCard";
import { EquivalenteBs } from "@/app/studio/_components/EquivalenteBs";
import { equivalenteEnBs, type TasaReferencial } from "@/lib/shared/equivalente-bs";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import {
  applicationStatusLabel,
  applicationStatusTone,
  COB_STAGES,
  collectionKindLabel,
  fundClassLabel,
  fundClassTone,
  paymentMethodLabel,
  stageLabel,
  stageTone,
  type PaymentReceipt,
  type ReceivableStage,
} from "@/lib/studio/payment-types";
import type {
  CollectionKpis,
  FundsSeparation,
  Receivable,
} from "@/lib/studio/payment-queries";
import { CobranzaDrawer, accionesCobroCobranzas, type CashAccountOption } from "./CobranzaDrawer";
import { ConstanciasFueraDeLaCola } from "@/lib/studio/collections/CobroManualRecovery";
import { IdentifyPaymentDrawer } from "./IdentifyPaymentDrawer";
import { UnidentifiedPaymentDrawer } from "./UnidentifiedPaymentDrawer";
import { RecordatoriosDrawer } from "./RecordatoriosDrawer";
import { fmtMonto, fmtUsd } from "@/lib/money";
import { fmtDocEnDolares } from "@/lib/shared/montos-en-dolares";
import { kpiSubSinTasa } from "@/app/studio/_components/KpiSubSinTasa";

type StageFilter = "all" | "open" | ReceivableStage;

const STAGE_FILTERS: { value: StageFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "open", label: "Solo abiertas" },
  ...(Object.keys(COB_STAGES) as ReceivableStage[]).map((k) => ({
    value: k as StageFilter,
    label: COB_STAGES[k].label,
  })),
];

// SDD-0603 · tramo 5c: la última columna es «Abrir», sin rótulo propio.
const GRID = "130px 1.4fr 110px 130px 1fr 120px 92px";

export function CobranzasClient({
  receivables,
  kpis,
  cashAccounts,
  unidentified,
  separation,
  hoy,
  tasaHoy = null,
}: {
  receivables: Receivable[];
  kpis: CollectionKpis;
  cashAccounts: CashAccountOption[];
  unidentified: PaymentReceipt[];
  separation: FundsSeparation;
  /** SDD-0629 · «hoy» en Caracas, para la tasa del saldo abierto. */
  hoy?: string;
  /** SDD-0629 · tasa VES de hoy (o la última anterior); null si no hay. */
  tasaHoy?: TasaReferencial | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  // SDD-0687 §23 · un vencido sin tasa también requiere cobro, aunque no sume.
  const hayVencido =
    kpis.vencido > 0 || (kpis.sinTasa?.vencido ?? []).length > 0;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUnidentified, setShowUnidentified] = useState(false);
  const [showRecordatorios, setShowRecordatorios] = useState(false);
  const [identifying, setIdentifying] = useState<PaymentReceipt | null>(null);

  const rows = receivables.filter((r) =>
    stageFilter === "all"
      ? true
      : stageFilter === "open"
        ? r.stage !== "pagado"
        : r.stage === stageFilter,
  );

  const selected =
    selectedId != null
      ? receivables.find((r) => r.invoice.id === selectedId) ?? null
      : null;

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
          <span className="studio-eyebrow">Finanzas · Cuentas por cobrar</span>
          <h1
            className="studio-display"
            style={{ fontSize: 30, margin: "var(--s-2) 0 var(--s-2)", color: "var(--ink)" }}
          >
            Cobranzas.
          </h1>
          <p
            style={{
              font: "400 13px/1.4 var(--f-sans)",
              color: "var(--ink-soft)",
              margin: 0,
              maxWidth: "62ch",
            }}
          >
            Cola de cobranza sobre las facturas con saldo. Registra cobros (con
            recibo y asiento), sigue promesas de pago y la gestión queda en el
            historial.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {/* SDD-0289 · el CSV trae el conjunto COMPLETO (paginado), no las
              filas que la pantalla tiene cargadas. */}
          <a
            href="/api/studio/operativo/export?tipo=cobranzas"
            className="studio-btn studio-btn-ghost"
            title="Descarga la cola de cobranza en CSV"
          >
            Exportar
          </a>
          <button
            type="button"
            className="studio-btn studio-btn-ghost"
            onClick={() => setShowRecordatorios(true)}
            title="Revisa la lista antes de enviar"
          >
            Recordatorio masivo
          </button>
          <button
            type="button"
            className="studio-btn studio-btn-primary"
            onClick={() => setShowUnidentified(true)}
          >
            <span style={{ display: "inline-flex" }}>{Icon.plus(14)}</span>
            Pago sin identificar
          </button>
        </div>
      </div>

      {/* KPIs · SDD-0687 §20: la cifra grande es solo USD; las otras monedas
          van aparte, en la suya y sin convertir. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <KpiCard
          value={fmtMonto(kpis.porCobrar, { max: 0 })}
          label="Por cobrar"
          sub={kpiSubSinTasa(`${kpis.casos} caso(s) abierto(s)`, kpis.sinTasa?.porCobrar)}
        />
        <KpiCard
          value={fmtMonto(kpis.vencido, { max: 0 })}
          label="Vencido"
          status={hayVencido ? { tono: "danger", texto: "Requiere cobro" } : undefined}
          sub={kpiSubSinTasa(
            hayVencido ? "Requiere gestión" : "Sin vencidos",
            kpis.sinTasa?.vencido,
          )}
        />
        <KpiCard
          value={fmtMonto(kpis.enPromesa, { max: 0 })}
          label="En promesa de pago"
          sub={kpiSubSinTasa("Comprometido por el cliente", kpis.sinTasa?.enPromesa)}
        />
        <KpiCard
          value={kpis.tasaCobro === null ? "—" : `${kpis.tasaCobro}%`}
          label="Tasa de cobro"
          status={
            kpis.tasaCobro !== null && kpis.tasaCobro >= 80
              ? { tono: "success", texto: "Meta cumplida" }
              : undefined
          }
          sub={
            kpis.casosSinTasa > 0
              ? `${kpis.tasaCobro === null ? "Sin tasa para medirla" : "Al día sobre el total por cobrar"} · ${kpis.casosSinTasa} sin tasa`
              : "Al día sobre el total por cobrar"
          }
        />
      </div>

      {/* SDD-0629 · equivalente en Bs del saldo abierto, solo vista. */}
      {hoy && kpis.casos > 0 && (
        <BsPorCobrar
          porCobrarUsd={kpis.porCobrarUsd}
          casosSinTasa={kpis.casosSinTasa}
          hoy={hoy}
          tasaHoy={tasaHoy}
        />
      )}

      {/* Separación de fondos del mandato (SDD-0068 · insumo de SDD-D) */}
      <FundsSeparationCard separation={separation} />

      {/* Pagos sin identificar (recibido_sin_ref · cláusula 7.3) */}
      {unidentified.length > 0 && (
        <UnidentifiedSection
          receipts={unidentified}
          onIdentify={(r) => setIdentifying(r)}
        />
      )}

      {/* Filtro por stage */}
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
          <label className="studio-label" htmlFor="cob-stage">
            Estado
          </label>
          <select
            id="cob-stage"
            className="studio-input"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as StageFilter)}
          >
            {STAGE_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ConstanciasFueraDeLaCola acciones={accionesCobroCobranzas} visibles={receivables.map(({ invoice }) => invoice.id)} />

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={receivables.length === 0 ? "Sin saldos" : "Sin resultados"}
          title={
            receivables.length === 0
              ? "No hay facturas con saldo por cobrar."
              : "Ninguna factura coincide con este estado."
          }
          description={
            receivables.length === 0
              ? "Cuando emitas facturas, las que tengan saldo aparecerán acá para gestionar el cobro."
              : "Prueba cambiar el filtro de estado."
          }
        />
      ) : (
        <ReceivablesTable
          rows={rows}
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
        />
      )}

      {selected && (
        <CobranzaDrawer
          receivable={selected}
          cashAccounts={cashAccounts}
          hoy={hoy}
          tasaHoy={tasaHoy}
          onClose={() => setSelectedId(null)}
        />
      )}

      {showRecordatorios && (
        <RecordatoriosDrawer
          onClose={() => setShowRecordatorios(false)}
          onDone={(msg) => toast.success(msg)}
        />
      )}

      {showUnidentified && (
        <UnidentifiedPaymentDrawer
          cashAccounts={cashAccounts}
          onClose={() => setShowUnidentified(false)}
          onDone={(receiptCode) => {
            toast.success(
              `Pago sin identificar registrado${receiptCode ? ` · recibo ${receiptCode}` : ""}`,
              receiptCode
                ? {
                    link: {
                      href: `/studio/cobranzas/recibo/${encodeURIComponent(receiptCode)}`,
                      label: "Ver recibo",
                    },
                  }
                : undefined,
            );
            setShowUnidentified(false);
            router.refresh();
          }}
        />
      )}

      {identifying && (
        <IdentifyPaymentDrawer
          receipt={identifying}
          receivables={receivables}
          onClose={() => setIdentifying(null)}
          onDone={(invoiceCode, fullyPaid) => {
            toast.success(
              `Pago ${identifying.receipt_code} identificado${invoiceCode ? ` · aplicado a ${invoiceCode}` : ""}${fullyPaid ? " · factura saldada" : ""}`,
              {
                link: {
                  href: `/studio/cobranzas/recibo/${encodeURIComponent(identifying.receipt_code)}`,
                  label: "Ver recibo",
                },
              },
            );
            setIdentifying(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/**
 * SDD-0629 · El saldo abierto en USD y su equivalente en Bs con la tasa del día.
 * Solo vista: no cambia la cola, los KPI ni nada contable.
 */
function BsPorCobrar({
  porCobrarUsd,
  casosSinTasa,
  hoy,
  tasaHoy,
}: {
  porCobrarUsd: number;
  casosSinTasa: number;
  hoy: string;
  tasaHoy: TasaReferencial | null;
}) {
  const eq = equivalenteEnBs({ amount: porCobrarUsd, currency: "USD", tasa: tasaHoy, fechaPedida: hoy });
  return (
    <section
      aria-label="Saldo por cobrar en bolívares"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        padding: "var(--s-3) var(--s-4)",
        marginBottom: 20,
        display: "flex",
        gap: 24,
        flexWrap: "wrap",
        alignItems: "flex-start",
      }}
    >
      <div>
        <div style={{ font: "700 9.5px/1.3 var(--f-sans)", color: "var(--ink-soft)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
          Por cobrar en USD
        </div>
        <div style={{ font: "700 18px/1.2 var(--f-mono)", color: "var(--ink)", marginTop: 4 }}>
          {fmtUsd(porCobrarUsd)}
        </div>
        {casosSinTasa > 0 && (
          <div style={{ font: "500 11px/1.4 var(--f-sans)", color: "var(--ink-soft)", marginTop: 2 }}>
            {casosSinTasa} caso{casosSinTasa === 1 ? "" : "s"} sin tasa fuera de este total.
          </div>
        )}
      </div>
      <div style={{ flex: 1, minWidth: 220 }}>
        <EquivalenteBs eq={eq} leyenda />
      </div>
    </section>
  );
}

/**
 * Card de separación de fondos (SDD-0068): lo recaudado del período por
 * clase — fondos de terceros (Operadora) vs ingreso local (DTD Services) —
 * normalizado a USD. Insumo directo de la rendición quincenal (SDD-D).
 */
function FundsSeparationCard({ separation }: { separation: FundsSeparation }) {
  const sinTasa = separation.sinTasaCount ?? 0;
  return (
    <section
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        padding: "var(--s-4) var(--s-5)",
        marginBottom: 20,
      }}
    >
      {sinTasa > 0 && <p style={{ font: "500 12px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "0 0 var(--s-3)" }}>
        Conversión incompleta · subtotales conocidos · {sinTasa} cobro{sinTasa === 1 ? "" : "s"} sin tasa.
      </p>}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <span className="studio-eyebrow">Separación de fondos · mandato</span>
        <span
          style={{
            font: "500 10.5px/1 var(--f-mono)",
            color: "var(--ink-soft)",
          }}
        >
          {separation.from} → {separation.to} · USD
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 14,
        }}
      >
        <div>
          <div
            style={{
              font: "800 20px/1 var(--f-mono)",
              color: "var(--ink)",
            }}
          >
            {fmtUsd(separation.thirdPartyUsd)}
          </div>
          <div
            style={{
              font: "600 11px/1.4 var(--f-sans)",
              color: "var(--ink-soft)",
              marginTop: 5,
            }}
          >
            Fondos de terceros · recaudado por cuenta de la Operadora
          </div>
        </div>
        <div>
          <div
            style={{
              font: "800 20px/1 var(--f-mono)",
              color: "var(--ink)",
            }}
          >
            {fmtUsd(separation.localRevenueUsd)}
          </div>
          <div
            style={{
              font: "600 11px/1.4 var(--f-sans)",
              color: "var(--ink-soft)",
              marginTop: 5,
            }}
          >
            Ingreso local · servicios de DTD Services
          </div>
        </div>
        <div>
          <div
            style={{
              font: "800 20px/1 var(--f-mono)",
              color: "var(--ink)",
            }}
          >
            {fmtUsd(separation.unidentifiedUsd)}
          </div>
          {separation.unidentifiedUsd > 0 && (
            <div style={{ marginTop: 6 }}>
              <KpiEstado status={{ tono: "warning", texto: "Requiere revisión" }} />
            </div>
          )}
          <div
            style={{
              font: "600 11px/1.4 var(--f-sans)",
              color: "var(--ink-soft)",
              marginTop: 5,
            }}
          >
            Sin identificar · {separation.unidentifiedCount} pago(s) en cuenta
            puente
          </div>
        </div>
      </div>
    </section>
  );
}

/** Bandeja de pagos sin identificar, con acción Identificar + link al recibo. */
function UnidentifiedSection({
  receipts,
  onIdentify,
}: {
  receipts: PaymentReceipt[];
  onIdentify: (r: PaymentReceipt) => void;
}) {
  return (
    <section
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        overflow: "hidden",
        marginBottom: 20,
      }}
    >
      {/* SDD-0603 · tramo 5c (BD-037): lo que avisa es una franja plana; la
          bandeja deja el contorno dorado y su encabezado pasa a <Aviso>. */}
      <div style={{ borderBottom: "1px solid var(--border)" }}>
        <Aviso tono="atencion" compacto titulo={`Sin identificar · ${receipts.length}`}>
          Fondos en cuenta sin cruce — no liberan ni suspenden plazos hasta
          identificarse (cláusula 7.3).
        </Aviso>
      </div>
      {receipts.map((r, i) => (
        <div
          key={r.id}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "var(--s-3) var(--s-5)",
            borderTop: i > 0 ? "1px solid var(--border)" : 0,
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              font: "700 12px/1 var(--f-mono)",
              color: "var(--ink)",
            }}
          >
            {r.receipt_code}
          </span>
          <Badge tone={applicationStatusTone(r.application_status)} size="sm">
            {applicationStatusLabel(r.application_status)}
          </Badge>
          <Badge tone={fundClassTone(r.fund_class)} size="sm">
            {fundClassLabel(r.fund_class)}
          </Badge>
          <span
            style={{
              font: "500 11px/1.3 var(--f-sans)",
              color: "var(--ink-soft)",
              flex: 1,
              minWidth: 160,
            }}
          >
            {paymentMethodLabel(r.method)} · recibido el {r.received_at}
            {r.reference ? ` · ref ${r.reference}` : ""}
          </span>
          <span
            style={{
              font: "800 13px/1 var(--f-mono)",
              color: "var(--ink)",
            }}
          >
            {fmtDocEnDolares(r.amount, r)}
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <Link
              href={`/studio/cobranzas/recibo/${encodeURIComponent(r.receipt_code)}`}
              className="studio-btn studio-btn-ghost studio-btn-xs"
            >
              Ver recibo
            </Link>
            <button
              type="button"
              className="studio-btn studio-btn-primary studio-btn-xs"
              onClick={() => onIdentify(r)}
            >
              Identificar
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

function ReceivablesTable({
  rows,
  selectedId,
  onSelect,
}: {
  rows: Receivable[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      role="region"
      aria-label="Cola de cobranza"
      tabIndex={0}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        overflowX: "auto",
        overscrollBehaviorX: "contain",
      }}
    >
      <div style={{ minWidth: 1040 }}>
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
        <span>Factura</span>
        <span>Cliente</span>
        <span style={{ textAlign: "right" }}>Saldo</span>
        <span>Vencimiento</span>
        <span>Última gestión</span>
        <span style={{ textAlign: "right" }}>Estado</span>
        <span aria-hidden="true" />
      </div>

      {rows.map((r, i) => {
        const inv = r.invoice;
        const isSel = selectedId === inv.id;
        const veryOverdue = (r.daysOverdue ?? 0) > 30 && r.stage !== "pagado";
        // Tintes persistentes vía modifiers en studio.css. Usamos
        // studio-row-hover (no studio-tracking-row: la apertura tiene botón
        // propio «Abrir» y la fila no debe pintar otro chevron) y conservamos
        // hover + focus-visible (:hover/:focus gana por especificidad sobre
        // los modifiers).
        const rowClass = isSel
          ? "studio-row-hover studio-row-selected"
          : veryOverdue
            ? "studio-row-hover studio-row-overdue"
            : "studio-row-hover";
        return (
          // SDD-0603 · tramo 5c: la fila sigue abriendo con el ratón, pero
          // sale del orden de Tab; la parada de teclado es «Abrir».
          <div
            key={inv.id}
            data-row-id={inv.invoice_code}
            tabIndex={-1}
            onClick={() => onSelect(inv.id)}
            className={rowClass}
            style={{
              display: "grid",
              gridTemplateColumns: GRID,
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
              {inv.invoice_code}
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
                font: "800 12.5px/1 var(--f-mono)",
                color: "var(--ink)",
                textAlign: "right",
              }}
            >
              {fmtDocEnDolares(r.balance, inv)}
            </span>
            <div>
              <div
                style={{
                  font: "500 11px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                }}
              >
                {inv.due_date ?? "—"}
              </div>
              {r.daysOverdue != null && (
                <div
                  style={{
                    font: "700 10px/1 var(--f-sans)",
                    color: r.daysOverdue > 0 ? "var(--danger)" : "var(--ink-soft)",
                    marginTop: 3,
                  }}
                >
                  {r.daysOverdue > 0
                    ? `vencido ${r.daysOverdue}d`
                    : r.daysOverdue === 0
                      ? "vence hoy"
                      : `en ${Math.abs(r.daysOverdue)}d`}
                </div>
              )}
            </div>
            <div style={{ overflow: "hidden" }}>
              {r.lastActivity ? (
                <>
                  <div
                    style={{
                      font: "600 11.5px/1.2 var(--f-sans)",
                      color: "var(--ink)",
                    }}
                  >
                    {collectionKindLabel(r.lastActivity.kind)}
                  </div>
                  <div
                    style={{
                      font: "500 10px/1.2 var(--f-mono)",
                      color: "var(--ink-soft)",
                      marginTop: 2,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {r.lastActivity.created_at.slice(0, 10)}
                  </div>
                </>
              ) : (
                <span
                  style={{
                    font: "500 11px/1 var(--f-sans)",
                    color: "var(--ink-soft)",
                  }}
                >
                  Sin gestión
                </span>
              )}
            </div>
            <span style={{ textAlign: "right" }}>
              <Badge tone={stageTone(r.stage)} size="sm">
                {stageLabel(r.stage)}
              </Badge>
            </span>
            <button
              type="button"
              className="studio-btn studio-btn-ghost studio-btn-sm"
              aria-label={`Abrir factura ${inv.invoice_code}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(inv.id);
              }}
              style={{ justifySelf: "end" }}
            >
              Abrir
              {Icon.chevR(14)}
            </button>
          </div>
        );
      })}
      </div>
    </div>
  );
}
