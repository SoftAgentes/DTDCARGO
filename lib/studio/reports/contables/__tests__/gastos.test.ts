import { describe, expect, it } from "vitest";
import {
  buildGastosCuentaCsv,
  buildGastosCuentaPdf,
  buildGastosProveedorCsv,
  buildGastosProveedorPdf,
} from "../export";
import {
  calcularGastosPorCuenta,
  calcularGastosPorProveedor,
  documentosUnicosGastos,
  esGastoVinculadoCxp,
  parseFiltrosGastos,
  queryFiltrosGastos,
  type CxpGastosRow,
  type CuentaGastos,
  type FiltrosGastos,
  type GastoGastosRow,
  type GastosInput,
  type PagoGastosRow,
  type ProveedorRow,
} from "../gastos";
import type { AsientoRow, ContenedorRow, EmbarqueRow, ItemRow } from "../types";

const FILTROS: FiltrosGastos = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  proveedor: null,
  cuenta: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

const PROVEEDORES: ProveedorRow[] = [
  { id: "p1", name: "Proveedor Uno", supplier_code: "PRV-0001", deleted_at: null },
  { id: "p2", name: "Proveedor Dos", supplier_code: "PRV-0002", deleted_at: null },
];

const CUENTAS: CuentaGastos[] = [
  { id: "g6", code: "6", name: "Gastos", type: "G", is_postable: false },
  { id: "g61", code: "6.1", name: "Fletes", type: "G", is_postable: true },
  { id: "g62", code: "6.2", name: "Servicios", type: "G", is_postable: true },
];

function cxp(over: Partial<CxpGastosRow> & { id: string }): CxpGastosRow {
  return {
    bill_code: `CXP-${over.id}`,
    status: "pendiente",
    deleted_at: null,
    supplier_id: "p1",
    supplier_name: "Proveedor Uno",
    concept: "Flete",
    expense_account_id: "g61",
    expense_id: null,
    currency: "USD",
    fx_rate: null,
    total_amount: 100,
    paid_amount: 0,
    issue_date: "2026-03-05",
    due_date: "2026-04-05",
    shipment_id: null,
    consolidation_id: null,
    cost_category: null,
    journal_entry_id: null,
    created_at: "2026-03-05T12:00:00Z",
    ...over,
  };
}

function gasto(over: Partial<GastoGastosRow> & { id: string }): GastoGastosRow {
  return {
    expense_code: `EXP-${over.id}`,
    deleted_at: null,
    amount: 30,
    currency: "USD",
    amount_usd: null,
    fx_rate: null,
    category: "otro",
    scope: "external",
    shipment_id: null,
    expense_consolidation_id: null,
    expense_client_id: null,
    supplier_id: null,
    supplier_bill_id: null,
    billing_mode: "paid",
    account_id: "g61",
    occurred_at: "2026-03-08T15:00:00Z",
    ...over,
  };
}

function pago(over: Partial<PagoGastosRow> & { id: string }): PagoGastosRow {
  return {
    payment_code: `OP-${over.id}`,
    bill_id: "b1",
    amount: 40,
    currency: "USD",
    fx_rate: null,
    paid_at: "2026-03-15",
    deleted_at: null,
    journal_entry_id: null,
    supplier_id: "p1",
    supplier_name: "Proveedor Uno",
    ...over,
  };
}

const CXP: CxpGastosRow[] = [
  cxp({ id: "b1", total_amount: 100, paid_amount: 40, issue_date: "2026-03-05", expense_account_id: "g61" }),
  cxp({
    id: "b2",
    bill_code: "CXP-b2",
    supplier_id: "p2",
    supplier_name: "Proveedor Dos",
    expense_account_id: "g62",
    currency: "VES",
    fx_rate: 36.5,
    total_amount: 365,
    paid_amount: 365,
    status: "pagada",
    issue_date: "2026-03-10",
  }),
  cxp({ id: "b3", bill_code: "CXP-b3", total_amount: 50, issue_date: "2026-02-15" }),
  cxp({ id: "b4", bill_code: "CXP-b4", status: "anulada", total_amount: 999, issue_date: "2026-03-09" }),
  cxp({
    id: "b5",
    bill_code: "CXP-b5",
    currency: "VES",
    fx_rate: null,
    total_amount: 100,
    issue_date: "2026-03-12",
  }),
];

const PAGOS: PagoGastosRow[] = [
  pago({ id: "pay1", bill_id: "b1", amount: 40, paid_at: "2026-03-15", supplier_id: "p1", supplier_name: "Proveedor Uno" }),
  pago({ id: "pay2", bill_id: "b2", amount: 365, currency: "VES", fx_rate: 36.5, paid_at: "2026-03-20", supplier_id: "p2", supplier_name: "Proveedor Dos" }),
  pago({ id: "pay3", bill_id: "b3", amount: 20, paid_at: "2026-02-20", supplier_id: "p1", supplier_name: "Proveedor Uno" }),
  pago({ id: "pay4", bill_id: "b5", amount: 100, currency: "VES", fx_rate: null, paid_at: "2026-03-16", supplier_id: "p1", supplier_name: "Proveedor Uno" }),
];

const GASTOS: GastoGastosRow[] = [
  gasto({ id: "e1", supplier_id: "p1", account_id: "g61", amount: 30, billing_mode: "paid", occurred_at: "2026-03-08T15:00:00Z" }),
  gasto({ id: "e2", supplier_id: "p1", account_id: "g61", amount: 100, supplier_bill_id: "b1", billing_mode: "bill_created", occurred_at: "2026-03-05T15:00:00Z" }),
  gasto({ id: "e3", supplier_id: "p2", account_id: "g62", amount: 10, billing_mode: "bill_linked", occurred_at: "2026-03-10T15:00:00Z" }),
  gasto({ id: "e4", supplier_id: "p1", account_id: "g61", amount: 15, billing_mode: "paid", occurred_at: "2026-03-09T15:00:00Z" }),
  gasto({ id: "e5", supplier_id: null, account_id: null, category: "otro", amount: 5, occurred_at: "2026-03-01T15:00:00Z" }),
  gasto({ id: "e6", supplier_id: "p1", account_id: "g61", amount: 20, occurred_at: "2026-02-10T15:00:00Z" }),
  gasto({ id: "e7", supplier_id: "p1", account_id: "g61", amount: 999, deleted_at: "2026-03-12T00:00:00Z" }),
];

const ASIENTOS: AsientoRow[] = [
  { id: "a-b1", entry_code: "AS-B1", status: "asentado", deleted_at: null, bill_id: "b1" },
  { id: "a-pay1", entry_code: "AS-PAY1", status: "asentado", deleted_at: null, supplier_payment_id: "pay1" },
  { id: "a-e1", entry_code: "AS-E1", status: "asentado", deleted_at: null, expense_id: "e1" },
];

const BASE_INPUT: GastosInput = {
  filtros: FILTROS,
  cxp: CXP.map((b) => (b.id === "b1" ? { ...b, expense_id: "e4" } : b)),
  gastos: GASTOS,
  pagos: PAGOS,
  proveedores: PROVEEDORES,
  cuentas: CUENTAS,
  asientos: ASIENTOS,
};

describe("SDD-0749 · filtros de gastos", () => {
  it("valida fechas, moneda y tasa; conserva proveedor, cuenta y contenedor", () => {
    const malo = parseFiltrosGastos({ desde: "2026-03-31", hasta: "2026-03-01" }, "2026-03-31");
    expect(malo.errores.join(" ")).toContain("no puede ser posterior");
    const sinTasa = parseFiltrosGastos({ moneda: "CNY" }, "2026-03-31");
    expect(sinTasa.errores.join(" ")).toContain("tasa explícita");
    const bueno = parseFiltrosGastos(
      {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        proveedor: "p1",
        cuenta: "g61",
        contenedor: "con1",
        moneda: "VES",
        tasa: "36,5",
      },
      "2026-03-31",
    );
    expect(bueno.errores).toEqual([]);
    expect(bueno.filtros).toMatchObject({
      proveedor: "p1",
      cuenta: "g61",
      contenedor: "con1",
      moneda: "VES",
      tasa: 36.5,
    });
    expect(queryFiltrosGastos(bueno.filtros)).toContain("proveedor=p1");
    expect(queryFiltrosGastos(bueno.filtros)).toContain("cuenta=g61");
  });
});

describe("SDD-0749 · deduplicación gasto–CxP", () => {
  it("detecta vínculo por supplier_bill_id, billing_mode o expense_id de la CxP", () => {
    const conGasto = new Set(["e4"]);
    expect(esGastoVinculadoCxp({ id: "e2", supplier_bill_id: "b1", billing_mode: "paid" }, conGasto)).toBe(true);
    expect(esGastoVinculadoCxp({ id: "e3", supplier_bill_id: null, billing_mode: "bill_linked" }, conGasto)).toBe(true);
    expect(esGastoVinculadoCxp({ id: "e4", supplier_bill_id: null, billing_mode: "paid" }, conGasto)).toBe(true);
    expect(esGastoVinculadoCxp({ id: "e1", supplier_bill_id: null, billing_mode: "paid" }, conGasto)).toBe(false);
  });
});

describe("SDD-0749 · gastos por proveedor", () => {
  it("separa causado, pagado y gasto directo; excluye vinculados del directo y no inventa IVA", () => {
    const r = calcularGastosPorProveedor(BASE_INPUT);
    expect(r.dimension).toBe("proveedor");
    expect(r.totales).toMatchObject({
      causadoUsd: 110,
      pagadoUsd: 50,
      gastoDirectoUsd: 35,
      vinculadosExcluidosUsd: 125,
      costoUsd: 145,
      cxpDocs: 3,
      pagosDocs: 3,
      gastosDocs: 2,
      vinculadosDocs: 3,
      sinTasaCxp: 1,
      sinTasaPagos: 1,
      sinTasaGastos: 0,
    });
    expect(r.totales.costoUsd).toBe(r.totales.causadoUsd + r.totales.gastoDirectoUsd);
    expect(r.notaSinIva).toContain("no se fabrica IVA");

    const p1 = r.grupos.find((g) => g.key === "p1")!;
    expect(p1.proveedorNombre).toBe("Proveedor Uno");
    expect(p1.actual).toMatchObject({
      causadoUsd: 100,
      pagadoUsd: 40,
      gastoDirectoUsd: 30,
      vinculadosExcluidosUsd: 115,
      costoUsd: 130,
      cxpDocs: 2,
      pagosDocs: 2,
      gastosDocs: 1,
      vinculadosDocs: 2,
    });
    expect(p1.anterior).toMatchObject({ causadoUsd: 50, pagadoUsd: 20, gastoDirectoUsd: 20, costoUsd: 70 });
    expect(p1.variaciones.costo.delta).toBe(60);
    expect(p1.cxp.find((d) => d.codigo === "CXP-b1")).toMatchObject({ asientoCodigo: "AS-B1", totalUsd: 100, saldoUsd: 60 });
    expect(p1.cxp.find((d) => d.codigo === "CXP-b5")).toMatchObject({ sinTasa: true, totalUsd: null });
    expect(p1.pagos.find((d) => d.codigo === "OP-pay1")).toMatchObject({ asientoCodigo: "AS-PAY1", montoUsd: 40 });
    expect(p1.gastosDirectos.map((d) => d.codigo)).toEqual(["EXP-e1"]);
    expect(p1.gastosDirectos[0]).toMatchObject({ asientoCodigo: "AS-E1", montoUsd: 30, fecha: "2026-03-08" });
    expect(p1.vinculados.map((d) => d.codigo).sort()).toEqual(["EXP-e2", "EXP-e4"]);

    const p2 = r.grupos.find((g) => g.key === "p2")!;
    expect(p2.actual).toMatchObject({ causadoUsd: 10, pagadoUsd: 10, gastoDirectoUsd: 0, vinculadosExcluidosUsd: 10, costoUsd: 10 });

    const sinProv = r.grupos.find((g) => g.key === "sin-proveedor")!;
    expect(sinProv.actual).toMatchObject({ gastoDirectoUsd: 5, costoUsd: 5 });
    expect(r.advertencias.join(" ")).toContain("gasto(s) vinculados a CxP");
  });

  it("prorratea y filtra por contenedor", () => {
    const contenedores: ContenedorRow[] = [
      { id: "con1", ref: "CONT-1", deleted_at: null },
      { id: "con2", ref: "CONT-2", deleted_at: null },
    ];
    const embarques: EmbarqueRow[] = [{ id: "s1", code: "S-1", deleted_at: null }];
    const items: ItemRow[] = [
      { consolidation_id: "con1", shipment_id: "s1", cbm: 1 },
      { consolidation_id: "con2", shipment_id: "s1", cbm: 1 },
    ];
    const input: GastosInput = {
      filtros: { ...FILTROS, contenedor: "con1" },
      cxp: [cxp({ id: "bc", total_amount: 100, shipment_id: "s1", issue_date: "2026-03-05" })],
      gastos: [gasto({ id: "ec", amount: 20, shipment_id: "s1", occurred_at: "2026-03-06T15:00:00Z" })],
      pagos: [],
      proveedores: PROVEEDORES,
      cuentas: CUENTAS,
      contenedores,
      embarques,
      items,
    };
    const r = calcularGastosPorProveedor(input);
    expect(r.totales.causadoUsd).toBe(50);
    expect(r.totales.gastoDirectoUsd).toBe(10);
    expect(r.totales.costoUsd).toBe(60);
    expect(r.grupos[0].cxp[0].fraccionContenedor).toBe(0.5);
  });

  it("exporta CSV y PDF con marca, detalle y nota de IVA", () => {
    const r = calcularGastosPorProveedor(BASE_INPUT);
    const csv = buildGastosProveedorCsv(r, undefined, new Date("2026-03-31T12:00:00Z"), { detalle: true });
    expect(csv.filename).toContain("gastos-por-proveedor-detalle");
    expect(csv.content).toContain("DTD Cargo — Gastos por proveedor");
    expect(csv.content).toContain("CAUSADO (CxP)");
    expect(csv.content).toContain("GASTOS VINCULADOS A CxP (EXCLUIDOS DEL GASTO DIRECTO)");
    expect(csv.content).toContain("no se fabrica IVA");
    const pdf = buildGastosProveedorPdf(r, undefined, "2026-03-31", { detalle: true });
    expect(pdf.titulo).toBe("Gastos por proveedor");
    expect((pdf.avisos ?? []).join(" ")).toContain("no se fabrica IVA");
    expect(pdf.secciones.map((s) => s.titulo)).toContain("Causado (CxP)");
    expect(pdf.filtros.some((f) => f.label === "Fechas de referencia")).toBe(true);
  });
});

describe("SDD-0749 · gastos por cuenta/categoría", () => {
  it("agrupa por cuenta con jerarquía padre-hijo y respaldo por categoría, con la misma deduplicación", () => {
    const r = calcularGastosPorCuenta(BASE_INPUT);
    expect(r.dimension).toBe("cuenta");
    expect(r.totales).toMatchObject({ causadoUsd: 110, pagadoUsd: 50, gastoDirectoUsd: 35, costoUsd: 145 });

    const padre = r.grupos.find((g) => g.key === "g6")!;
    expect(padre.esGrupo).toBe(true);
    expect(padre.actual.costoUsd).toBe(140); // g61 130 + g62 10; sintético cat:otro queda fuera
    expect(padre.nivel).toBe(0);

    const fletes = r.grupos.find((g) => g.key === "g61")!;
    expect(fletes.esGrupo).toBe(false);
    expect(fletes.nivel).toBe(1);
    expect(fletes.cuentaCodigo).toBe("6.1");
    expect(fletes.actual).toMatchObject({
      causadoUsd: 100,
      pagadoUsd: 40,
      gastoDirectoUsd: 30,
      vinculadosExcluidosUsd: 115,
      costoUsd: 130,
    });

    const servicios = r.grupos.find((g) => g.key === "g62")!;
    expect(servicios.actual.costoUsd).toBe(10);

    const sintetico = r.grupos.find((g) => g.key === "cat:otro")!;
    expect(sintetico.label).toContain("Sin cuenta");
    expect(sintetico.actual.gastoDirectoUsd).toBe(5);
    expect(sintetico.esGrupo).toBe(false);

    // El padre conserva totales con hijas, pero sus documentos propios son solo
    // los suyos; los de las hojas quedan en cada hoja para no duplicar el detalle.
    expect(padre.cxp).toEqual([]);
    expect(padre.pagos).toEqual([]);
    expect(padre.gastosDirectos).toEqual([]);
    expect(padre.vinculados).toEqual([]);

    const unicos = documentosUnicosGastos(r.grupos);
    expect(unicos.cxp.map((d) => d.codigo).sort()).toEqual(["CXP-b1", "CXP-b2", "CXP-b5"]);
    expect(unicos.pagos.map((d) => d.codigo).sort()).toEqual(["OP-pay1", "OP-pay2", "OP-pay4"]);
    expect(unicos.gastosDirectos.map((d) => d.codigo).sort()).toEqual(["EXP-e1", "EXP-e5"]);
    expect(unicos.vinculados.map((d) => d.codigo).sort()).toEqual(["EXP-e2", "EXP-e3", "EXP-e4"]);
    expect(unicos.cxp).toHaveLength(r.totales.cxpDocs);
    expect(unicos.pagos).toHaveLength(r.totales.pagosDocs);
    expect(unicos.gastosDirectos).toHaveLength(r.totales.gastosDocs);
    expect(unicos.vinculados).toHaveLength(r.totales.vinculadosDocs);

    const csv = buildGastosCuentaCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.content).toContain("DTD Cargo — Gastos por cuenta / categoría");
    expect(csv.content).toContain("RESUMEN POR CUENTA / CATEGORÍA");
    const pdf = buildGastosCuentaPdf(r, undefined, "2026-03-31");
    expect(pdf.titulo).toBe("Gastos por cuenta / categoría");
    expect(pdf.secciones[0].filas.some((f) => f[0].includes("6.1 · Fletes"))).toBe(true);

    const csvDetalle = buildGastosCuentaCsv(r, undefined, new Date("2026-03-31T12:00:00Z"), { detalle: true });
    const lineasCsv = csvDetalle.content.split("\r\n");
    for (const codigo of ["CXP-b1", "CXP-b2", "CXP-b5", "OP-pay1", "OP-pay2", "EXP-e1", "EXP-e5", "EXP-e2"]) {
      expect(lineasCsv.filter((l) => l.startsWith(`${codigo},`)).length, codigo).toBe(1);
    }
    const pdfDetalle = buildGastosCuentaPdf(r, undefined, "2026-03-31", { detalle: true });
    const secCxp = pdfDetalle.secciones.find((s) => s.titulo === "Causado (CxP)")!;
    expect(secCxp.filas.map((f) => f[0]).sort()).toEqual(["CXP-b1", "CXP-b2", "CXP-b5"]);
    const secPagos = pdfDetalle.secciones.find((s) => s.titulo.includes("Pagado"))!;
    expect(secPagos.filas.map((f) => f[0]).sort()).toEqual(["OP-pay1", "OP-pay2", "OP-pay4"]);
    const secGastos = pdfDetalle.secciones.find((s) => s.titulo.includes("Gasto directo"))!;
    expect(secGastos.filas.map((f) => f[0]).sort()).toEqual(["EXP-e1", "EXP-e5"]);
  });

  it("filtra por cuenta incluyendo subcuentas y por proveedor", () => {
    const r = calcularGastosPorCuenta({
      ...BASE_INPUT,
      filtros: { ...FILTROS, cuenta: "g6" },
    });
    expect(r.totales.causadoUsd).toBe(110);
    expect(r.totales.pagadoUsd).toBe(50);
    expect(r.totales.gastoDirectoUsd).toBe(30);
    expect(r.totales.costoUsd).toBe(140);
    expect(r.grupos.some((g) => g.key === "cat:otro")).toBe(false);
    // Aun con el padre y sus hojas juntos en la respuesta filtrada, cada documento aparece una vez.
    const unicosPadre = documentosUnicosGastos(r.grupos);
    expect(unicosPadre.cxp).toHaveLength(3);
    expect(unicosPadre.pagos).toHaveLength(3);
    expect(unicosPadre.gastosDirectos).toHaveLength(1);
    expect(unicosPadre.vinculados).toHaveLength(3);

    const r2 = calcularGastosPorProveedor({
      ...BASE_INPUT,
      filtros: { ...FILTROS, proveedor: "p2" },
    });
    expect(r2.grupos).toHaveLength(1);
    expect(r2.totales.causadoUsd).toBe(10);
    expect(r2.totales.pagadoUsd).toBe(10);
  });
});
