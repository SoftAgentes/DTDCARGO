import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/db/server";
import { getMyInvoice, getPortalClientPrincipal } from "@/lib/portal/portal-queries";
import { loadPendingAcceptanceDetailForClient } from "@/lib/portal/pending-acceptance";
import { listMyInvoiceReports } from "@/lib/portal/payment-report-queries";
import { formatoEnDolares } from "@/lib/portal/facturas-en-dolares";
import { enDolares } from "@/lib/shared/montos-en-dolares";
import { necesitaTasa } from "@/lib/shared/fx";
import { fmtMedida, fmtNumero, fmtTasa } from "@/lib/shared/cifras";
import { etiquetaTasaFactura } from "@/lib/shared/tasa-fuente";
import {
  esAnulada,
  indicacionPagosEnAnuladas,
  saldoPorPagar,
} from "@/lib/portal/saldo-de-cuenta";
import { buildWhatsAppLink } from "@/lib/design-tokens";
import { ArrowIcon, WhatsAppIcon } from "@/components/Icon";
import { InvoiceStatusBadge } from "../../../_components/InvoiceStatusBadge";
import { InvoicePaymentReports } from "./_components/InvoicePaymentReports";
import { PendingInvoiceGate } from "./_components/PendingInvoiceGate";
import { EquivalenteBs } from "../../../_components/EquivalenteBs";
import { equivalenteEnBs, LEYENDA_BS_REFERENCIAL } from "@/lib/shared/equivalente-bs";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { tasasReferencialesDelPortal } from "@/lib/portal/tasa-referencial";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `Factura ${decodeURIComponent(code)}` };
}

export default async function PortalInvoiceDetailPage({ params }: Props) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw);

  const supabase = await createClient();
  const inv = await getMyInvoice(supabase, code);
  // La RLS + el filtro por markbox sólo devuelven facturas del cliente logueado;
  // si no hay match (ajena, borrador o inexistente) → 404. Excepción (SDD-0543):
  // un borrador SUYO que espera su aceptación de T&C no es un 404 sino una puerta
  // cerrada con el monto a la vista y el botón para aceptar. El borrador se
  // busca con el tenant + Shipping Mark del principal de sesión (SDD-0549).
  if (!inv) {
    const principal = await getPortalClientPrincipal(supabase);
    const pendiente = principal
      ? await loadPendingAcceptanceDetailForClient(principal, code)
      : null;
    if (!pendiente) notFound();
    return <PendingInvoiceGate pendiente={pendiente} />;
  }

  // SDD-0556 · una anulada no tiene saldo pendiente, aunque se le haya pagado
  // una parte: lo pagado se informa abajo, no se convierte en deuda.
  const balance = saldoPorPagar(inv);
  const anulada = esAnulada(inv);
  const ivaOn = inv.ivaRate > 0;
  const waLink = buildWhatsAppLink(
    `Hola DTD Cargo, tengo una consulta sobre mi factura ${inv.code}.`,
  );

  // Reportes de pago del cliente sobre esta factura (SDD-0134) + si puede reportar
  // uno nuevo (saldo abierto y factura no cerrada).
  const reports = await listMyInvoiceReports(supabase, code);

  // SDD-0629 · equivalente en Bs, solo vista: el total con la tasa del día de
  // emisión, el saldo con la de hoy. La tasa se lee con el tenant de ESTA
  // factura (ya filtrada por tenant + Shipping Mark del principal).
  const hoy = fechaCaracas();
  const fechaTotal = inv.issuedAt?.slice(0, 10) || hoy;
  const tasas = await tasasReferencialesDelPortal(inv.tenantId, [fechaTotal, hoy]);
  const bsTotal = equivalenteEnBs({
    amount: inv.total,
    currency: inv.currency,
    tasa: tasas.get(fechaTotal),
    fechaPedida: fechaTotal,
  });
  const bsSaldo = equivalenteEnBs({
    amount: balance,
    currency: inv.currency,
    tasa: tasas.get(hoy),
    fechaPedida: hoy,
  });
  const canReport =
    balance > 0 && inv.status !== "pagada" && inv.status !== "anulada";

  return (
    <div>
      <Link
        href="/portal/facturas"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-grey-500 hover:text-ink transition-colors"
      >
        <ArrowIcon size={15} className="rotate-180" /> Volver a mis facturas
      </Link>

      <div className="mt-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <span className="eyebrow">Detalle de la factura</span>
          <div
            className="mt-2 text-[30px] sm:text-[40px] leading-none text-ink"
            style={{ fontFamily: "var(--font-archivo-black)", letterSpacing: "-0.02em" }}
          >
            {inv.code}
          </div>
        </div>
        <InvoiceStatusBadge status={inv.status} dueDate={inv.dueDate} />
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6 lg:gap-8 items-start">
        {/* Conceptos + totales */}
        <div className="card-shadow bg-white border border-grey-200 rounded-[18px] p-6 sm:p-8">
          <h2 className="text-[12px] font-bold tracking-[0.12em] uppercase text-grey-500">
            Conceptos
          </h2>

          <div className="mt-5 flex flex-col divide-y divide-grey-200">
            {inv.lines.length === 0 ? (
              <p className="text-[14px] text-grey-500">Sin conceptos cargados.</p>
            ) : (
              inv.lines.map((line, i) => {
                const subtotal =
                  (Number(line.qty) || 0) * (Number(line.unitPrice) || 0);
                return (
                  <div
                    key={`${inv.code}-${i}`}
                    className="py-3 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold text-ink">
                        {line.desc}
                      </div>
                      <div
                        className="text-[12.5px] text-grey-500"
                        style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                      >
                        {fmtMedida(line.qty)} × {formatoEnDolares(line.unitPrice, inv)}
                      </div>
                    </div>
                    <div
                      className="text-[14.5px] font-semibold text-ink whitespace-nowrap"
                      style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                    >
                      {formatoEnDolares(subtotal, inv)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <dl className="mt-6 pt-5 border-t border-grey-200 flex flex-col gap-2.5">
            <TotalRow label="Subtotal" value={formatoEnDolares(inv.base, inv)} />
            {ivaOn ? (
              <TotalRow
                label={`IVA (${fmtNumero(inv.ivaRate, { max: 2 })}%)`}
                value={formatoEnDolares(inv.ivaAmount, inv)}
              />
            ) : null}
            <TotalRow
              label="Total"
              value={formatoEnDolares(inv.total, inv)}
              strong
            />
            {inv.paid > 0 ? (
              <TotalRow label="Pagado" value={formatoEnDolares(inv.paid, inv)} />
            ) : null}
            {balance > 0 ? (
              <TotalRow
                label="Saldo pendiente"
                value={formatoEnDolares(balance, inv)}
                highlight
              />
            ) : null}
          </dl>

          {/* SDD-0687 §23 · todo en dólares, con la tasa de ESTA factura. Solo
              VES y CNY se convierten con tasa; USDT vale 1:1 y USD no lleva nota. */}
          {necesitaTasa(inv.currency) ? (
            <p className="mt-3 text-[12px] text-grey-500 leading-[1.5]">
              {enDolares({ amount: inv.total, currency: inv.currency, fxRate: inv.fxRate }) === null
                ? `Factura emitida en ${inv.currency} sin tasa de cambio registrada: los montos se muestran en ${inv.currency}. Escríbele a tu asesor para completarla.`
                : `Factura emitida en ${inv.currency}. Los montos están en dólares, convertidos con la tasa de esta factura (${fmtTasa(inv.fxRate)}).`}
            </p>
          ) : inv.currency === "USDT" ? (
            <p className="mt-3 text-[12px] text-grey-500 leading-[1.5]">
              Factura emitida en USDT. Los montos están en dólares, 1:1.
            </p>
          ) : null}

          {bsTotal.estado !== "no-aplica" && !anulada ? (
            <section
              aria-label="Equivalente en bolívares"
              className="mt-5 pt-4 border-t border-grey-200 flex flex-col gap-3"
            >
              <div className="text-[11px] font-semibold tracking-[0.12em] uppercase text-grey-500">
                En bolívares (referencial)
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[12.5px] text-grey-700">Total</span>
                <EquivalenteBs eq={bsTotal} />
              </div>
              {balance > 0 ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12.5px] text-grey-700">Saldo pendiente, a la tasa de hoy</span>
                  <EquivalenteBs eq={bsSaldo} />
                </div>
              ) : null}
              <p className="text-[11.5px] italic text-grey-500 leading-[1.5]">
                {LEYENDA_BS_REFERENCIAL}
              </p>
            </section>
          ) : null}

          {anulada ? (
            <p className="mt-4 text-[13.5px] text-grey-700 leading-[1.55]">
              Esta factura está anulada: no tienes nada que pagar por ella.
              {/* La indicación sale de `saldo-de-cuenta.ts`: la misma en todo el portal. */}
              {inv.paid > 0
                ? ` Recibimos ${formatoEnDolares(inv.paid, inv)} en pagos de esta factura. ${indicacionPagosEnAnuladas({ inicioDeFrase: true })}.`
                : ""}
            </p>
          ) : null}

          {inv.notes ? (
            <div className="mt-6 pt-5 border-t border-grey-200">
              <div className="text-[11px] font-semibold tracking-[0.12em] uppercase text-grey-500">
                Notas
              </div>
              <p className="mt-1.5 text-[13.5px] text-grey-700 leading-[1.55]">
                {inv.notes}
              </p>
            </div>
          ) : null}
        </div>

        {/* Resumen / pago + CTA */}
        <div className="card-shadow bg-paper border border-grey-200 rounded-[18px] p-6 sm:p-8">
          <h2 className="text-[12px] font-bold tracking-[0.12em] uppercase text-grey-500">
            Resumen
          </h2>
          <dl className="mt-5 flex flex-col gap-4">
            {inv.issuedAt ? <Field label="Emitida" value={formatDate(inv.issuedAt)} /> : null}
            {inv.dueDate ? <Field label="Vence" value={formatDate(inv.dueDate)} /> : null}
            <Field label="Moneda" value={inv.currency} mono />
            {inv.currency === "VES" && inv.fxRate ? (
              <Field label={etiquetaTasaFactura(inv.fxRateSource)} value={fmtTasa(inv.fxRate)} mono />
            ) : null}
            {inv.shipmentCode ? (
              <div className="flex flex-col gap-1">
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-grey-500">
                  Envío asociado
                </dt>
                <dd>
                  <Link
                    href={`/portal/envios/${encodeURIComponent(inv.shipmentCode)}`}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-accion-text hover:underline"
                    style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                  >
                    {inv.shipmentCode} <ArrowIcon size={14} />
                  </Link>
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-8 pt-6 border-t border-grey-200">
            {canReport ? (
              <Link
                href={`/portal/facturas/${encodeURIComponent(inv.code)}/reportar`}
                className="btn btn-primary w-full justify-center"
              >
                Reportar pago
              </Link>
            ) : null}
            {/* SDD-0281 · un PDF de verdad, generado en el servidor. Antes la
                única forma de llevarse la factura era abrir el comprobante e
                imprimir a PDF desde el navegador: salía con las cabeceras del
                navegador, dependía de qué navegador fuera y en el teléfono era
                una pelea. Esto baja el archivo y ya. */}
            <a
              href={`/portal/facturas/${encodeURIComponent(inv.code)}/pdf`}
              className={`btn w-full justify-center ${canReport ? "btn-ghost mt-3" : "btn-primary"}`}
            >
              Descargar factura en PDF
            </a>
            <Link
              href={`/portal/facturas/${encodeURIComponent(inv.code)}/comprobante`}
              className="btn btn-ghost w-full justify-center mt-3"
            >
              Ver / Imprimir comprobante
            </Link>
            <p className="mt-4 text-[13.5px] text-grey-700 leading-[1.55]">
              {canReport
                ? "¿Ya pagaste? Repórtalo con tu comprobante y tu asesor lo confirma."
                : "Descarga la factura para tu contabilidad, o abre el comprobante si necesitas el detalle del pago."}
            </p>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost mt-4 inline-flex items-center gap-2"
            >
              <WhatsAppIcon size={18} /> Consultar por WhatsApp
            </a>
          </div>
        </div>
      </div>

      {reports === null || reports.length > 0 ? (
        <div className="mt-6">
          <InvoicePaymentReports invoiceCode={inv.code} reports={reports} />
        </div>
      ) : null}
    </div>
  );
}

function TotalRow({
  label,
  value,
  strong = false,
  highlight = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt
        className={`text-[13.5px] ${
          strong || highlight ? "font-bold text-ink" : "text-grey-700"
        }`}
      >
        {label}
      </dt>
      <dd
        className={`text-[14.5px] whitespace-nowrap ${
          highlight
            ? "font-extrabold text-ink"
            : strong
              ? "font-extrabold text-ink"
              : "font-semibold text-ink"
        }`}
        style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
      >
        {value}
      </dd>
    </div>
  );
}

function Field({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-grey-500">
        {label}
      </dt>
      <dd
        className="text-[15.5px] font-semibold text-ink"
        style={
          mono
            ? { fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }
            : undefined
        }
      >
        {value}
      </dd>
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}
