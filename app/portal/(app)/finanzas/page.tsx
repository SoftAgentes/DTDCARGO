import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/db/server";
import {
  listMyInvoices,
  listMyShipments,
  listMyEstimates,
  getPortalClient,
} from "@/lib/portal/portal-queries";
import { buildWhatsAppLink } from "@/lib/design-tokens";
import {
  isActiveShipmentStatus,
  type PortalShipmentRow,
  type PortalEstimateRow,
} from "@/lib/portal/portal-types";
import { montosPorMoneda, notaPagosEnAnuladas, notaSobrepagos, resumenDeCuenta } from "@/lib/portal/saldo-de-cuenta";
import { AVISO_SIN_TASA, haySinTasa } from "@/lib/portal/facturas-en-dolares";
import { showNortePortal } from "@/lib/portal/demo";
import { ArrowIcon, DocIcon, QuoteIcon } from "@/components/Icon";
import { InvoiceRow } from "../../_components/InvoiceRow";
import { InvoiceCycleCard } from "../facturas/_components/InvoiceCycleCard";

export const metadata: Metadata = { title: "Finanzas" };

/**
 * Finanzas del portal (founder 2026-06-20). La gente entra por sus FACTURAS, así
 * que la vista principal ES el estado de cuenta (KPIs de saldo + lista de
 * facturas), directo, sin desplegar ni pestañas. Arriba van dos accesos chicos a
 * las secciones secundarias: Estimados (→ /portal/estimados) y Cotizaciones
 * (→ /portal/cotizaciones). El detalle/tabla densa sigue en /portal/facturas;
 * las filas de acá linkean a cada factura.
 */
export default async function PortalFinanzasPage() {
  const supabase = await createClient();
  // Card "ciclo" del Norte GATEADA al demo: necesita estimados + envíos (sólo se
  // cargan para el demo; clientes reales: misma página, sin queries extra).
  const client = await getPortalClient(supabase);
  const demo = showNortePortal(client?.markbox);
  const [invoices, shipments, estimates] = await Promise.all([
    listMyInvoices(supabase),
    demo ? listMyShipments(supabase) : Promise.resolve<PortalShipmentRow[]>([]),
    demo ? listMyEstimates(supabase) : Promise.resolve<PortalEstimateRow[]>([]),
  ]);
  const approvedCount = shipments.filter((s) =>
    isActiveShipmentStatus(s.status),
  ).length;
  const waLink = buildWhatsAppLink(
    "Hola DTD Cargo, soy cliente y tengo una consulta sobre mis facturas.",
  );

  // KPIs en la moneda DOMINANTE, con la MISMA definición de deuda que
  // /portal/facturas e Inicio (SDD-0556): las anuladas no suman, y lo pagado en
  // ellas se informa aparte sin restarlo.
  const r = resumenDeCuenta(invoices);
  const notaAnuladas = notaPagosEnAnuladas(r.pagosEnAnuladas);
  // Con un sobrepago, facturado − pagado no da el saldo pendiente (SDD-0556).
  const notaDeMas = notaSobrepagos(r.sobrepagos, r.currency, { donde: "kpis" });

  return (
    <div>
      <span className="eyebrow">Tu dinero</span>
      <h1
        className="mt-2 text-[30px] sm:text-[36px] leading-none text-ink"
        style={{ fontFamily: "var(--font-archivo-black)", letterSpacing: "-0.02em" }}
      >
        Finanzas
      </h1>
      <p className="mt-3 text-[14px] text-grey-700 leading-[1.55] max-w-[60ch]">
        Tus facturas y saldos. Estimados y cotizaciones, a un clic.
      </p>

      {/* Accesos secundarios — Estimados (lead/calculadora) + Cotizaciones (formal) */}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <AccesoChip href="/portal/estimados" icon={<DocIcon size={16} />} label="Estimados" />
        <AccesoChip href="/portal/cotizaciones" icon={<QuoteIcon size={15} />} label="Cotizaciones" />
      </div>

      {/* Card "ciclo" del Norte — GATEADA al demo (clientes reales no la ven). */}
      {demo ? (
        <InvoiceCycleCard
          estimatesCount={estimates.length}
          approvedCount={approvedCount}
          invoicesCount={invoices.length}
          invoicedLabel={montosPorMoneda(r, "facturado").join(" y ")}
        />
      ) : null}

      {/* Facturas — la vista principal (estado de cuenta) */}
      {invoices.length === 0 ? (
        <div className="mt-7 card-shadow bg-white border border-grey-200 rounded-[18px] p-10 text-center">
          <div className="text-[16px] font-bold text-ink">
            Todavía no tienes facturas.
          </div>
          <p className="mt-2 text-[14px] text-grey-700 max-w-[46ch] mx-auto leading-[1.55]">
            Cuando tu asesor emita una factura a tu nombre, aparece acá con su
            estado de pago.
          </p>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary mt-6 inline-flex"
          >
            Escribir a mi asesor <ArrowIcon />
          </a>
        </div>
      ) : (
        <>
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Kpi label="Total facturado" montos={montosPorMoneda(r, "facturado")} />
            <Kpi label="Pagado" montos={montosPorMoneda(r, "pagado")} />
            <Kpi
              label="Saldo pendiente"
              montos={montosPorMoneda(r, "porPagar", { soloConMonto: true })}
              highlight={r.porPagar > 0}
            />
          </div>
          {r.mixedCurrencies && (
            <p className="mt-3 text-[12px] text-grey-500">
              {haySinTasa(invoices)
                ? AVISO_SIN_TASA
                : "Tienes facturas en más de una moneda: cada monto va en la suya y no se suman entre sí."}
            </p>
          )}
          {notaAnuladas ? (
            <p className="mt-3 text-[12.5px] text-grey-700 leading-[1.5] max-w-[64ch]">
              {notaAnuladas}
            </p>
          ) : null}
          {notaDeMas ? (
            <p className="mt-3 text-[12.5px] text-grey-700 leading-[1.5] max-w-[64ch]">
              {notaDeMas}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-3">
            {invoices.map((inv) => (
              <InvoiceRow key={inv.id} invoice={inv} />
            ))}
          </div>

          <Link
            href="/portal/facturas"
            className="mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accion-text hover:underline underline-offset-2"
          >
            Ver tabla completa <ArrowIcon size={13} />
          </Link>
        </>
      )}
    </div>
  );
}

/**
 * Acceso chico (pill) a una sección secundaria de Finanzas. Link si tiene `href`;
 * si `soon`, queda estático con la etiqueta "Próximamente".
 */
function AccesoChip({
  href,
  icon,
  label,
  soon = false,
}: {
  href?: string;
  icon: React.ReactNode;
  label: string;
  soon?: boolean;
}) {
  const inner = (
    <>
      <span className="text-ink flex-shrink-0">{icon}</span>
      <span className="text-[13px] font-semibold text-ink">{label}</span>
      {soon && (
        <span className="text-[9px] font-bold tracking-[0.1em] uppercase text-grey-500 bg-grey-100 rounded-full px-1.5 py-0.5">
          Próximamente
        </span>
      )}
    </>
  );
  const base =
    "inline-flex items-center gap-2 rounded-full border border-grey-200 bg-white px-3.5 py-2";

  if (soon || !href) {
    return <span className={`${base} opacity-70`}>{inner}</span>;
  }
  return (
    <Link
      href={href}
      className={`${base} hover:border-ink focus-visible:border-ink transition-colors`}
    >
      {inner}
    </Link>
  );
}

function Kpi({
  label,
  montos,
  highlight = false,
}: {
  label: string;
  /**
   * SDD-0687 §20 · un monto por moneda, cada uno en la suya: el primero es el
   * de la moneda dominante y va grande; los demás, debajo. No se suman.
   */
  montos: string[];
  highlight?: boolean;
}) {
  const [value, ...otros] = montos;
  return (
    <div className="card-shadow bg-white border border-grey-200 rounded-[16px] p-5">
      <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-grey-500">
        {label}
      </div>
      <div
        className="mt-2 text-[26px] leading-none text-ink"
        style={{
          fontFamily: "var(--font-archivo-black)",
          letterSpacing: "-0.01em",
          // Saldo con deuda → dorado (--warning). Wine se reserva a CTAs/marca.
          color: highlight ? "var(--color-status-warning)" : undefined,
        }}
      >
        {value}
      </div>
      {otros.map((m) => (
        <div
          key={m}
          className="mt-1.5 text-[17px] leading-tight text-ink"
          style={{
            fontFamily: "var(--font-archivo-black)",
            color: highlight ? "var(--color-status-warning)" : undefined,
          }}
        >
          {m}
        </div>
      ))}
    </div>
  );
}
