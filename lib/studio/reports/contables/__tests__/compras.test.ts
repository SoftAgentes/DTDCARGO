import { describe, expect, it } from "vitest";
import {
  buildComprasProductoCsv,
  buildComprasProductoPdf,
  buildComprasProveedorCsv,
  buildComprasProveedorPdf,
} from "../export";
import {
  CLAVE_SIN_PRODUCTO,
  calcularComprasPorProducto,
  calcularComprasPorProveedor,
  claveProductoDescripcion,
  documentosUnicosCompras,
  parseFiltrosCompras,
  queryFiltrosCompras,
  type ComprasInput,
  type CxpComprasRow,
  type FiltrosCompras,
  type OrdenCompraItemRow,
  type OrdenCompraRow,
  type ProveedorCnRow,
} from "../compras";
import type { CuentaGastos, GastoGastosRow, PagoGastosRow, ProveedorRow } from "../gastos";
import type { AsientoRow, ContenedorRow, EmbarqueRow, ItemRow } from "../types";

const FILTROS: FiltrosCompras = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  proveedor: null,
  producto: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

const PROVEEDORES: ProveedorRow[] = [
  { id: "p1", name: "Proveedor Uno", supplier_code: "PRV-0001", deleted_at: null },
  { id: "p2", name: "Proveedor Dos", supplier_code: "PRV-0002", deleted_at: null },
];

const PROVEEDORES_CN: ProveedorCnRow[] = [
  { id: "cn1", name: "Proveedor Chino", deleted_at: null },
];

const CUENTAS: CuentaGastos[] = [
  { id: "g61", code: "6.1", name: "Fletes", type: "G", is_postable: true },
  { id: "g62", code: "6.2", name: "Servicios", type: "G", is_postable: true },
];

function orden(over: Partial<OrdenCompraRow> & { id: string }): OrdenCompraRow {
  return {
    purchase_order_code: `OC-${over.id}`,
    client_markbox: "DTD-001",
    supplier_id: null,
    supplier_name: null,
    status: "confirmada",
    total_cost_usd: 0,
    bill_id: null,
    created_at: "2026-03-02T15:00:00Z",
    deleted_at: null,
    ...over,
  };
}

function itemOrden(over: Partial<OrdenCompraItemRow> & { id: string; purchase_order_id: string }): OrdenCompraItemRow {
  return {
    description: "Flete maritimo",
    qty: 1,
    unit_cost_usd: 0,
    position: 0,
    ...over,
  };
}

function cxp(over: Partial<CxpComprasRow> & { id: string }): CxpComprasRow {
  return {
    bill_code: `CXP-${over.id}`,
    status: "pendiente",
    deleted_at: null,
    supplier_id: "p1",
    supplier_name: "Proveedor Uno",
    concept: "Compra",
    expense_account_id: "g61",
    expense_id: null,
    currency: "USD",
    fx_rate: null,
    total_amount: 0,
    paid_amount: 0,
    issue_date: "2026-03-03",
    due_date: "2026-04-03",
    shipment_id: null,
    consolidation_id: null,
    cost_category: null,
    journal_entry_id: null,
    created_at: "2026-03-03T12:00:00Z",
    purchase_order_id: null,
    ...over,
  };
}

function pago(over: Partial<PagoGastosRow> & { id: string }): PagoGastosRow {
  return {
    payment_code: `OP-${over.id}`,
    bill_id: "b1",
    amount: 0,
    currency: "USD",
    fx_rate: null,
    paid_at: "2026-03-10",
    deleted_at: null,
    journal_entry_id: null,
    supplier_id: "p1",
    supplier_name: "Proveedor Uno",
    ...over,
  };
}

function gasto(over: Partial<GastoGastosRow> & { id: string }): GastoGastosRow {
  return {
    expense_code: `EXP-${over.id}`,
    deleted_at: null,
    amount: 0,
    currency: "USD",
    amount_usd: null,
    fx_rate: null,
    category: "otro",
    scope: "external",
    shipment_id: null,
    expense_consolidation_id: null,
    expense_client_id: null,
    supplier_id: "p1",
    supplier_bill_id: null,
    billing_mode: "paid",
    account_id: "g61",
    occurred_at: "2026-03-08T15:00:00Z",
    ...over,
  };
}

const ORDENES: OrdenCompraRow[] = [
  orden({ id: "o1", purchase_order_code: "OC-001", supplier_id: "cn1", status: "facturada", total_cost_usd: 200, bill_id: "b1", created_at: "2026-03-02T15:00:00Z" }),
  orden({ id: "o2", purchase_order_code: "OC-002", supplier_id: "p2", status: "confirmada", total_cost_usd: 60, created_at: "2026-03-05T15:00:00Z" }),
  orden({ id: "o3", purchase_order_code: "OC-003", supplier_id: "p1", status: "borrador", total_cost_usd: 999, created_at: "2026-03-06T15:00:00Z" }),
  orden({ id: "o4", purchase_order_code: "OC-004", supplier_id: "p1", status: "cancelada", total_cost_usd: 888, created_at: "2026-03-06T15:00:00Z" }),
  orden({ id: "o5", purchase_order_code: "OC-005", supplier_id: "p1", status: "recibida", total_cost_usd: 40, created_at: "2026-02-10T15:00:00Z" }),
  orden({ id: "o6", purchase_order_code: "OC-006", supplier_id: "cn1", status: "facturada", total_cost_usd: 100, bill_id: "b2", created_at: "2026-03-10T15:00:00Z" }),
  orden({ id: "o7", purchase_order_code: "OC-007", supplier_id: "p2", status: "confirmada", total_cost_usd: 30, created_at: "2026-03-20T15:00:00Z" }),
];

const CLAVE_FLETE = claveProductoDescripcion("Flete maritimo");
const CLAVE_EMBALAJE = claveProductoDescripcion("Embalaje");

const ITEMS_ORDEN: OrdenCompraItemRow[] = [
  itemOrden({ id: "it1", purchase_order_id: "o1", description: "Flete maritimo", qty: 2, unit_cost_usd: 50, position: 0 }),
  itemOrden({ id: "it2", purchase_order_id: "o1", description: "Embalaje", qty: 1, unit_cost_usd: 100, position: 1 }),
  itemOrden({ id: "it3", purchase_order_id: "o2", description: "Flete maritimo", qty: 1, unit_cost_usd: 60, position: 0 }),
  itemOrden({ id: "it5", purchase_order_id: "o5", description: "Servicio de bodega", qty: 1, unit_cost_usd: 40, position: 0 }),
  itemOrden({ id: "it6", purchase_order_id: "o6", description: "Flete maritimo", qty: 1, unit_cost_usd: 60, position: 0 }),
  itemOrden({ id: "it7", purchase_order_id: "o6", description: "Embalaje", qty: 1, unit_cost_usd: 40, position: 1 }),
];

const CXP: CxpComprasRow[] = [
  cxp({ id: "b1", bill_code: "CXP-001", supplier_id: "p1", supplier_name: "Proveedor Uno", total_amount: 200, paid_amount: 80, status: "parcial", issue_date: "2026-03-03", purchase_order_id: "o1" }),
  cxp({ id: "b2", bill_code: "CXP-002", supplier_id: "p2", supplier_name: "Proveedor Dos", expense_account_id: "g62", total_amount: 100, paid_amount: 0, issue_date: "2026-03-12" }),
  cxp({ id: "b3", bill_code: "CXP-003", supplier_id: "p1", supplier_name: "Proveedor Uno", expense_account_id: "g62", total_amount: 50, paid_amount: 50, status: "pagada", issue_date: "2026-03-15" }),
  cxp({ id: "b4", bill_code: "CXP-004", status: "anulada", total_amount: 999, issue_date: "2026-03-16" }),
  cxp({ id: "b5", bill_code: "CXP-005", currency: "VES", fx_rate: null, total_amount: 500, paid_amount: 0, issue_date: "2026-03-17" }),
  cxp({ id: "b6", bill_code: "CXP-006", currency: "VES", fx_rate: 36.5, total_amount: 365, paid_amount: 0, issue_date: "2026-03-18", expense_id: "e3" }),
  cxp({ id: "b7", bill_code: "CXP-007", total_amount: 40, paid_amount: 0, issue_date: "2026-02-15" }),
];

const PAGOS: PagoGastosRow[] = [
  pago({ id: "pay1", bill_id: "b1", amount: 80, paid_at: "2026-03-10" }),
  pago({ id: "pay2", bill_id: "b3", amount: 50, paid_at: "2026-03-20" }),
  pago({ id: "pay3", bill_id: "b7", amount: 20, paid_at: "2026-02-20" }),
  pago({ id: "pay4", bill_id: "b5", amount: 500, currency: "VES", fx_rate: null, paid_at: "2026-03-21" }),
  pago({ id: "pay5", bill_id: "b1", amount: 999, paid_at: "2026-03-12", deleted_at: "2026-03-13T00:00:00Z" }),
];

const GASTOS: GastoGastosRow[] = [
  gasto({ id: "e1", amount: 30, occurred_at: "2026-03-08T15:00:00Z" }),
  gasto({ id: "e2", amount: 50, supplier_bill_id: "b1", billing_mode: "bill_created", occurred_at: "2026-03-03T15:00:00Z" }),
  gasto({ id: "e3", amount: 15, billing_mode: "paid", occurred_at: "2026-03-09T15:00:00Z" }),
  gasto({ id: "e4", amount: 20, supplier_id: "p2", occurred_at: "2026-03-11T15:00:00Z" }),
  gasto({ id: "e5", amount: 5, supplier_id: null, occurred_at: "2026-03-01T15:00:00Z" }),
  gasto({ id: "e6", amount: 10, occurred_at: "2026-02-10T15:00:00Z" }),
  gasto({ id: "e7", amount: 999, deleted_at: "2026-03-12T00:00:00Z" }),
];

const ASIENTOS: AsientoRow[] = [
  { id: "a-b1", entry_code: "AS-B1", status: "asentado", deleted_at: null, bill_id: "b1" },
  { id: "a-b2", entry_code: "AS-B2", status: "asentado", deleted_at: null, bill_id: "b2" },
  { id: "a-pay1", entry_code: "AS-PAY1", status: "asentado", deleted_at: null, supplier_payment_id: "pay1" },
  { id: "a-e1", entry_code: "AS-E1", status: "asentado", deleted_at: null, expense_id: "e1" },
];

const BASE_INPUT: ComprasInput = {
  filtros: FILTROS,
  ordenes: ORDENES,
  itemsOrden: ITEMS_ORDEN,
  cxp: CXP,
  gastos: GASTOS,
  pagos: PAGOS,
  proveedores: PROVEEDORES,
  proveedoresCn: PROVEEDORES_CN,
  cuentas: CUENTAS,
  asientos: ASIENTOS,
};

describe("SDD-0754 · filtros de compras", () => {
  it("valida fechas, moneda y tasa; conserva proveedor, producto y contenedor", () => {
    const malo = parseFiltrosCompras({ desde: "2026-03-31", hasta: "2026-03-01" }, "2026-03-31");
    expect(malo.errores.join(" ")).toContain("no puede ser posterior");
    const sinTasa = parseFiltrosCompras({ moneda: "VES" }, "2026-03-31");
    expect(sinTasa.errores.join(" ")).toContain("tasa explícita");
    const maloFecha = parseFiltrosCompras({ desde: "31/03/2026" }, "2026-03-31");
    expect(maloFecha.errores.join(" ")).toContain("fecha válida");
    const bueno = parseFiltrosCompras(
      {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        proveedor: "cn1",
        producto: CLAVE_FLETE,
        contenedor: "con1",
        moneda: "CNY",
        tasa: "7,2",
      },
      "2026-03-31",
    );
    expect(bueno.errores).toEqual([]);
    expect(bueno.filtros).toMatchObject({
      proveedor: "cn1",
      producto: CLAVE_FLETE,
      contenedor: "con1",
      moneda: "CNY",
      tasa: 7.2,
    });
    const qs = queryFiltrosCompras(bueno.filtros);
    expect(qs).toContain("proveedor=cn1");
    expect(qs).toContain("producto=desc");
    expect(qs).toContain("contenedor=con1");
    expect(qs).toContain("moneda=CNY");
  });
});

describe("SDD-0754 · compras por proveedor", () => {
  it("separa ordenado, causado, pagado, pendiente y gasto directo sin doble conteo", () => {
    const r = calcularComprasPorProveedor(BASE_INPUT);
    expect(r.dimension).toBe("proveedor");
    expect(r.totales).toMatchObject({
      ordenadoUsd: 390,
      ordenadoConCxpUsd: 300,
      ordenadoSinCxpUsd: 90,
      causadoUsd: 360,
      pagadoUsd: 130,
      pendienteUsd: 230,
      gastoDirectoUsd: 55,
      vinculadosExcluidosUsd: 65,
      costoUsd: 415,
      ocDocs: 4,
      cxpDocs: 5,
      pagosDocs: 3,
      gastosDocs: 3,
      vinculadosDocs: 2,
      sinTasaCxp: 1,
      sinTasaPagos: 1,
      sinTasaGastos: 0,
    });
    expect(r.totales.costoUsd).toBe(r.totales.causadoUsd + r.totales.gastoDirectoUsd);
    expect(r.totales.costoUsd).not.toBe(r.totales.ordenadoUsd);
    expect(r.notaBase).toContain("lo ordenado es compromiso");
    expect(r.notaSinIva).toContain("no se fabrica IVA");
    expect(r.advertencias.join(" ")).toContain("gasto(s) vinculados a CxP");
    expect(r.advertencias.join(" ")).toContain("CxP sin tasa");

    expect(r.totalesAnterior).toMatchObject({
      ordenadoUsd: 40,
      causadoUsd: 40,
      pagadoUsd: 20,
      pendienteUsd: 40,
      gastoDirectoUsd: 10,
      costoUsd: 50,
    });
    expect(r.rangoAnterior).toEqual({ desde: "2026-01-29", hasta: "2026-02-28" });

    const chino = r.grupos.find((g) => g.key === "cn:cn1")!;
    expect(chino.label).toBe("Proveedor Chino");
    expect(chino.actual).toMatchObject({
      ordenadoUsd: 300,
      ordenadoConCxpUsd: 300,
      ordenadoSinCxpUsd: 0,
      causadoUsd: 300,
      pagadoUsd: 80,
      pendienteUsd: 220,
      gastoDirectoUsd: 0,
      costoUsd: 300,
      ocDocs: 2,
      cxpDocs: 2,
      pagosDocs: 1,
    });
    expect(chino.ordenes.map((d) => d.codigo).sort()).toEqual(["OC-001", "OC-006"]);
    expect(chino.cxp.map((d) => d.codigo).sort()).toEqual(["CXP-001", "CXP-002"]);
    expect(chino.cxp.find((d) => d.codigo === "CXP-001")).toMatchObject({
      ordenCodigo: "OC-001",
      montoUsd: 200,
      saldoUsd: 120,
      asientoCodigo: "AS-B1",
    });
    expect(chino.pagos[0]).toMatchObject({ codigo: "OP-pay1", ordenCodigo: "OC-001", montoUsd: 80, asientoCodigo: "AS-PAY1" });

    const p1 = r.grupos.find((g) => g.key === "p:p1")!;
    expect(p1.actual).toMatchObject({
      ordenadoUsd: 0,
      causadoUsd: 60,
      pagadoUsd: 50,
      pendienteUsd: 10,
      gastoDirectoUsd: 30,
      vinculadosExcluidosUsd: 65,
      costoUsd: 90,
      sinTasaCxp: 1,
      sinTasaPagos: 1,
    });
    expect(p1.anterior).toMatchObject({ ordenadoUsd: 40, causadoUsd: 40, pagadoUsd: 20, costoUsd: 50 });
    expect(p1.variaciones.costo.delta).toBe(40);
    expect(p1.variaciones.costo.pct).toBe(80);
    expect(p1.gastosDirectos.map((d) => d.codigo)).toEqual(["EXP-e1"]);
    expect(p1.vinculados.map((d) => d.codigo).sort()).toEqual(["EXP-e2", "EXP-e3"]);
    expect(p1.cxp.find((d) => d.codigo === "CXP-005")).toMatchObject({ sinTasa: true, montoUsd: null, saldoUsd: null });

    const p2 = r.grupos.find((g) => g.key === "p:p2")!;
    expect(p2.actual).toMatchObject({
      ordenadoUsd: 90,
      ordenadoConCxpUsd: 0,
      ordenadoSinCxpUsd: 90,
      causadoUsd: 0,
      gastoDirectoUsd: 20,
      costoUsd: 20,
      ocDocs: 2,
    });

    const sinProv = r.grupos.find((g) => g.key === "sin-proveedor")!;
    expect(sinProv.actual).toMatchObject({ gastoDirectoUsd: 5, costoUsd: 5 });

    // Excluye borradores, canceladas, anuladas y borrados.
    const codigos = [
      ...chino.ordenes,
      ...p1.ordenes,
      ...p2.ordenes,
    ].map((d) => d.codigo);
    expect(codigos).not.toContain("OC-003");
    expect(codigos).not.toContain("OC-004");
    expect([...p1.cxp, ...chino.cxp, ...p2.cxp].map((d) => d.codigo)).not.toContain("CXP-004");
    expect([...p1.pagos, ...chino.pagos, ...p2.pagos].map((d) => d.codigo)).not.toContain("OP-pay5");
    expect(p1.gastosDirectos.map((d) => d.codigo)).not.toContain("EXP-e7");
  });

  it("filtra por proveedor, producto y contenedor con prorrateo", () => {
    const soloChino = calcularComprasPorProveedor({
      ...BASE_INPUT,
      filtros: { ...FILTROS, proveedor: "cn:cn1" },
    });
    expect(soloChino.grupos).toHaveLength(1);
    expect(soloChino.totales).toMatchObject({ ordenadoUsd: 300, causadoUsd: 300, pagadoUsd: 80, pendienteUsd: 220 });
    expect(soloChino.totales.gastoDirectoUsd).toBe(0);

    const soloFlete = calcularComprasPorProducto({
      ...BASE_INPUT,
      filtros: { ...FILTROS, producto: CLAVE_FLETE },
    });
    const flete = soloFlete.grupos.find((g) => g.key === CLAVE_FLETE)!;
    expect(flete.actual).toMatchObject({
      ordenadoUsd: 220,
      causadoUsd: 160,
      pagadoUsd: 40,
      pendienteUsd: 120,
      costoUsd: 160,
    });
    expect(flete.ordenes.map((d) => [d.codigo, d.montoUsd]).sort()).toEqual([
      ["OC-001", 100],
      ["OC-002", 60],
      ["OC-006", 60],
    ]);
    expect(flete.cxp.map((d) => [d.codigo, d.montoUsd]).sort()).toEqual([
      ["CXP-001", 100],
      ["CXP-002", 60],
    ]);
    expect(soloFlete.grupos.some((g) => g.key === CLAVE_SIN_PRODUCTO)).toBe(false);

    const contenedores: ContenedorRow[] = [
      { id: "con1", ref: "CONT-1", deleted_at: null },
      { id: "con2", ref: "CONT-2", deleted_at: null },
    ];
    const embarques: EmbarqueRow[] = [{ id: "s1", code: "S-1", deleted_at: null }];
    const items: ItemRow[] = [
      { consolidation_id: "con1", shipment_id: "s1", cbm: 1 },
      { consolidation_id: "con2", shipment_id: "s1", cbm: 1 },
    ];
    const rCont = calcularComprasPorProveedor({
      ...BASE_INPUT,
      filtros: { ...FILTROS, contenedor: "con1", proveedor: "cn:cn1" },
      cxp: CXP.map((b) => (b.id === "b1" ? { ...b, shipment_id: "s1" } : b)),
      contenedores,
      embarques,
      items,
    });
    expect(rCont.totales).toMatchObject({
      ordenadoUsd: 100, // o1 200 * 0.5; o6 no entra porque su CxP b2 no tiene contenedor
      causadoUsd: 100, // b1 200 * 0.5
      pagadoUsd: 40, // pay1 80 * 0.5
      pendienteUsd: 60, // b1 saldo 120 * 0.5
    });
    const chino = rCont.grupos.find((g) => g.key === "cn:cn1")!;
    expect(chino.ordenes.find((d) => d.codigo === "OC-001")?.montoUsd).toBe(100);
    expect(chino.ordenes.find((d) => d.codigo === "OC-001")?.fraccionContenedor).toBe(0.5);
    expect(chino.ordenes.some((d) => d.codigo === "OC-006")).toBe(false);
  });

  it("exporta CSV y PDF con marca, detalle, conciliación y deduplicación", () => {
    const r = calcularComprasPorProveedor(BASE_INPUT);
    const csv = buildComprasProveedorCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toContain("compras-por-proveedor");
    expect(csv.content).toContain("DTD Cargo — Compras por proveedor");
    expect(csv.content).toContain("RESUMEN POR PROVEEDOR");
    expect(csv.content).toContain("lo ordenado es compromiso");
    expect(csv.content).not.toContain("ORDENES DE COMPRA");
    const lineasResumen = csv.content.split("\r\n");
    expect(lineasResumen.find((l) => l.startsWith("cn:cn1,"))).toContain("300");
    const csvDetalle = buildComprasProveedorCsv(r, undefined, new Date("2026-03-31T12:00:00Z"), { detalle: true });
    expect(csvDetalle.filename).toContain("compras-por-proveedor-detalle");
    expect(csvDetalle.content).toContain("ORDENES DE COMPRA");
    expect(csvDetalle.content).toContain("CAUSADO (CxP)");
    expect(csvDetalle.content).toContain("PAGADO (ORDENES DE PAGO)");
    expect(csvDetalle.content).toContain("GASTO DIRECTO (NO VINCULADO A CxP)");
    expect(csvDetalle.content).toContain("GASTOS VINCULADOS A CxP (EXCLUIDOS DEL GASTO DIRECTO)");
    const lineas = csvDetalle.content.split("\r\n");
    for (const codigo of ["OC-001", "OC-006", "CXP-001", "CXP-002", "OP-pay1", "EXP-e1", "EXP-e2", "EXP-e3"]) {
      expect(lineas.filter((l) => l.startsWith(`${codigo},`)).length, codigo).toBe(1);
    }
    const pdf = buildComprasProveedorPdf(r, undefined, "2026-03-31");
    expect(pdf.titulo).toBe("Compras por proveedor");
    expect((pdf.avisos ?? []).join(" ")).toContain("no se fabrica IVA");
    expect(pdf.secciones.map((s) => s.titulo)).toContain("Resumen por proveedor");
    expect(pdf.secciones.map((s) => s.titulo)).not.toContain("Causado (CxP)");
    expect(pdf.filtros.some((f) => f.label === "Fechas de referencia")).toBe(true);
    const pdfDetalle = buildComprasProveedorPdf(r, undefined, "2026-03-31", { detalle: true });
    expect(pdfDetalle.secciones.map((s) => s.titulo)).toEqual(
      expect.arrayContaining([
        "Resumen por proveedor",
        "Órdenes de compra (ordenado)",
        "Causado (CxP)",
        "Pagado (órdenes de pago)",
        "Gasto directo (no vinculado a CxP)",
        "Gastos vinculados a CxP (excluidos del gasto directo)",
      ]),
    );
  });

  it("convierte a la moneda elegida con tasa explícita y conserva USD canónico", () => {
    const r = calcularComprasPorProveedor({
      ...BASE_INPUT,
      filtros: { ...FILTROS, moneda: "VES", tasa: 36.5 },
    });
    const csv = buildComprasProveedorCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    const lineaTotal = csv.content.split("\r\n").find((l) => l.startsWith("TOTAL,"))!;
    // costo 415 USD * 36.5 = 15147,5
    expect(lineaTotal).toContain("15147.5");
    const pdf = buildComprasProveedorPdf(r, undefined, "2026-03-31");
    expect(pdf.filtros.some((f) => f.label === "Moneda" && f.value.includes("VES"))).toBe(true);
    expect(r.advertencias.join(" ")).toContain("tasa explícita");
  });
});

describe("SDD-0754 · compras por producto", () => {
  it("agrupa por descripción de línea y reparte OC y CxP vinculadas sin perder centavos", () => {
    const r = calcularComprasPorProducto(BASE_INPUT);
    expect(r.dimension).toBe("producto");
    expect(r.totales).toMatchObject({
      ordenadoUsd: 390,
      causadoUsd: 360,
      pagadoUsd: 130,
      pendienteUsd: 230,
      gastoDirectoUsd: 55,
      costoUsd: 415,
    });
    const sumaGrupos = r.grupos.reduce(
      (s, g) => ({
        ordenado: Math.round((s.ordenado + g.actual.ordenadoUsd) * 100) / 100,
        causado: Math.round((s.causado + g.actual.causadoUsd) * 100) / 100,
        pagado: Math.round((s.pagado + g.actual.pagadoUsd) * 100) / 100,
        pendiente: Math.round((s.pendiente + g.actual.pendienteUsd) * 100) / 100,
        costo: Math.round((s.costo + g.actual.costoUsd) * 100) / 100,
      }),
      { ordenado: 0, causado: 0, pagado: 0, pendiente: 0, costo: 0 },
    );
    expect(sumaGrupos).toEqual({
      ordenado: r.totales.ordenadoUsd,
      causado: r.totales.causadoUsd,
      pagado: r.totales.pagadoUsd,
      pendiente: r.totales.pendienteUsd,
      costo: r.totales.costoUsd,
    });

    const flete = r.grupos.find((g) => g.key === CLAVE_FLETE)!;
    expect(flete.label).toBe("Flete maritimo");
    expect(flete.actual).toMatchObject({
      ordenadoUsd: 220,
      causadoUsd: 160,
      pagadoUsd: 40,
      pendienteUsd: 120,
      costoUsd: 160,
    });
    const embalaje = r.grupos.find((g) => g.key === CLAVE_EMBALAJE)!;
    expect(embalaje.actual).toMatchObject({
      ordenadoUsd: 140,
      causadoUsd: 140,
      pagadoUsd: 40,
      pendienteUsd: 100,
      costoUsd: 140,
    });
    const sinProducto = r.grupos.find((g) => g.key === CLAVE_SIN_PRODUCTO)!;
    expect(sinProducto.actual).toMatchObject({
      ordenadoUsd: 30,
      causadoUsd: 60,
      pagadoUsd: 50,
      pendienteUsd: 10,
      gastoDirectoUsd: 55,
      vinculadosExcluidosUsd: 65,
      costoUsd: 115,
      sinTasaCxp: 1,
      sinTasaPagos: 1,
    });

    const csv = buildComprasProductoCsv(r, undefined, new Date("2026-03-31T12:00:00Z"), { detalle: true });
    expect(csv.filename).toContain("compras-por-producto-detalle");
    expect(csv.content).toContain("DTD Cargo — Compras por producto");
    expect(csv.content).toContain("RESUMEN POR PRODUCTO");
    const lineas = csv.content.split("\r\n");
    // CXP-001 aparece una vez por producto con su participación (100 y 100), no dos veces con 200.
    const b1 = lineas.filter((l) => l.startsWith("CXP-001,"));
    expect(b1).toHaveLength(2);
    expect(b1.map((l) => l.split(",")[10]).sort()).toEqual(["100", "100"]);
    const pdf = buildComprasProductoPdf(r, undefined, "2026-03-31", { detalle: true });
    expect(pdf.titulo).toBe("Compras por producto");
    const secCxp = pdf.secciones.find((s) => s.titulo === "Causado (CxP)")!;
    expect(secCxp.filas.filter((f) => f[0] === "CXP-001")).toHaveLength(2);
  });

  it("un documento repartido conserva una fila por producto en documentos únicos y los gastos van a Sin producto", () => {
    const r = calcularComprasPorProducto(BASE_INPUT);
    const porProveedor = calcularComprasPorProveedor(BASE_INPUT);
    const unicosProv = documentosUnicosCompras(porProveedor.grupos, "proveedor");
    const unicosProd = documentosUnicosCompras(r.grupos, "producto");
    expect(unicosProv.cxp.map((d) => d.codigo).sort()).toEqual(["CXP-001", "CXP-002", "CXP-003", "CXP-005", "CXP-006"]);
    expect(unicosProd.cxp.filter((d) => d.codigo === "CXP-001")).toHaveLength(2);
    expect(unicosProv.ordenes).toHaveLength(4);
    expect(unicosProd.ordenes).toHaveLength(6); // OC-001 y OC-006 se reparten en 2 productos; OC-002 y OC-007 en 1
    expect(unicosProv.gastosDirectos.map((d) => d.codigo).sort()).toEqual(["EXP-e1", "EXP-e4", "EXP-e5"]);
    expect(unicosProd.gastosDirectos.every((d) => d.productoClave === CLAVE_SIN_PRODUCTO)).toBe(true);
  });
});
