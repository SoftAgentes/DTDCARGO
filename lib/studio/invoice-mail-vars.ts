/**
 * SDD-0305 · Las variables del correo «Factura emitida».
 *
 * Capa pura, separada de la server action a propósito: lo que puede mentirle a
 * un cliente son los **valores** —un monto mal formateado, una tasa que no
 * corresponde, un dato inventado donde falta uno—, y eso se prueba sin base de
 * datos ni render. Mismo reparto que `construirFilas` / `calcularTotales` en el
 * PDF de la factura.
 *
 * Los nombres de las claves NO son libres: tienen que coincidir con los
 * `{{snake_case}}` que el equipo escribe en las plantillas de Studio › Mailing.
 * El vocabulario vive en `lib/studio/mail-sample-vars.ts`, que es lo que ve el
 * editor al previsualizar.
 *
 * Cifras (SDD-0687, fase 5b): el correo lo lee una persona, así que los montos
 * salen como en la pantalla, `4.250,00`, sin símbolo (la plantilla pone `$`,
 * `USD` o `Bs` al lado). La tasa, con 4 decimales: `35,7600`. Un monto que no
 * es número sale «—», nunca `0.00` (decisión 8 A).
 */

import { fmtAmount, fmtTasa, SIN_DATO } from "@/lib/shared/cifras";

/** Lo que la factura emitida sabe de sí misma, ya leído de la base. */
export type FacturaParaCorreo = {
  invoice_code: string;
  client_name: string | null;
  client_markbox: string;
  shipment_code: string | null;
  currency: string;
  fx_rate: number | null;
  total_amount: number;
  due_date: string | null;
};

/** Monto para leer: `4.250,00`. Sin dato o no numérico → «—». */
function monto(v: number | null | undefined): string {
  return fmtAmount(v);
}

/**
 * Arma las variables del evento `invoice_emitted`.
 *
 * `issueDate` y `dueDate` se pasan resueltos por el llamador porque los decide
 * la emisión (hoy, y el vencimiento a 30 días si no había uno) — no la factura.
 *
 * 🔴 `total_ves` y `bcv_rate` **sólo salen si la factura es en bolívares**. Si
 * fueran siempre, una plantilla que los use imprimiría la cifra en dólares
 * rotulada como bolívares: el cliente pagaría lo que no es.
 */
export function varsDeFacturaEmitida(
  inv: FacturaParaCorreo,
  issueDate: string,
  dueDate: string,
): Record<string, string> {
  const base: Record<string, string> = {
    customer_name: (inv.client_name ?? "").trim() || "cliente",
    invoice_code: inv.invoice_code,
    markbox: inv.client_markbox,
    shipment_code: (inv.shipment_code ?? "").trim() || SIN_DATO,
    issue_date: issueDate,
    due_date: dueDate,
    total_usd: monto(inv.total_amount),
  };

  if (inv.currency === "VES") {
    base.total_ves = monto(inv.total_amount);
    base.bcv_rate = inv.fx_rate != null ? fmtTasa(inv.fx_rate) : SIN_DATO;
  }

  return base;
}
