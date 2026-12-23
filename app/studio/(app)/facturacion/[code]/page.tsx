/**
 * Detalle de factura — card total navy + desglose IVA + datos + acciones +
 * recibos de cobranza con link al imprimible (SDD-0068).
 *
 * SDD-0021. Server component lee la factura por code. Las acciones (emitir,
 * registrar pago, anular, editar) se delegan al InvoiceDetailClient.
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/app/studio/_components/ui/Migas";
import { CopiarCodigo } from "@/app/studio/_components/ui/CopiarCodigo";
import { KpiEstado } from "@/app/studio/_components/ui/KpiCard";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { getInvoiceByCode } from "@/lib/studio/invoice-queries";
import { getFiscalSettingsSafe } from "@/lib/studio/fiscal/queries";
import {
  strandedCreditsForInvoice,
  type StrandedCreditOnInvoice,
} from "@/lib/studio/fidelizacion/referral-credit-queries";
import { listCashAccounts, listReceipts, receiptCodesByReport } from "@/lib/studio/payment-queries";
import { listInvoiceReports } from "@/lib/portal/payment-report-queries";
import { createProofSignedUrl } from "@/lib/portal/payment-proof";
import {
  StudioInvoicePaymentReports,
  type ReportWithProof,
} from "../_components/StudioInvoicePaymentReports";
import {
  computeBalance,
  currencyLabel,
  displayStatus,
  isOverdue,
  statusBadgeTone,
  statusLabel,
} from "@/lib/studio/invoice-types";
import {
  applicationStatusLabel,
  applicationStatusTone,
  fundClassLabel,
  fundClassTone,
  paymentMethodLabel,
} from "@/lib/studio/payment-types";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { fmtMedida, fmtNumero, fmtTasa, fmtUsd } from "@/lib/money";
import { fmtDocEnDolares } from "@/lib/shared/montos-en-dolares";
import { etiquetaTasaFactura } from "@/lib/shared/tasa-fuente";
import { InvoiceDetailClient } from "../_components/InvoiceDetailClient";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { EquivalenteBs } from "@/app/studio/_components/EquivalenteBs";
import { tasasVesPorFecha } from "@/lib/studio/fx-rates";
import { equivalenteEnBs, LEYENDA_BS_REFERENCIAL } from "@/lib/shared/equivalente-bs";
import { todayCaracasISO } from "@/lib/studio/bitacora/dates";
import { codigoNotaEntrega } from "@/lib/studio/invoice-numbering";
import {
  markboxCoincide,
  shippingMarkDeNota,
  type ShippingMarkDeNota,
} from "@/lib/studio/markbox-history-queries";

export const metadata = { title: "Detalle nota de entrega" };

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  // SDD-0624: el gate va también en la página, no sólo en el layout: un
  // layout compartido no se vuelve a ejecutar en la navegación parcial.
  await requireModuleView("invoices");

  const { code } = await params;
  const supabase = await createClient();

  const [invoice, ivaRow, cashAccounts, fiscal] = await Promise.all([
    getInvoiceByCode(supabase, code),
    supabase.from("tenants").select("iva_enabled").maybeSingle(),
    listCashAccounts(supabase),
    getFiscalSettingsSafe(supabase),
  ]);
  if (!invoice) notFound();

  // SDD-0728: código visible INMUTABLE (el guardado en la nota) y el historial
  // de Shipping Mark del cliente frente al sellado en la caja.
  const shippingMark = await shippingMarkDeNota(
    supabase,
    invoice.tenant_id,
    invoice.client_markbox,
  );
  const codigoVisible = codigoNotaEntrega(invoice.invoice_code);

  // Recibos de cobranza de la factura (SDD-0068) — con link al imprimible.
  const receipts = await listReceipts(supabase, { invoiceId: invoice.id });

  /**
   * SDD-0495 · Créditos de referido que quedaron 'aplicado' colgados de esta
   * factura anulada porque la reversión de `voidInvoice` no pudo hacerse.
   *
   * Sólo si está ANULADA: sobre una factura viva, un crédito 'aplicado' es el
   * estado normal, no una anomalía.
   *
   * Gate: `facturacion/layout.tsx` ya exige `requireModuleView("invoices")`
   * (accounting + admin), el mismo rol que anula. No hace falta —ni cabe— un
   * gate propio: no es una action, es la misma lectura de la pantalla.
   */
  const strandedCredits: StrandedCreditOnInvoice[] =
    invoice.status === "anulada"
      ? await strandedCreditsForInvoice(supabase, invoice.id)
      : [];

  // Reportes de pago del cliente (SDD-0134) + URL firmada del comprobante (admin).
  const reports = await listInvoiceReports(supabase, {
    tenantId: invoice.tenant_id,
    invoiceId: invoice.id,
  });
  // SDD-0630: el recibo que creó cada confirmación (vacío sin la migración 0537).
  const reportReceipts = await receiptCodesByReport(
    supabase,
    (reports ?? []).filter((r) => r.status === "confirmado").map((r) => r.id),
  );
  let reportItems: ReportWithProof[] | null = reports?.map((report) => ({
    report,
    proofUrl: null,
    receiptCode: reportReceipts.get(report.id) ?? null,
  })) ?? null;
  if (reports?.some((r) => r.proofPath)) {
    const admin = createAdminClient();
    reportItems = await Promise.all(
      reports.map(async (report) => ({
        report,
        receiptCode: reportReceipts.get(report.id) ?? null,
        proofUrl: report.proofPath
          ? await createProofSignedUrl(admin, report.proofPath, {
              tenantId: invoice.tenant_id,
              invoiceId: invoice.id,
              reportId: report.id,
            })
          : null,
      })),
    );
  }

  const ivaOn = (ivaRow.data as { iva_enabled?: boolean } | null)?.iva_enabled ?? false;
  const ds = displayStatus(invoice);
  const overdue = isOverdue(invoice);
  const balance = computeBalance(invoice);
  const hasIvaBreakdown = Number(invoice.iva_rate) > 0;

  // SDD-0629 · equivalente en Bs, solo vista. El total, con la tasa del día de
  // emisión (un borrador todavía no tiene: la de hoy); el saldo, con la de hoy.
  const hoy = todayCaracasISO();
  const fechaTotal = invoice.issued_at?.slice(0, 10) || hoy;
  const tasas = await tasasVesPorFecha(supabase, invoice.tenant_id, [fechaTotal, hoy]);
  const bsTotal = equivalenteEnBs({
    amount: invoice.total_amount,
    currency: invoice.currency,
    tasa: tasas.get(fechaTotal),
    fechaPedida: fechaTotal,
  });
  const bsSaldo = equivalenteEnBs({
    amount: balance,
    currency: invoice.currency,
    tasa: tasas.get(hoy),
    fechaPedida: hoy,
  });

  return (
    <div style={{ maxWidth: 1100 }}>
      {/* SDD-0688 · F16: la miga lleva al listado con objetivo de 44 px. */}
      <Migas padre={{ etiqueta: "Facturación", href: "/studio/facturacion" }} actual={invoice.invoice_code} />

      <InvoiceDetailClient
        invoice={invoice}
        codigoVisible={codigoVisible}
        ivaOn={ivaOn}
        fiscalModuleEnabled={fiscal.fiscal_module_enabled}
        defaultIvaMode={fiscal.default_invoice_iva_mode}
        ivaRateGeneral={fiscal.iva_rate_general}
        cashAccounts={cashAccounts.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
        }))}
        cobrosVivos={receipts.length}
      />

      <StrandedCreditsNotice credits={strandedCredits} />

      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap",
          marginBottom: 24,
        }}
      >
        <span
          style={{
            font: "800 18px/1 var(--f-mono)",
            overflowWrap: "anywhere",
            color: "var(--ink)",
            letterSpacing: "0.02em",
            padding: "8px 14px",
            background: "var(--bg-elevated)",
            borderRadius: "var(--r-md)",
            border: "1px solid var(--border)",
          }}
        >
          {codigoVisible}
        </span>
        <CopiarCodigo codigo={codigoVisible} tipo="nota de entrega" />
        <h1
          className="studio-display"
          style={{
            fontSize: 24,
            margin: 0,
            color: "var(--ink)",
            flex: 1,
            minWidth: 0,
          }}
        >
          {invoice.client_name}
        </h1>
        <Badge tone={statusBadgeTone(ds)} size="md">
          {statusLabel(ds)}
        </Badge>
      </div>

      {/* Total card navy (hero) */}
      <section
        style={{
          background: "var(--bg-sidebar)",
          color: "var(--ink-side)",
          borderRadius: "var(--r-lg)",
          padding: "24px 26px",
          marginBottom: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 24,
            flexWrap: "wrap",
          }}
        >
          <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
            <div
              style={{
                font: "600 10.5px/1 var(--f-sans)",
                color: "var(--ink-side-soft)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              Total de la nota de entrega
            </div>
            <div
              style={{
                font: "900 clamp(26px, 8vw, 42px)/1 var(--f-display)",
                color: "var(--ink-side-strong)",
                letterSpacing: "-0.02em",
                marginTop: 8,
              }}
            >
              {fmtDocEnDolares(invoice.total_amount, invoice)}
            </div>
            <EquivalenteBs eq={bsTotal} tono="oscuro" />
          </div>
          <div style={{ textAlign: "right", minWidth: 0, overflowWrap: "anywhere" }}>
            <div
              style={{
                font: "600 10.5px/1 var(--f-sans)",
                color: "var(--ink-side-soft)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              Saldo
            </div>
            <div
              style={{
                font: "900 42px/1 var(--f-display)",
                color: "var(--ink-side-strong)",
                letterSpacing: "-0.02em",
                marginTop: 8,
              }}
            >
              {fmtDocEnDolares(balance, invoice)}
            </div>
            {balance <= 0 && (
              <div style={{ marginTop: 6, display: "flex", justifyContent: "flex-end" }}>
                <KpiEstado status={{ tono: "success", texto: balance < 0 ? "Saldo a favor" : "Pagada" }} sobreOscuro />
              </div>
            )}
            {balance > 0 && <EquivalenteBs eq={bsSaldo} tono="oscuro" align="right" />}
          </div>
        </div>

        {hasIvaBreakdown && (
          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: "1px solid var(--ink-side-soft)",
              display: "flex",
              gap: 28,
              flexWrap: "wrap",
              font: "500 12.5px/1.4 var(--f-sans)",
              color: "var(--ink-side)",
            }}
          >
            <span>
              Base imponible:{" "}
              <strong style={{ font: "700 12.5px/1 var(--f-mono)" }}>
                {fmtDocEnDolares(invoice.base_amount, invoice)}
              </strong>
            </span>
            <span>
              IVA {fmtNumero(invoice.iva_rate, { max: 2 })}%:{" "}
              <strong style={{ font: "700 12.5px/1 var(--f-mono)" }}>
                {fmtDocEnDolares(invoice.iva_amount, invoice)}
              </strong>
            </span>
          </div>
        )}

        <div
          style={{
            marginTop: hasIvaBreakdown ? 12 : 16,
            font: "500 12px/1.4 var(--f-sans)",
            color: "var(--ink-side)",
            display: "flex",
            gap: 18,
            flexWrap: "wrap",
          }}
        >
          <span>
            Pagado:{" "}
            <strong style={{ font: "700 12px/1 var(--f-mono)" }}>
              {fmtDocEnDolares(invoice.paid_amount, invoice)}
            </strong>
          </span>
          {invoice.due_date && (
            <span>
              Vence:{" "}
              <strong
                style={{
                  font: "700 12px/1 var(--f-mono)",
                  color: overdue ? "var(--color-status-danger-on-dark)" : "var(--ink-side-strong)",
                }}
              >
                {invoice.due_date}
              </strong>
            </span>
          )}
        </div>
        {bsTotal.estado !== "no-aplica" && (
          <p
            style={{
              margin: "12px 0 0",
              font: "italic 500 11px/1.4 var(--f-sans)",
              color: "var(--ink-side-soft)",
            }}
          >
            {LEYENDA_BS_REFERENCIAL}
          </p>
        )}
      </section>

      {/* Grid de datos */}
      <section
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          padding: 24,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
          gap: 14,
        }}
      >
        <FieldLink
          label="Cliente"
          value={invoice.client_name}
          href={`/studio/clientes/${invoice.client_markbox}`}
        />
        <FieldShippingMark shipping={shippingMark} />
        {invoice.shipment_id ? (
          <FieldLink
            label="Embarque"
            value={invoice.shipment_code ?? "Ver embarque"}
            href={`/studio/tracking/${invoice.shipment_id}`}
            mono
          />
        ) : (
          <Field label="Embarque" value={invoice.shipment_code ?? "—"} mono />
        )}
        <Field label="Moneda" value={currencyLabel(invoice.currency)} />
        {invoice.fx_rate != null && (
          <Field
            label={etiquetaTasaFactura(invoice.fx_rate_source)}
            value={fmtTasa(invoice.fx_rate)}
            mono
          />
        )}
        <Field label="Emitida" value={invoice.issued_at ?? "—"} mono />
        <Field label="Vence" value={invoice.due_date ?? "—"} mono />
        <Field label="Saldo" value={fmtDocEnDolares(balance, invoice)} mono />
      </section>

      {/* Tabla de líneas */}
      {invoice.lines.length > 0 && (
        <section
          role="region"
          aria-label="Líneas de la nota de entrega"
          tabIndex={0}
          style={{
            marginTop: 20,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            overflowX: "auto",
            overscrollBehaviorX: "contain",
          }}
        >
          <div style={{ minWidth: 620 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(160px, 1fr) 80px 120px 120px",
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
            <span>Descripción</span>
            <span style={{ textAlign: "right" }}>Cant.</span>
            <span style={{ textAlign: "right" }}>Precio</span>
            <span style={{ textAlign: "right" }}>Subtotal</span>
          </div>
          {invoice.lines.map((l, i) => (
            <div
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(160px, 1fr) 80px 120px 120px",
                gap: 12,
                padding: "var(--s-3) var(--s-5)",
                borderTop: i > 0 ? "1px solid var(--border)" : 0,
                alignItems: "center",
              }}
            >
              <span
                style={{ font: "500 13px/1.3 var(--f-sans)", color: "var(--ink)" }}
              >
                {l.desc}
              </span>
              <span
                style={{
                  font: "600 12px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                  textAlign: "right",
                }}
              >
                {fmtMedida(l.qty)}
              </span>
              <span
                style={{
                  font: "600 12px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                  textAlign: "right",
                }}
              >
                {fmtDocEnDolares(l.unitPrice, invoice)}
              </span>
              <span
                style={{
                  font: "700 12.5px/1 var(--f-mono)",
                  color: "var(--ink)",
                  textAlign: "right",
                }}
              >
                {fmtDocEnDolares(l.qty * l.unitPrice, invoice)}
              </span>
            </div>
          ))}
          </div>
        </section>
      )}

      {/* Recibos de cobranza (SDD-0068) */}
      {receipts.length > 0 && (
        <section
          style={{
            marginTop: 20,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            padding: 20,
          }}
        >
          <div className="studio-eyebrow" style={{ marginBottom: 12 }}>
            Recibos de cobranza · {receipts.length}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {receipts.map((r, i) => (
              <div
                key={r.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "10px 0",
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
                    minWidth: 140,
                  }}
                >
                  {paymentMethodLabel(r.method)} · {r.received_at}
                  {r.payer_kind === "tercero" && r.payer_name
                    ? ` · pagó ${r.payer_name} (tercero)`
                    : ""}
                </span>
                <span
                  style={{
                    font: "800 12.5px/1 var(--f-mono)",
                    color: "var(--ink)",
                  }}
                >
                  {fmtDocEnDolares(r.amount, r)}
                </span>
                <Link
                  href={`/studio/cobranzas/recibo/${encodeURIComponent(r.receipt_code)}`}
                  className="studio-btn studio-btn-ghost studio-btn-xs"
                >
                  Ver recibo
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Reportes de pago del cliente (SDD-0134 · Slice B) */}
      <StudioInvoicePaymentReports
        items={reportItems}
        invoiceContext={{ currency: invoice.currency, fxRate: invoice.fx_rate }}
        cashAccounts={cashAccounts.map((a) => ({ id: a.id, code: a.code, name: a.name }))}
      />

      {invoice.notes && (
        <section
          style={{
            marginTop: 20,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            padding: 20,
          }}
        >
          <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
            Notas
          </div>
          <p
            style={{
              font: "500 13px/1.5 var(--f-sans)",
              color: "var(--ink)",
              margin: 0,
              whiteSpace: "pre-wrap",
            }}
          >
            {invoice.notes}
          </p>
        </section>
      )}
    </div>
  );
}

/**
 * SDD-0495 · Aviso DURABLE en la factura anulada.
 *
 * El aviso que devuelve `voidInvoice` se muestra en el momento, pero se va con
 * la pantalla: si quien anuló no estaba mirando, o vuelve mañana, no queda nada.
 * Esto se deriva del estado cada vez que la factura se abre, así que también
 * alcanza a los casos que ya ocurrieron antes de este cambio.
 *
 * No nombra al referidor ni al referido: este módulo es accounting, y para
 * coordinar alcanza el `referral_code`, que es el handle que el otro lado (que
 * sí ve los nombres, en Fidelización) también tiene.
 */
function StrandedCreditsNotice({
  credits,
}: {
  credits: StrandedCreditOnInvoice[];
}) {
  if (credits.length === 0) return null;
  const uno = credits.length === 1;
  const total = credits.reduce((s, c) => s + c.rewardUsd, 0);

  // SDD-0603 · tramo 5e: franja de `Aviso`. Es un aviso durable que se deriva
  // del estado al abrir la factura, no la respuesta a una acción: va en
  // `status`, no en `alert`. El icono lo pone `Aviso` (estado por icono y
  // texto, nunca solo por color); los códigos solo se leen, así que van como
  // texto, sin cajón.
  return (
    <div style={{ margin: "0 0 var(--s-5)" }}>
      <Aviso
        tono="atencion"
        titulo={
          uno
            ? "El crédito de referido quedó sin liberar"
            : `Quedaron ${credits.length} créditos de referido sin liberar`
        }
      >
        <p style={{ margin: "var(--s-1) 0 var(--s-2)", maxWidth: "76ch" }}>
          {uno
            ? "Esta factura se anuló, pero el crédito de referido que tenía aplicado sigue marcado como usado, así que el referidor no lo va a poder aprovechar en otra compra."
            : "Esta factura se anuló, pero los créditos de referido que tenía aplicados siguen marcados como usados, así que los referidores no los van a poder aprovechar en otra compra."}{" "}
          No se arregla desde esta pantalla: coordínalo con quien lleva el
          programa de referidos, que también tiene el caso a la vista en
          Fidelización.
        </p>
        <div
          style={{
            display: "flex",
            gap: "var(--s-2) var(--s-4)",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {credits.map((c) => (
            <span
              key={c.referralId}
              style={{
                font: "700 12px/1.4 var(--f-mono)",
                whiteSpace: "nowrap",
              }}
            >
              {c.referralCode} · {fmtUsd(c.rewardUsd)}
            </span>
          ))}
          {!uno && (
            <span style={{ font: "600 12px/1.4 var(--f-sans)" }}>
              Total sin liberar: {fmtUsd(total)}
            </span>
          )}
        </div>
      </Aviso>
    </div>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <div
        style={{
          font: "600 10.5px/1.3 var(--f-sans)",
          color: "var(--ink-soft)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      <div
        style={{
          font: mono
            ? "600 13px/1.3 var(--f-mono)"
            : "500 13px/1.4 var(--f-sans)",
          color: "var(--ink)",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function FieldShippingMark({ shipping }: { shipping: ShippingMarkDeNota }) {
  const actual = shipping.actual?.trim() || null;
  const difiere = actual !== null && !markboxCoincide(actual, shipping.caja);
  const historial = shipping.anteriores.filter((h) => !markboxCoincide(h.markbox, shipping.caja));
  return (
    <div>
      <div
        style={{
          font: "600 10.5px/1.3 var(--f-sans)",
          color: "var(--ink-soft)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        Shipping Mark
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <Link
          href={`/studio/clientes/${encodeURIComponent(actual ?? shipping.caja)}`}
          className="studio-link-quiet"
          style={{ font: "600 13px/1.3 var(--f-mono)" }}
        >
          {shipping.caja}
        </Link>
        {difiere && (
          <div style={{ font: "500 12px/1.35 var(--f-sans)", color: "var(--ink-soft)" }}>
            Debería usar:{" "}
            <Link
              href={`/studio/clientes/${encodeURIComponent(actual!)}`}
              className="studio-link-quiet"
              style={{ font: "600 12px/1.3 var(--f-mono)" }}
            >
              {actual}
            </Link>
          </div>
        )}
        {historial.length > 0 && (
          <div style={{ font: "500 12px/1.35 var(--f-sans)", color: "var(--ink-soft)" }}>
            Historial:{" "}
            <span style={{ font: "600 12px/1.3 var(--f-mono)", color: "var(--ink)" }}>
              {historial.map((h) => h.markbox).join(" · ")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function FieldLink({
  label,
  value,
  href,
  mono,
}: {
  label: string;
  value: string;
  href: string;
  mono?: boolean;
}) {
  return (
    <div>
      <div
        style={{
          font: "600 10.5px/1.3 var(--f-sans)",
          color: "var(--ink-soft)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      {/* SDD-0603 · tramo 5e: el vino queda para la acción principal; el
          vínculo va en tinta y subrayado (`studio-link-quiet`). */}
      <Link
        href={href}
        className="studio-link-quiet"
        style={{
          font: mono
            ? "600 13px/1.3 var(--f-mono)"
            : "500 13px/1.4 var(--f-sans)",
        }}
      >
        {value}
      </Link>
    </div>
  );
}
