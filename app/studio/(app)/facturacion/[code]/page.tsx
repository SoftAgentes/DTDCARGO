import { CopiarCodigo } from "@/app/studio/_components/ui/CopiarCodigo";
import presentation from "../_components/InvoiceDetailPresentation.module.css";
import { formatoImportePantalla, saldoDisponiblePantalla } from "@/lib/shared/importe-pantalla";
/**
 * Detalle de factura — card total navy + desglose IVA + datos + acciones +
 * recibos de cobranza con link al imprimible (SDD-0068).
 *
 * SDD-0021. Server component lee la factura por code. Las acciones (emitir,
 * registrar pago, anular, editar) se delegan al InvoiceDetailClient.
 */

import Link from "next/link";
import { Migas } from "@/app/studio/_components/ui/Migas";
import { fmtNumeroPantalla } from "@/lib/shared/cifras";
import { notFound } from "next/navigation";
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

import { InvoiceDetailClient } from "../_components/InvoiceDetailClient";
import { requireModuleView } from "@/lib/studio/rbac-guard";
import { EquivalenteBs } from "@/app/studio/_components/EquivalenteBs";
import { tasasVesPorFecha } from "@/lib/studio/fx-rates";
import { equivalenteEnBs, LEYENDA_BS_REFERENCIAL } from "@/lib/shared/equivalente-bs";
import { todayCaracasISO } from "@/lib/studio/bitacora/dates";

export const metadata = { title: "Detalle factura" };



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
  const ds = saldoDisponiblePantalla(invoice) ? displayStatus(invoice) : invoice.status;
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
    <div className={presentation.detailPage} style={{ maxWidth: 1100 }}>
      <Migas padre={{ etiqueta: "Facturación", href: "/studio/facturacion" }} actual={invoice.invoice_code} />

      <InvoiceDetailClient
        invoice={invoice}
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
            minWidth: 0,
            color: "var(--ink)",
            letterSpacing: "0.02em",
            padding: "8px 14px",
            background: "var(--bg-elevated)",
            borderRadius: "var(--r-md)",
            border: "1px solid var(--border)",
          }}
        >
          {invoice.invoice_code}
        </span>
        <CopiarCodigo codigo={invoice.invoice_code} tipo="factura" />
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
          <div>
            <div
              style={{
                font: "600 10.5px/1 var(--f-sans)",
                color: "var(--ink-side-soft)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              Total facturado
            </div>
            <div
              style={{
                font: "900 42px/1 var(--f-display)",
                color: "var(--ink-side-strong)",
                letterSpacing: "-0.02em",
                marginTop: 8,
              }}
            >
              {formatoImportePantalla(invoice.validezImportesPantalla?.total === false ? null : invoice.total_amount, invoice.currency)}
            </div>
            {invoice.validezImportesPantalla?.total !== false && <EquivalenteBs eq={bsTotal} tono="oscuro" />}
          </div>
          <div style={{ textAlign: "right" }}>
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
              {formatoImportePantalla(saldoDisponiblePantalla(invoice) ? balance : null, invoice.currency)}
            </div>
            {saldoDisponiblePantalla(invoice) && balance <= 0 && (
              <div style={{ marginTop: 6, display: "flex", justifyContent: "flex-end" }}>
                <KpiEstado status={{ tono: "success", texto: balance < 0 ? "Saldo a favor" : "Pagada" }} sobreOscuro />
              </div>
            )}
            {saldoDisponiblePantalla(invoice) && balance > 0 && <EquivalenteBs eq={bsSaldo} tono="oscuro" align="right" />}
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
                {formatoImportePantalla(invoice.validezImportesPantalla?.base === false ? null : invoice.base_amount, invoice.currency)}
              </strong>
            </span>
            <span>
              IVA {fmtNumeroPantalla(Number(invoice.iva_rate), { maximumFractionDigits: 2 })}%:{" "}
              <strong style={{ font: "700 12.5px/1 var(--f-mono)" }}>
                {formatoImportePantalla(invoice.validezImportesPantalla?.iva === false ? null : invoice.iva_amount, invoice.currency)}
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
              {formatoImportePantalla(invoice.validezImportesPantalla?.pagado === false ? null : invoice.paid_amount, invoice.currency)}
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
        {((invoice.validezImportesPantalla?.total !== false && bsTotal.estado !== "no-aplica") || (saldoDisponiblePantalla(invoice) && balance > 0 && bsSaldo.estado !== "no-aplica")) && (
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
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
        }}
      >
        <FieldLink
          label="Cliente"
          value={invoice.client_name}
          href={`/studio/clientes/${invoice.client_markbox}`}
        />
        <FieldLink
          label="Shipping Mark"
          value={invoice.client_markbox}
          href={`/studio/clientes/${invoice.client_markbox}`}
          mono
        />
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
            label="Tasa FX (BCV)"
            value={fmtNumeroPantalla(Number(invoice.fx_rate), { maximumFractionDigits: 8 })}
            mono
          />
        )}
        <Field label="Emitida" value={invoice.issued_at ?? "—"} mono />
        <Field label="Vence" value={invoice.due_date ?? "—"} mono />
        <Field label={`Saldo (${invoice.currency})`} value={`${formatoImportePantalla(saldoDisponiblePantalla(invoice) ? balance : null, invoice.currency)}`} mono />
      </section>

      {/* Los encabezados conservan la asociacion semantica tambien en movil. */}
      {invoice.lines.length > 0 && (
        <section
          role="table"
          aria-label="Líneas de la factura"
          className={presentation.lines}
          style={{
            marginTop: 20,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
          }}
        >
          <div
            role="row"
            className={presentation.lineHeader}
            style={{
              padding: "var(--s-3) var(--s-5)",
              background: "var(--bg-elevated)",
              borderBottom: "1px solid var(--border)",
              font: "700 10px/1 var(--f-sans)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--ink-soft)",
            }}
          >
            <span role="columnheader">Descripción</span>
            <span role="columnheader" style={{ textAlign: "right" }}>Cant.</span>
            <span role="columnheader" style={{ textAlign: "right" }}>Precio</span>
            <span role="columnheader" style={{ textAlign: "right" }}>Subtotal</span>
          </div>
          {invoice.lines.map((l, i) => (
            <div
              key={i}
              role="row"
              aria-label={`Línea ${i + 1}`}
              className={presentation.lineRow}
              style={{
                padding: "var(--s-3) var(--s-5)",
                borderTop: i > 0 ? "1px solid var(--border)" : 0,
              }}
            >
              <span aria-hidden="true" className={`${presentation.lineNumber} studio-eyebrow`}>Línea {i + 1}</span>
              <span role="cell" className={presentation.cell} style={{ font: "500 13px/1.3 var(--f-sans)", color: "var(--ink)" }}>
                <span aria-hidden="true" className={`${presentation.mobileLabel} studio-label`}>Descripción</span>
                <span className={presentation.cellValue}>{l.desc || "—"}</span>
              </span>
              <span role="cell" className={presentation.cell} style={{ font: "600 12px/1 var(--f-mono)", color: "var(--ink-soft)", textAlign: "right" }}>
                <span aria-hidden="true" className={`${presentation.mobileLabel} studio-label`}>Cant.</span>
                <span className={presentation.cellValue}>{l.qty}</span>
              </span>
              <span role="cell" className={presentation.cell} style={{ font: "600 12px/1 var(--f-mono)", color: "var(--ink-soft)", textAlign: "right" }}>
                <span aria-hidden="true" className={`${presentation.mobileLabel} studio-label`}>Precio</span>
                <span className={presentation.cellValue}>{formatoImportePantalla(l.validezImportesPantalla?.precio === false ? null : l.unitPrice, invoice.currency)}</span>
              </span>
              <span role="cell" className={presentation.cell} style={{ font: "700 12.5px/1 var(--f-mono)", color: "var(--ink)", textAlign: "right" }}>
                <span aria-hidden="true" className={`${presentation.mobileLabel} studio-label`}>Subtotal</span>
                <span className={presentation.cellValue}>{formatoImportePantalla(l.validezImportesPantalla?.precio === false || l.validezImportesPantalla?.cantidad === false ? null : l.qty * l.unitPrice, invoice.currency)}</span>
              </span>
            </div>
          ))}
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
                  {formatoImportePantalla(r.importeDisponiblePantalla === false ? null : r.amount, r.currency)}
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
              {c.referralCode} · {formatoImportePantalla(c.rewardUsd, "USD")}
            </span>
          ))}
          {!uno && (
            <span style={{ font: "600 12px/1.4 var(--f-sans)" }}>
              Total sin liberar: {formatoImportePantalla(total, "USD")}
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
