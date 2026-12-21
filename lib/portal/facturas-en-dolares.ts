/**
 * Las facturas del cliente en dólares (SDD-0687 §23).
 *
 * Decisión de Sam (2026-12-01, noche): las facturas en VES del Portal se ven
 * «En dólares, con su tasa»; todo lo que ve el cliente va en dólares. Antes
 * (PR #861) se veían en bolívares.
 *
 * - Una factura VES, CNY o USDT pasa a USD con la tasa guardada en ELLA
 *   (`fx_rate`), con el conversor canónico (`lib/shared/fx.ts`). Nunca la tasa
 *   del día. USDT vale 1:1.
 * - Una factura que necesita tasa y no la tiene queda en su moneda original,
 *   marcada `sinTasa`: se muestra con su símbolo (`Bs. 5.220,00`) y la
 *   etiqueta «Sin tasa», nunca con `USD` ni `$`, y NO entra en los totales en dólares (`saldo-de-cuenta`
 *   y el libro la dejan aparte con un aviso).
 *
 * Se aplica UNA vez, al leer las facturas (`listMyInvoicesForPrincipal`, y el
 * estado de cuenta del Studio): así los KPI, la lista, el libro y su PDF dicen
 * lo mismo. Solo lectura: lo que se guarda no cambia.
 */
import {
  enDolares,
  ETIQUETA_SIN_TASA,
  fmtEnDolares,
  fmtEnMonedaOriginal,
  type MontoConTasa,
} from "@/lib/shared/montos-en-dolares";
import { formatInvoiceAmount, type InvoiceCurrency, type PortalInvoiceRow } from "./portal-types";
import { saldoParaCobroEnDolares } from "@/lib/shared/cobro-en-dolares";

/**
 * La fila en dólares. Si no se puede convertir (falta la tasa), la misma fila
 * en su moneda con `sinTasa: true`.
 */
export function facturaEnDolares<T extends PortalInvoiceRow>(inv: T): T {
  // La proyección puede pasar por varios consumidores: no convertir dos veces.
  if (inv.saldoDeLectura) return inv;
  const saldo = saldoParaCobroEnDolares({ ...inv, fxRate: inv.fxRate });
  const saldoDeLectura: PortalInvoiceRow["saldoDeLectura"] = saldo.ok
    ? { estado: "convertido", neto: saldo.usdSaldo }
    : saldo.motivo === "sin-tasa" || saldo.motivo === "saldo-redondea-a-cero"
      ? { estado: saldo.motivo === "sin-tasa" ? "sin-tasa" : "residual", neto: saldo.saldoFactura, currency: inv.currency }
      : saldo.motivo === "sin-saldo"
        ? { estado: "convertido", neto: 0 }
        : { estado: "no-disponible" };
  if (inv.currency === "USD") return { ...inv, saldoDeLectura };
  const tasa = { currency: inv.currency, fxRate: inv.fxRate };
  const total = enDolares({ amount: inv.total, ...tasa });
  const paid = enDolares({ amount: inv.paid, ...tasa });
  if (total === null || paid === null) return { ...inv, sinTasa: true, saldoDeLectura };
  return { ...inv, currency: "USD", total, paid, monedaOriginal: inv.currency, sinTasa: false, saldoDeLectura };
}

/** Saldo por factura; los totales y el libro conservan su aritmética histórica. */
export function tieneSaldoDeLectura(inv: PortalInvoiceRow): boolean {
  if (inv.status === "anulada") return false;
  return inv.saldoDeLectura && inv.saldoDeLectura.estado !== "no-disponible"
    ? inv.saldoDeLectura.neto > 0
    : inv.total > inv.paid;
}

export function formatoSaldoDeLectura(inv: PortalInvoiceRow): string {
  if (inv.status === "anulada") return formatInvoiceAmount(0, inv.currency);
  const saldo = inv.saldoDeLectura;
  if (!saldo) return formatoDeFila(Math.max(0, inv.total - inv.paid), inv);
  if (saldo.estado === "no-disponible") return "Saldo no disponible";
  if (saldo.estado === "convertido") return formatInvoiceAmount(Math.max(0, saldo.neto), "USD");
  return `${fmtEnMonedaOriginal(saldo.neto, saldo.currency)} · ${saldo.estado === "sin-tasa" ? ETIQUETA_SIN_TASA : "Saldo residual: se redondea a USD 0,00"}`;
}

/** Todas las filas en dólares (ver `facturaEnDolares`). */
export function facturasEnDolares<T extends PortalInvoiceRow>(invoices: T[]): T[] {
  return invoices.map(facturaEnDolares);
}

/**
 * Un monto de una fila YA pasada por `facturaEnDolares`: `USD 142,93`, o
 * `Bs. 5.217,00 · Sin tasa` si la fila quedó sin tasa.
 */
export function formatoDeFila(
  amount: number,
  inv: Pick<PortalInvoiceRow, "currency" | "sinTasa">,
): string {
  return inv.sinTasa
    ? `${fmtEnMonedaOriginal(amount, inv.currency)} · ${ETIQUETA_SIN_TASA}`
    : formatInvoiceAmount(amount, inv.currency);
}

/**
 * Un monto de una factura que todavía está en su moneda (el detalle):
 * `USD 142,93` con la tasa de la factura, o `Bs. 5.217,00 · Sin tasa`.
 */
export function formatoEnDolares(
  amount: number,
  inv: { currency: InvoiceCurrency; fxRate?: MontoConTasa["fxRate"] },
): string {
  return fmtEnDolares(
    { amount, currency: inv.currency, fxRate: inv.fxRate },
    { formatoUsd: (usd) => formatInvoiceAmount(usd, "USD") },
  );
}

/** ¿Alguna fila vigente quedó sin tasa? Para el aviso de las pantallas. */
export function haySinTasa(invoices: Pick<PortalInvoiceRow, "sinTasa" | "status">[]): boolean {
  return invoices.some((inv) => inv.sinTasa && inv.status !== "anulada");
}

/** El aviso de las facturas sin tasa, igual en Mis facturas, Finanzas e Inicio. */
export const AVISO_SIN_TASA =
  "Las facturas marcadas «Sin tasa» no tienen una tasa de cambio registrada: se muestran en su moneda y no entran en los totales en dólares. Escríbele a tu asesor para completarla.";
