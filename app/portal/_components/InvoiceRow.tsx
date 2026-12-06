import Link from "next/link";
import type { PortalInvoiceRow } from "@/lib/portal/portal-types";
import { formatoDeFila, formatoSaldoDeLectura, tieneSaldoDeLectura } from "@/lib/portal/facturas-en-dolares";
import { esAnulada } from "@/lib/portal/saldo-de-cuenta";
import { ArrowIcon } from "@/components/Icon";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

/**
 * Fila read-only de "Mis facturas". Toda la card linkea al detalle
 * (`/portal/facturas/[code]`). Muestra total, saldo pendiente (si hay) y el
 * envío asociado (si la factura está ligada a uno).
 *
 * SDD-0556 · una anulada no tiene «Saldo»: su total va tachado y, si se le
 * pagó algo, se dice cuánto se recibió (ese dinero no desaparece).
 */
export function InvoiceRow({ invoice }: { invoice: PortalInvoiceRow }) {
  const balance = tieneSaldoDeLectura(invoice);
  const anulada = esAnulada(invoice);

  return (
    <Link
      href={`/portal/facturas/${encodeURIComponent(invoice.code)}`}
      className="card-link group bg-white border border-grey-200 rounded-[14px] p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 transition-colors hover:border-ink focus-visible:border-ink"
      aria-label={`Ver detalle de la factura ${invoice.code}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className="text-[14px] font-bold text-ink"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            {invoice.code}
          </span>
          <InvoiceStatusBadge status={invoice.status} dueDate={invoice.dueDate} />
        </div>
        <div className="mt-1.5 text-[13.5px] text-grey-700">
          <span className="text-grey-500">Total</span>{" "}
          <span
            className={`font-semibold ${anulada ? "line-through text-grey-500" : "text-ink"}`}
          >
            {formatoDeFila(invoice.total, invoice)}
          </span>
          {anulada && invoice.paid > 0 ? (
            <>
              {" · "}
              <span className="text-grey-500">Recibido</span>{" "}
              <span className="font-semibold text-ink">
                {formatoDeFila(invoice.paid, invoice)}
              </span>
            </>
          ) : null}
          {balance || (!anulada && invoice.saldoDeLectura?.estado === "no-disponible") ? (
            <>
              {" · "}
              <span className="text-grey-500">Saldo</span>{" "}
              <span className="font-semibold text-ink">
                {formatoSaldoDeLectura(invoice)}
              </span>
            </>
          ) : null}
        </div>
        {invoice.shipmentCode ? (
          <div
            className="mt-0.5 text-[13px] text-grey-500"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            Envío {invoice.shipmentCode}
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0 sm:justify-end">
        <span className="text-[12px] text-grey-500">
          {invoice.issuedAt ? `Emitida ${formatDate(invoice.issuedAt)}` : "Sin emitir"}
        </span>
        <ArrowIcon
          className="text-grey-300 transition-colors group-hover:text-accion-text"
          size={18}
        />
      </div>
    </Link>
  );
}
