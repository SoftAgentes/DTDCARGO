import Link from "next/link";
import { formatInvoiceAmount } from "@/lib/portal/portal-types";
import { formatoEnDolares } from "@/lib/portal/facturas-en-dolares";
import type { PrecioPortal } from "@/lib/portal/precio-estimado";

/**
 * SDD-0734 · Presentación del precio ESTIMADO (o facturado) en el Portal.
 *
 * El estimado se rotula siempre «Estimado» y aclara que no es un cargo ni un
 * saldo. Con factura emitida se muestra el monto real y no el estimado. Sin
 * medida, «Pendiente de medida». `sin_precio` no pinta nada.
 */
export function PortalPrecioEstimado({ precio }: { precio: PrecioPortal }) {
  if (precio.estado === "sin_precio") return null;

  if (precio.estado === "pendiente_medida") {
    return (
      <div
        className="rounded-[12px] border border-grey-200 bg-paper p-4"
        data-testid="portal-precio-pendiente-medida"
      >
        <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-grey-500">
          Precio estimado
        </div>
        <div className="mt-1 text-[14px] font-bold text-ink">
          Pendiente de medida
        </div>
        <p className="mt-1 text-[12px] text-grey-700 leading-[1.5]">
          Se calcula cuando registremos el CBM y el peso de tu mercancía.
        </p>
      </div>
    );
  }

  if (precio.estado === "facturado") {
    return (
      <div
        className="rounded-[12px] border border-grey-200 bg-paper p-4"
        data-testid="portal-precio-facturado"
      >
        <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-grey-500">
          Facturado
        </div>
        <div className="mt-1 flex flex-col gap-1">
          {precio.facturas.map((f) => (
            <Link
              key={f.id}
              href={`/portal/facturas/${encodeURIComponent(f.code)}`}
              className="text-[14px] font-bold text-ink underline underline-offset-4 hover:text-accion-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
            >
              {f.code} · {formatoEnDolares(f.total, { currency: f.currency, fxRate: f.fxRate })}
            </Link>
          ))}
        </div>
        <p className="mt-1 text-[12px] text-grey-700 leading-[1.5]">
          Monto real facturado. No es un estimado.
        </p>
      </div>
    );
  }

  const origen =
    precio.origen === "publico"
      ? "Calculado con el precio público vigente."
      : precio.origen === "configuracion"
        ? "Calculado con la configuración de la calculadora."
        : precio.congelado
          ? "Calculado con la tarifa aplicada al recibir tu mercancía."
          : "Calculado con tu tarifa de cliente.";

  return (
    <div
      className="rounded-[12px] border border-grey-200 bg-paper p-4"
      data-testid="portal-precio-estimado"
    >
      <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-grey-500">
        Precio estimado
      </div>
      <div className="mt-1 flex items-baseline gap-2 flex-wrap">
        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-ink">
          Estimado
        </span>
        <strong
          className="text-[18px] leading-none text-ink"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          data-testid="portal-precio-monto"
        >
          {formatInvoiceAmount(precio.montoUsd, "USD")}
        </strong>
      </div>
      <p className="mt-1.5 text-[12px] text-grey-700 leading-[1.5]">
        Es un estimado, no un cargo ni un saldo. El monto final se confirma al
        facturar. {origen}
      </p>
    </div>
  );
}
