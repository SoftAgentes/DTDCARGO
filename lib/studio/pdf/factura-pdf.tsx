/**
 * SDD-0281 · La factura en PDF (@react-pdf/renderer).
 *
 * El botón "PDF" de Facturación estaba deshabilitado desde que se construyó el
 * módulo (SDD-0021). El motor ya existía —SDD-0117 lo montó para los documentos
 * de nómina—; lo que faltaba era aplicarlo al carril que le habla al cliente.
 *
 * ## Una entrada, dos llamadores
 *
 * El Studio lee la factura con `getInvoiceByCode` (forma `Invoice`) y el portal
 * con `getMyInvoice` (forma `PortalInvoiceDetail`, acotada por RLS al markbox
 * del cliente). Las dos formas NO coinciden. Para no tener dos facturas de
 * papel que se desincronizan, este módulo define su propia entrada estrecha
 * —`FacturaPdfInput`— y cada route mapea la suya. El documento no sabe quién lo
 * pidió, así que el cliente y el equipo ven exactamente el mismo papel.
 *
 * ## Qué es puro y qué no
 *
 * `construirFilas` y `calcularTotales` no renderizan ni tocan la DB: se prueban
 * en Vitest y son la fuente única de lo que dice el documento. El componente
 * sólo los pinta. Mismo reparto que `buildPayslipLines` en SDD-0117.
 *
 * ## SDD-0728 · Nota de entrega, no factura fiscal
 *
 * El documento que sale de Facturación es una nota de entrega: lleva el logo
 * oficial de DTD Cargo arriba, el título «Nota de entrega» y el código NT sin
 * año. Ya NO imprime razón social, RIF del emisor, RIF/Cédula ni domicilio
 * fiscal del cliente: eso era de la excepción fiscal de SDD-0297, que deja de
 * aplicar a esta nota. `lineasDeEmisor` se conserva para el estado de cuenta.
 *
 * Colores hardcodeados a valores de luz: react-pdf no lee CSS vars, y el PDF es
 * un documento formal, no la app.
 */

import { existsSync } from "node:fs";
import path from "node:path";
import { Document, Page, View, Text, StyleSheet, Image } from "@react-pdf/renderer";
import { isInvoiceStatus, statusLabel } from "@/lib/studio/invoice-types";
import { indicacionPagosEnAnuladas } from "@/lib/portal/saldo-de-cuenta";
import { PDF } from "./pdf-doc";
import { fmtAmount, fmtMedida, fmtTasa } from "@/lib/shared/cifras";
import { necesitaTasa, tasaValida } from "@/lib/shared/fx";
import {
  fmtEnDolares,
  fmtEnMonedaOriginal,
  lineaReferenciaEnMonedaOriginal,
  pieDeMontosEnDolares,
} from "@/lib/shared/montos-en-dolares";

// ╔═══════════════════════════════════════════════════════════╗
// ║ Entrada                                                   ║
// ╚═══════════════════════════════════════════════════════════╝

/** Una línea tal como la guarda `invoices.lines`. */
export type FacturaPdfLinea = {
  desc: string;
  qty: number;
  unitPrice: number;
};

/**
 * Lo mínimo que el papel necesita saber. Deliberadamente NO es `Invoice` ni
 * `PortalInvoiceDetail`: es el contrato entre los dos.
 */
export type FacturaPdfInput = {
  code: string;
  clientName: string;
  /** Documento fiscal del cliente, congelado al emitir (SDD-0298). */
  clientRif?: string | null;
  /** `empresa` (RIF) o `persona` (cédula) — decide la etiqueta. */
  clientDocKind?: string | null;
  /** Domicilio fiscal del titular, sellado al emitir (SDD-0487). null = no se imprime. */
  clientFiscalAddress?: string | null;
  /** Shipping Mark sellado en la nota / que tiene la caja (`DTD-NNNN`). */
  clientMarkbox: string | null;
  /** SDD-0728: Shipping Mark vigente del cliente en su ficha (el que debería usar). */
  clientMarkboxActual?: string | null;
  /** SDD-0728: códigos anteriores del cliente, para el historial junto al Shipping Mark. */
  clientMarkboxHistorial?: string[];
  shipmentCode: string | null;
  currency: string;
  /** Tasa de cambio del día si la factura no está en USD. */
  fxRate: number | null;
  /** SDD-0569 · fuente de la tasa (`bcv`, `manual`, `operacion`); null si no se guardó. */
  fxRateSource?: string | null;
  /** 0495 · `YYYY-MM-DD`, el día de valor de la tasa; null si no se guardó. */
  fxRateValidOn?: string | null;
  ivaRate: number;
  base: number;
  ivaAmount: number;
  total: number;
  paid: number;
  status: string;
  /** `YYYY-MM-DD` */
  issuedAt: string | null;
  /** `YYYY-MM-DD` */
  dueDate: string | null;
  lines: FacturaPdfLinea[];
  notes: string | null;
};

/**
 * Datos de contacto y cobro del emisor, tal como los guarda Administración ›
 * Datos de la empresa. Todo opcional: un tenant que no los cargó saca igual su
 * factura, sólo que sin el pie de pago.
 */
export type FacturaPdfEmisor = {
  /** Nombre comercial ("DTD Cargo"). */
  tradeName: string;
  /** Razón social ("INVERSIONES DTD SERVICES, C.A"). Vacío si no se cargó. */
  legalName: string;
  /** RIF del emisor ("J-50648869-8"). Vacío si no se cargó. */
  rif: string;
  email: string;
  phone: string;
  website: string;
  cuentas: {
    bankName: string;
    accountType: string;
    currency: string;
    accountNumber: string;
  }[];
};

// ╔═══════════════════════════════════════════════════════════╗
// ║ Capa pura                                                 ║
// ╚═══════════════════════════════════════════════════════════╝

/**
 * Las líneas de identidad fiscal que van bajo el membrete.
 *
 * Pura y probada: si el tenant no cargó los datos devuelve `[]` y el membrete
 * sale como antes. **Nunca inventa un RIF** — sin dato, no hay línea; una
 * factura con un identificador fiscal equivocado es peor que una sin él.
 */
export function lineasDeEmisor(
  emisor?: Pick<FacturaPdfEmisor, "legalName" | "rif">,
): string[] {
  if (!emisor) return [];
  const razon = emisor.legalName.trim();
  const rif = emisor.rif.trim();
  if (!razon && !rif) return [];
  // Van juntos en un renglón: es como se lee en una factura venezolana.
  return [[razon, rif ? `RIF ${rif}` : ""].filter(Boolean).join(" · ")];
}

export type FacturaPdfFila = {
  desc: string;
  qty: number;
  unitPrice: number;
  /** `qty × unitPrice`, redondeado a centavo. */
  amount: number;
};

function round2(n: number): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

/**
 * Las filas del cuerpo. Descarta las líneas sin descripción Y sin monto (basura
 * de un borrador a medio llenar); una línea con descripción y cantidad 0 SÍ se
 * imprime — puede ser un concepto informativo, y silenciarla cambiaría el
 * documento sin avisar.
 */
export function construirFilas(lineas: FacturaPdfLinea[]): FacturaPdfFila[] {
  if (!Array.isArray(lineas)) return [];
  const filas: FacturaPdfFila[] = [];
  for (const l of lineas) {
    const desc = typeof l?.desc === "string" ? l.desc.trim() : "";
    const qty = Number.isFinite(Number(l?.qty)) ? Number(l.qty) : 0;
    const unitPrice = Number.isFinite(Number(l?.unitPrice)) ? Number(l.unitPrice) : 0;
    if (!desc && qty === 0 && unitPrice === 0) continue;
    filas.push({
      desc: desc || "Concepto",
      qty,
      unitPrice,
      amount: round2(qty * unitPrice),
    });
  }
  return filas;
}

export type FacturaPdfTotales = {
  /** Suma de las filas — lo que el papel puede demostrar. */
  sumaLineas: number;
  base: number;
  ivaRate: number;
  ivaAmount: number;
  total: number;
  paid: number;
  balance: number;
  /**
   * `true` si la suma de las líneas NO cuadra con la base guardada. No se
   * corrige ni se oculta: el documento imprime la base de la DB (que es la que
   * se cobró) y esta bandera deja que el papel lo diga. Un documento que
   * "arregla" el número en silencio es peor que uno que no cuadra.
   */
  descuadre: boolean;
};

export function calcularTotales(inv: FacturaPdfInput): FacturaPdfTotales {
  // 🔴 Se suman los productos CRUDOS y se redondea UNA vez al final, que es
  // exactamente lo que hace `calcInvoiceTotals` al calcular `base_amount`.
  //
  // Sumar los montos ya redondeados de cada fila NO es lo mismo y da distinto:
  // tres líneas de 33.333 dan 99.99 redondeando por línea y 100.00 redondeando
  // al final. Con la primera fórmula el papel habría gritado "descuadre" en
  // facturas perfectamente sanas, y una alarma que suena sin motivo se aprende
  // a ignorar — que es la forma de que el descuadre de verdad pase inadvertido.
  //
  // El `amount` de cada fila SÍ se redondea: es un monto que se imprime, y un
  // monto impreso tiene dos decimales. Que las filas visibles sumen un centavo
  // menos que la base es inherente a mostrar dinero, y es lo mismo que hace la
  // app en pantalla.
  const sumaLineas = round2(
    construirFilas(inv.lines).reduce((a, f) => a + f.qty * f.unitPrice, 0),
  );
  const base = round2(inv.base);
  const paid = round2(inv.paid);
  const total = round2(inv.total);
  return {
    sumaLineas,
    base,
    ivaRate: Number.isFinite(Number(inv.ivaRate)) ? Number(inv.ivaRate) : 0,
    ivaAmount: round2(inv.ivaAmount),
    total,
    paid,
    // SDD-0556 · una anulada no tiene saldo, aunque se le haya pagado una
    // parte: el papel no puede pedirle al cliente que pague una factura que ya
    // no existe. Lo abonado se sigue imprimiendo.
    balance: facturaAnulada(inv) ? 0 : round2(total - paid),
    descuadre: Math.abs(sumaLineas - base) >= 0.01,
  };
}

/** ¿El papel es de una factura anulada? Decide el saldo y el aviso visible. */
export function facturaAnulada(inv: Pick<FacturaPdfInput, "status">): boolean {
  return inv.status === "anulada";
}

/**
 * `USD 1.234,50` — código de moneda delante, como en el resto del ERP. Cifras
 * con el formateador único (SDD-0687 fase 5, decisión 4 A de Sam): negativo
 * `USD -1.234,50`, número no válido `USD —` (decisión 8 A).
 */
export function montoConMoneda(n: number, currency: string): string {
  return `${currency} ${fmtAmount(n)}`;
}

/**
 * SDD-0687 §24 · Cómo dice el papel sus montos. Decisión de Sam (2026-12-01):
 * «En dólares, con la tasa» — «El PDF muestra los montos en USD convertidos con
 * la tasa de la factura, y una línea de referencia con el total en Bs y la
 * tasa. No cambia la factura guardada.»
 *
 * - USD: `USD 1.234,50`, como siempre.
 * - USDT: en USD, 1:1.
 * - VES y CNY con tasa: cada monto en USD con la tasa guardada en la factura,
 *   más la línea `Referencia: total Bs. 5.220,00 a tasa 36,5000 Bs./USD (BCV,
 *   01/08/2026)`, con la fecha de la tasa (`fx_rate_valid_on`) si se guardó.
 *   Cada cifra se convierte por separado: las líneas pueden no sumar la base
 *   por un centavo; el pie lo dice («… se redondean por renglón; prevalece el
 *   total»).
 * - Sin tasa: cada monto en su moneda con «Sin tasa» (`Bs. 5.220,00 · Sin
 *   tasa`), nunca con `$` ni `USD`.
 *
 * Pura: la usan el documento y sus pruebas. Los cálculos de `calcularTotales`
 * (descuadre, saldo) siguen en la moneda guardada; esto solo los escribe.
 */
export type PapelEnDolares = {
  /** Escribe un monto de la factura (en su moneda guardada) como lo dice el papel. */
  monto: (n: number) => string;
  /** La línea de referencia en la moneda original, o null (USD, USDT). */
  referencia: string | null;
  /** En qué moneda están los montos del papel, para el pie. */
  pie: string;
  /**
   * Escribe un monto en la moneda guardada (`Bs. 100,00`), para lo que debe
   * leerse sin conversión: la diferencia de la nota de descuadre. null en USD
   * y USDT, donde la moneda guardada ya es la del papel.
   */
  original: ((n: number) => string) | null;
};

/** Cambia «factura» por «nota de entrega» en los textos del documento. */
function textoDeNota(s: string): string {
  return s
    .replace(/\bFactura\b/g, "Nota de entrega")
    .replace(/\bfactura\b/g, "nota de entrega");
}

export function papelEnDolares(
  inv: Pick<FacturaPdfInput, "currency" | "fxRate" | "fxRateSource" | "fxRateValidOn" | "total">,
): PapelEnDolares {
  const currency = inv.currency || "USD";
  const pie = textoDeNota(pieDeMontosEnDolares({ currency, fxRate: inv.fxRate, total: inv.total }));
  if (currency === "USD") {
    return { monto: (n) => montoConMoneda(n, "USD"), referencia: null, pie, original: null };
  }
  const monto = (n: number) =>
    fmtEnDolares(
      { amount: n, currency, fxRate: inv.fxRate },
      { formatoUsd: (usd) => montoConMoneda(usd, "USD") },
    );
  const referenciaBase = lineaReferenciaEnMonedaOriginal({
    total: inv.total,
    currency,
    fxRate: inv.fxRate,
    fuente: inv.fxRateSource ?? null,
    // La fecha de la tasa (0495), no la de emisión. Sin fecha guardada, se omite.
    fecha: inv.fxRateValidOn ? fechaCorta(inv.fxRateValidOn) : null,
  });
  const referencia = referenciaBase ? textoDeNota(referenciaBase) : null;
  return {
    monto,
    referencia,
    pie,
    original: necesitaTasa(currency) ? (n) => fmtEnMonedaOriginal(n, currency) : null,
  };
}

/**
 * La nota del descuadre. En una factura convertida (VES, CNY), las dos cifras
 * pueden dar lo mismo en USD aunque difieran en la moneda guardada: la nota
 * las da en esa moneda, con la diferencia, para que nunca diga «USD 100,00 no
 * coincide con USD 100,00».
 */
export function notaDescuadre(
  t: Pick<FacturaPdfTotales, "sumaLineas" | "base">,
  papel: Pick<PapelEnDolares, "monto" | "original">,
): string {
  if (papel.original) {
    const o = papel.original;
    return (
      `Nota de control: la suma de las líneas (${o(t.sumaLineas)}) no coincide con la base de la ` +
      `nota de entrega (${o(t.base)}); diferencia ${o(Math.round(Math.abs(t.base - t.sumaLineas) * 100) / 100)}. ` +
      `Prevalece el total emitido.`
    );
  }
  return (
    `Nota de control: la suma de las líneas (${papel.monto(t.sumaLineas)}) no coincide con la base ` +
    `de la nota de entrega. Prevalece el total emitido.`
  );
}

/** `2026-08-23` → `23/08/2026`. Devuelve `—` si no hay fecha. */
export function fechaCorta(iso: string | null): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/**
 * La etiqueta del estado sale de `invoice-types` — la MISMA que pinta el badge
 * en pantalla. Tener un mapa propio acá dejaría el papel diciendo "Pago
 * parcial" donde la app dice "Parcial", y nadie lo notaría hasta que un cliente
 * preguntara por la diferencia. Si el status llega fuera del enum (un valor
 * nuevo que el papel todavía no conoce), se imprime crudo en vez de mentir.
 */
export function estadoLabel(status: string): string {
  return isInvoiceStatus(status) ? statusLabel(status) : status;
}

// ╔═══════════════════════════════════════════════════════════╗
// ║ Documento                                                 ║
// ╚═══════════════════════════════════════════════════════════╝

const LOGO_OFICIAL = path.join(
  process.cwd(),
  "public",
  "brand",
  "dtdcargo-isologo-primary.png",
);

function logoOficial(): string | null {
  try {
    return existsSync(LOGO_OFICIAL) ? LOGO_OFICIAL : null;
  } catch {
    return null;
  }
}

const NOTA = {
  FONDO: "#F7F8FA",
  LINEA: "#E6E8EC",
} as const;

const styles = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 42,
    paddingHorizontal: 40,
    fontSize: 9.5,
    color: PDF.INK,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 16,
    marginBottom: 18,
    borderBottomWidth: 2,
    borderBottomColor: PDF.WINE,
  },
  headerBrand: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 38, height: 39 },
  marca: { fontSize: 20, fontFamily: "Helvetica-Bold", color: PDF.NAVY, letterSpacing: 0.4 },
  marcaSub: {
    fontSize: 8,
    color: PDF.MUTE,
    marginTop: 2,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  headerDoc: { alignItems: "flex-end" },
  docKicker: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: PDF.MUTE,
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  docCode: { fontSize: 18, fontFamily: "Helvetica-Bold", color: PDF.INK, marginTop: 3 },
  estadoPill: {
    marginTop: 6,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: NOTA.FONDO,
    borderWidth: 0.7,
    borderColor: NOTA.LINEA,
  },
  estadoText: { fontSize: 8, fontFamily: "Helvetica-Bold", color: PDF.INK },
  metaRow: { flexDirection: "row", flexWrap: "wrap", marginBottom: 16 },
  metaCell: { width: "50%", fontSize: 9, color: PDF.MUTE, paddingVertical: 4, paddingRight: 12 },
  cardsRow: { flexDirection: "row", marginBottom: 18 },
  card: {
    flexGrow: 1,
    flexBasis: 0,
    backgroundColor: NOTA.FONDO,
    borderWidth: 0.7,
    borderColor: NOTA.LINEA,
    borderRadius: 6,
    padding: 12,
    marginRight: 12,
  },
  cardLast: {
    flexGrow: 1,
    flexBasis: 0,
    backgroundColor: NOTA.FONDO,
    borderWidth: 0.7,
    borderColor: NOTA.LINEA,
    borderRadius: 6,
    padding: 12,
  },
  cardTitle: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: PDF.MUTE,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  clientName: { fontSize: 12, fontFamily: "Helvetica-Bold", color: PDF.INK, marginBottom: 5 },
  dato: { fontSize: 9.5, color: PDF.INK, lineHeight: 1.35 },
  datoFuerte: { fontSize: 10, fontFamily: "Helvetica-Bold", color: PDF.INK },
  datoSuave: { fontSize: 8.5, color: PDF.MUTE, marginTop: 3, lineHeight: 1.35 },
  markLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: PDF.MUTE,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginTop: 8,
  },
  markValue: { fontSize: 10.5, fontFamily: "Helvetica-Bold", color: PDF.INK, marginTop: 1 },

  thead: {
    flexDirection: "row",
    backgroundColor: NOTA.FONDO,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 7,
    marginBottom: 2,
  },
  tr: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: NOTA.LINEA,
  },
  th: { fontSize: 8, fontFamily: "Helvetica-Bold", color: PDF.MUTE, textTransform: "uppercase" },
  cDesc: { flexGrow: 1, flexBasis: 0 },
  cQty: { width: 54, textAlign: "right" },
  cPrecio: { width: 84, textAlign: "right" },
  cMonto: { width: 92, textAlign: "right" },
  // Sin tasa, el aviso pertenece a cada importe. Reservar espacio y permitir
  // envolver dentro de la celda, sin comprimirla ni invadir la columna vecina.
  conceptoSinTasa: { minWidth: 0, paddingRight: 12 },
  cantidadSinTasa: { flexShrink: 0, paddingLeft: 12 },
  importeSinTasa: { width: 128, flexShrink: 0, paddingLeft: 12 },

  totales: { marginTop: 12, flexDirection: "row", justifyContent: "flex-end" },
  totalesBox: {
    width: 242,
    backgroundColor: NOTA.FONDO,
    borderRadius: 6,
    borderWidth: 0.7,
    borderColor: NOTA.LINEA,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  totalFila: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  totalEtiqueta: { fontSize: 9, color: PDF.MUTE },
  totalValor: { fontSize: 9.5, color: PDF.INK },
  granTotalFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 7,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: PDF.WINE,
  },
  granTotalEtiqueta: { fontSize: 10.5, fontFamily: "Helvetica-Bold", color: PDF.INK },
  granTotalValor: { fontSize: 11.5, fontFamily: "Helvetica-Bold", color: PDF.NAVY },
  saldoEtiqueta: { fontSize: 9.5, fontFamily: "Helvetica-Bold", color: PDF.INK },
  saldoValor: { fontSize: 10.5, fontFamily: "Helvetica-Bold", color: PDF.INK },
  totalSinTasa: { fontSize: 8.5 },

  aviso: { fontSize: 8.5, color: PDF.INK, marginTop: 8 },
  nota: { fontSize: 9, color: PDF.INK, marginTop: 4, lineHeight: 1.4 },
  bloqueTitulo: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: PDF.MUTE,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  pie: {
    fontSize: 8,
    color: PDF.MUTE,
    marginTop: 22,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: NOTA.LINEA,
    lineHeight: 1.5,
  },
});

export function FacturaDocument({
  invoice,
  emisor,
}: {
  invoice: FacturaPdfInput;
  emisor?: FacturaPdfEmisor;
}) {
  const filas = construirFilas(invoice.lines);
  const t = calcularTotales(invoice);
  const llevaIva = t.ivaRate > 0;
  // SDD-0687 §24 · los montos del papel en USD con la tasa de la factura.
  const papel = papelEnDolares(invoice);
  const m = papel.monto;
  const sinTasa = necesitaTasa(invoice.currency) && tasaValida(invoice.fxRate) === null;
  // SDD-0728: el código es el guardado en la nota; nunca se recalcula con la
  // configuración vigente (el llamador ya lo pasa inmutable).
  const codigo = invoice.code;
  const logo = logoOficial();
  const marca = emisor?.tradeName?.trim() || "DTD Cargo";
  const contacto = [emisor?.email, emisor?.phone, emisor?.website].filter(Boolean).join(" · ");

  const markCaja = (invoice.clientMarkbox ?? "").trim() || null;
  const markActual = (invoice.clientMarkboxActual ?? "").trim() || null;
  const markDifiere =
    markCaja !== null &&
    markActual !== null &&
    markCaja.toUpperCase() !== markActual.toUpperCase();
  const normalizarMark = (s: string) => s.trim().toUpperCase();
  const markHistorial = (invoice.clientMarkboxHistorial ?? [])
    .map((s) => s.trim())
    .filter(
      (s) => Boolean(s) && (!markCaja || normalizarMark(s) !== normalizarMark(markCaja)),
    );

  const meta = [
    `Emitida: ${fechaCorta(invoice.issuedAt)}`,
    `Vence: ${fechaCorta(invoice.dueDate)}`,
    `Moneda: ${invoice.currency}`,
  ];
  if (invoice.fxRate) meta.push(`Tasa aplicada: ${fmtTasa(invoice.fxRate)}`);

  return (
    <Document title={`Nota de entrega ${codigo}`} author="DTD Cargo">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerBrand}>
            {/* react-pdf Image no tiene prop alt; el texto "DTD Cargo" va al lado. */}
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            {logo ? <Image src={logo} style={styles.logo} /> : null}
            <View>
              <Text style={styles.marca}>{marca}</Text>
              <Text style={styles.marcaSub}>Nota de entrega</Text>
            </View>
          </View>
          <View style={styles.headerDoc}>
            <Text style={styles.docKicker}>Nota de entrega</Text>
            <Text style={styles.docCode}>{codigo}</Text>
            <View style={styles.estadoPill}>
              <Text style={styles.estadoText}>{estadoLabel(invoice.status)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.metaRow}>
          {meta.map((linea) => (
            <Text key={linea} style={styles.metaCell}>
              {linea}
            </Text>
          ))}
        </View>

        <View style={styles.cardsRow}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Cliente</Text>
            <Text style={styles.clientName}>{invoice.clientName}</Text>
            {markCaja ? (
              <>
                <Text style={styles.markLabel}>Shipping Mark</Text>
                <Text style={styles.markValue}>{markCaja}</Text>
                {markDifiere ? (
                  <Text style={styles.datoSuave}>{`Debería usar: ${markActual}`}</Text>
                ) : null}
                {markHistorial.length > 0 ? (
                  <Text style={styles.datoSuave}>{`Historial: ${markHistorial.join(" · ")}`}</Text>
                ) : null}
              </>
            ) : null}
          </View>
          <View style={styles.cardLast}>
            <Text style={styles.cardTitle}>Envío</Text>
            <Text style={styles.dato}>{invoice.shipmentCode ?? "Sin envío ligado"}</Text>
            <Text style={styles.datoSuave}>{`Moneda: ${invoice.currency}`}</Text>
          </View>
        </View>

        <View style={styles.thead}>
          <Text style={[styles.th, styles.cDesc, ...(sinTasa ? [styles.conceptoSinTasa] : [])]}>Concepto</Text>
          <Text style={[styles.th, styles.cQty, ...(sinTasa ? [styles.cantidadSinTasa] : [])]}>Cant.</Text>
          <Text style={[styles.th, styles.cPrecio, ...(sinTasa ? [styles.importeSinTasa] : [])]}>P. unitario</Text>
          <Text style={[styles.th, styles.cMonto, ...(sinTasa ? [styles.importeSinTasa] : [])]}>Monto</Text>
        </View>

        {filas.length === 0 ? (
          <View style={styles.tr}>
            <Text style={[styles.dato, styles.cDesc, ...(sinTasa ? [styles.conceptoSinTasa] : [])]}>Sin líneas detalladas.</Text>
          </View>
        ) : (
          filas.map((f, i) => (
            <View key={`${f.desc}-${i}`} style={styles.tr}>
              <Text style={[styles.dato, styles.cDesc, ...(sinTasa ? [styles.conceptoSinTasa] : [])]}>{f.desc}</Text>
              <Text style={[styles.dato, styles.cQty, ...(sinTasa ? [styles.cantidadSinTasa] : [])]}>{fmtMedida(f.qty)}</Text>
              <Text style={[styles.dato, styles.cPrecio, ...(sinTasa ? [styles.importeSinTasa] : [])]}>{m(f.unitPrice)}</Text>
              <Text style={[styles.dato, styles.cMonto, ...(sinTasa ? [styles.importeSinTasa] : [])]}>{m(f.amount)}</Text>
            </View>
          ))
        )}

        <View style={styles.totales}>
          <View style={styles.totalesBox}>
            {llevaIva ? (
              <>
                <View style={styles.totalFila}>
                  <Text style={styles.totalEtiqueta}>Base imponible</Text>
                  <Text style={sinTasa ? [styles.totalValor, styles.totalSinTasa] : styles.totalValor}>{m(t.base)}</Text>
                </View>
                <View style={styles.totalFila}>
                  <Text style={styles.totalEtiqueta}>IVA {t.ivaRate}%</Text>
                  <Text style={sinTasa ? [styles.totalValor, styles.totalSinTasa] : styles.totalValor}>{m(t.ivaAmount)}</Text>
                </View>
              </>
            ) : (
              <View style={styles.totalFila}>
                <Text style={styles.totalEtiqueta}>Subtotal</Text>
                <Text style={sinTasa ? [styles.totalValor, styles.totalSinTasa] : styles.totalValor}>{m(t.base)}</Text>
              </View>
            )}

            <View style={styles.granTotalFila}>
              <Text style={styles.granTotalEtiqueta}>Total</Text>
              <Text style={sinTasa ? [styles.granTotalValor, styles.totalSinTasa] : styles.granTotalValor}>{m(t.total)}</Text>
            </View>

            {t.paid > 0 ? (
              <View style={styles.totalFila}>
                <Text style={styles.totalEtiqueta}>Abonado</Text>
                <Text style={sinTasa ? [styles.totalValor, styles.totalSinTasa] : styles.totalValor}>-{m(t.paid)}</Text>
              </View>
            ) : null}

            {t.balance > 0 ? (
              <View style={styles.totalFila}>
                <Text style={styles.saldoEtiqueta}>Saldo pendiente</Text>
                <Text style={sinTasa ? [styles.saldoValor, styles.totalSinTasa] : styles.saldoValor}>{m(t.balance)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {papel.referencia ? <Text style={styles.aviso}>{papel.referencia}</Text> : null}

        {/* SDD-0556 · «Estado: Anulada» va en letra chica en el meta; con el
            total completo, el papel seguía pareciendo una factura vigente. */}
        {facturaAnulada(invoice) ? (
          <Text style={styles.aviso}>
            Nota de entrega anulada: no hay saldo por pagar.
            {t.paid > 0
              ? ` Lo abonado (${m(t.paid)}) no se descuenta de tu saldo pendiente: ${indicacionPagosEnAnuladas({ singular: true, documento: "nota de entrega" })}.`
              : ""}
          </Text>
        ) : null}

        {/* El descuadre se DENUNCIA, no se corrige: el total que vale es el de
            la DB (el que se cobró). Callarlo dejaría un papel que no se puede
            reconstruir desde sus propias líneas. */}
        {t.descuadre ? (
          <Text style={styles.aviso}>
            {notaDescuadre(t, papel)}
          </Text>
        ) : null}

        {invoice.notes ? (
          <View style={{ marginTop: 16 }}>
            <Text style={styles.bloqueTitulo}>Notas</Text>
            <Text style={styles.nota}>{invoice.notes}</Text>
          </View>
        ) : null}

        {/* SDD-0556 · una anulada no se paga: no lleva «Datos para el pago». */}
        {emisor && emisor.cuentas.length > 0 && !facturaAnulada(invoice) ? (
          <View style={{ marginTop: 18 }}>
            <Text style={styles.bloqueTitulo}>Datos para el pago</Text>
            {emisor.cuentas.map((c) => (
              <Text key={c.accountNumber} style={styles.dato}>
                {c.bankName} · {c.accountType} · {c.currency} · {c.accountNumber}
              </Text>
            ))}
          </View>
        ) : null}

        <Text style={styles.pie}>
          {[marca, contacto].filter(Boolean).join(" · ")}
          {"\n"}
          Documento emitido por DTD Cargo. {papel.pie}
        </Text>
      </Page>
    </Document>
  );
}
