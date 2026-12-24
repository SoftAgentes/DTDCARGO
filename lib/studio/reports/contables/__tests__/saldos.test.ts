import { describe, expect, it } from "vitest";
import {
  buildSaldosClienteCsv,
  buildSaldosClientePdf,
  buildSaldosProveedorCsv,
  buildSaldosProveedorPdf,
} from "../export";
import {
  calcularSaldosPorCliente,
  calcularSaldosPorProveedor,
  filtrosAgingParaSaldos,
  hrefDetalleSaldosCliente,
  hrefDetalleSaldosProveedor,
  hrefPdfSaldosCliente,
  hrefPdfSaldosProveedor,
  opcionesDeClientesSaldos,
  opcionesDeProveedoresSaldos,
  parseFiltrosSaldos,
  queryFiltrosSaldos,
  type FiltrosSaldos,
} from "../saldos";
import {
  calcularAging,
  sumarDias,
  type AgingInput,
  type AgingResultado,
  type AsientoRow,
  type ClienteRow,
  type CxpRow,
  type FacturaRow,
  type FiltrosReporte,
  type ReciboRow,
  type PagoProveedorRow,
} from "../types";
import type { ProveedorSaldoRow } from "../saldos";

const FILTROS: FiltrosSaldos = {
  corte: "2026-03-31",
  corteAnterior: "2026-02-28",
  cliente: null,
  proveedor: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

const CLIENTES: ClienteRow[] = [
  { id: "CLI-1", markbox: "DTD-0001", name: "Alfa Cargo", merged_into_client_id: null, deleted_at: null },
  {
    id: "CLI-2",
    markbox: "DTD-0002",
    name: "Alfa Viejo",
    merged_into_client_id: "CLI-1",
    deleted_at: "2026-01-15T00:00:00Z",
  },
  { id: "CLI-3", markbox: "DTD-0003", name: "Beta Logística", merged_into_client_id: null, deleted_at: null },
  { id: "CLI-4", markbox: "DTD-0004", name: "Gamma Cargo", merged_into_client_id: null, deleted_at: null },
];

const PROVEEDORES: ProveedorSaldoRow[] = [
  { id: "SUP1", name: "Proveedor Uno", deleted_at: null },
  { id: "SUP2", name: "Proveedor Dos", deleted_at: null },
  { id: "SUP3", name: "Proveedor Sin Saldo", deleted_at: null },
];

function factura(
  over: Partial<FacturaRow> & Pick<FacturaRow, "id" | "invoice_code">,
): FacturaRow {
  return {
    status: "emitida",
    client_markbox: "DTD-0001",
    client_name: "Alfa Cargo",
    shipment_id: null,
    shipment_code: null,
    currency: "USD",
    fx_rate: null,
    base_amount: 100,
    iva_amount: 0,
    total_amount: 100,
    issued_at: "2026-03-10",
    due_date: "2026-04-10",
    paid_amount: 0,
    created_at: "2026-03-10T12:00:00Z",
    ...over,
  };
}

function cxp(over: Partial<CxpRow> & Pick<CxpRow, "id" | "bill_code">): CxpRow {
  return {
    status: "pendiente",
    supplier_id: "SUP1",
    supplier_name: "Proveedor Uno",
    concept: "Flete",
    currency: "USD",
    fx_rate: null,
    total_amount: 100,
    paid_amount: 0,
    issue_date: "2026-03-05",
    due_date: "2026-04-05",
    shipment_id: null,
    consolidation_id: null,
    cost_category: null,
    created_at: "2026-03-05T12:00:00Z",
    ...over,
  };
}

function agingInput(over: Partial<AgingInput> = {}): AgingInput {
  const asientos: AsientoRow[] = [
    { id: "AS-F1", entry_code: "A-1", source: "invoice", status: "asentado", invoice_id: "F1" },
    { id: "AS-R1", entry_code: "A-3", source: "receipt", status: "asentado", receipt_id: "R1" },
    { id: "AS-B1", entry_code: "A-2", source: "supplier_bill", status: "asentado", bill_id: "B1" },
    { id: "AS-P2", entry_code: "A-4", source: "supplier_payment", status: "asentado", supplier_payment_id: "P2" },
  ];
  const filtros: FiltrosReporte = {
    desde: "2026-03-01",
    hasta: "2026-03-31",
    cliente: null,
    contenedor: null,
    moneda: "USD",
    tasa: null,
  };
  const facturas: FacturaRow[] = [
    // Alfa vigente: 300; también existía al corte anterior (300).
    factura({
      id: "F1",
      invoice_code: "ND-1",
      client_markbox: "DTD-0001",
      client_name: "Alfa Cargo",
      shipment_id: "S1",
      shipment_code: "S-1",
      issued_at: "2026-02-10",
      due_date: "2026-03-10",
      base_amount: 300,
      total_amount: 300,
    }),
    // Alfa viejo (fusionado a DTD-0001): 200 nuevos en marzo.
    factura({
      id: "F2",
      invoice_code: "ND-2",
      client_markbox: "DTD-0002",
      client_name: "Alfa Viejo",
      issued_at: "2026-03-05",
      due_date: "2026-04-05",
      base_amount: 200,
      total_amount: 200,
    }),
    // Beta: 150 al corte anterior; se cobra el 10/03 y queda saldada al corte.
    factura({
      id: "F3",
      invoice_code: "ND-3",
      client_markbox: "DTD-0003",
      client_name: "Beta Logística",
      issued_at: "2026-02-01",
      due_date: "2026-02-10",
      base_amount: 150,
      total_amount: 150,
      paid_amount: 150,
      status: "pagada",
    }),
    // Beta: documento sin tasa al corte (no suma en USD, se muestra aparte).
    factura({
      id: "F4",
      invoice_code: "ND-4",
      client_markbox: "DTD-0003",
      client_name: "Beta Logística",
      currency: "VES",
      fx_rate: null,
      issued_at: "2026-03-15",
      due_date: "2026-03-20",
      base_amount: 1000,
      total_amount: 1000,
    }),
    // Gamma: 50 al corte anterior; se cobra el 05/03 y queda sin saldo al corte.
    factura({
      id: "F5",
      invoice_code: "ND-5",
      client_markbox: "DTD-0004",
      client_name: "Gamma Cargo",
      issued_at: "2026-02-15",
      due_date: "2026-02-20",
      base_amount: 50,
      total_amount: 50,
      paid_amount: 50,
      status: "pagada",
    }),
    // Alfa: documento sin tasa al corte.
    factura({
      id: "F6",
      invoice_code: "ND-6",
      client_markbox: "DTD-0001",
      client_name: "Alfa Cargo",
      currency: "CNY",
      fx_rate: null,
      issued_at: "2026-03-20",
      due_date: "2026-03-25",
      base_amount: 700,
      total_amount: 700,
    }),
    // Anulada: no debe aparecer.
    factura({
      id: "F7",
      invoice_code: "ND-ANULADA",
      client_markbox: "DTD-0001",
      client_name: "Alfa Cargo",
      status: "anulada",
      base_amount: 999,
      total_amount: 999,
    }),
  ];
  const recibos: ReciboRow[] = [
    { id: "R1", receipt_code: "RC-1", invoice_id: "F3", amount: 150, currency: "USD", fx_rate: null, received_at: "2026-03-10" },
    { id: "R2", receipt_code: "RC-2", invoice_id: "F5", amount: 50, currency: "USD", fx_rate: null, received_at: "2026-03-05" },
  ];
  const cxpRows: CxpRow[] = [
    cxp({
      id: "B1",
      bill_code: "CXP-1",
      supplier_id: "SUP1",
      supplier_name: "Proveedor Uno",
      shipment_id: "S1",
      issue_date: "2026-02-01",
      due_date: "2026-03-01",
      total_amount: 400,
    }),
    cxp({
      id: "B2",
      bill_code: "CXP-2",
      supplier_id: "SUP1",
      supplier_name: "Proveedor Uno",
      issue_date: "2026-03-10",
      due_date: "2026-03-15",
      total_amount: 150,
      paid_amount: 50,
      status: "parcial",
    }),
    cxp({
      id: "B3",
      bill_code: "CXP-3",
      supplier_id: "SUP2",
      supplier_name: "Proveedor Dos",
      issue_date: "2026-02-05",
      due_date: "2026-02-10",
      total_amount: 250,
      paid_amount: 250,
      status: "pagada",
    }),
    cxp({
      id: "B4",
      bill_code: "CXP-4",
      supplier_id: "SUP2",
      supplier_name: "Proveedor Dos",
      currency: "VES",
      fx_rate: null,
      issue_date: "2026-03-12",
      due_date: "2026-03-25",
      total_amount: 500,
    }),
    cxp({
      id: "B5",
      bill_code: "CXP-ANULADA",
      supplier_id: "SUP2",
      supplier_name: "Proveedor Dos",
      status: "anulada",
      total_amount: 888,
    }),
  ];
  const pagosProveedor: PagoProveedorRow[] = [
    { id: "P1", payment_code: "OP-1", bill_id: "B2", amount: 50, currency: "USD", fx_rate: null, paid_at: "2026-03-20" },
    { id: "P2", payment_code: "OP-2", bill_id: "B3", amount: 250, currency: "USD", fx_rate: null, paid_at: "2026-03-10" },
  ];
  return {
    filtros,
    corte: "2026-03-31",
    corteAnterior: "2026-02-28",
    contenedores: [
      { id: "C1", ref: "DTD-CONSOL-1" },
      { id: "C2", ref: "DTD-CONSOL-2" },
    ],
    items: [
      { consolidation_id: "C1", shipment_id: "S1", cbm: 10 },
      { consolidation_id: "C2", shipment_id: "S1", cbm: 10 },
    ],
    embarques: [
      { id: "S1", code: "S-1", client_markbox: "DTD-0001", client_name: "Alfa Cargo" },
    ],
    facturas,
    recibos,
    cxp: cxpRows,
    pagosProveedor,
    asientos,
    ...over,
  };
}

function agingPara(filtros: FiltrosSaldos, opts: { soloActual?: boolean } = {}) {
  const base = filtrosAgingParaSaldos(filtros);
  const actual = calcularAging(
    agingInput({ filtros: base.filtros, corte: base.corte, corteAnterior: base.corteAnterior }),
  );
  if (opts.soloActual) return { actual, anterior: undefined as AgingResultado | undefined };
  const filtrosPrevios: FiltrosReporte = {
    ...base.filtros,
    desde: sumarDias(filtros.corteAnterior, -1),
    hasta: filtros.corteAnterior,
  };
  const anterior = calcularAging(
    agingInput({
      filtros: filtrosPrevios,
      corte: filtros.corteAnterior,
      corteAnterior: sumarDias(filtros.corteAnterior, -1),
    }),
  );
  return { actual, anterior };
}

function reporteCliente(filtros: FiltrosSaldos = FILTROS, soloActual = false) {
  const { actual, anterior } = agingPara(filtros, { soloActual });
  return calcularSaldosPorCliente({
    filtros,
    aging: actual,
    agingAnterior: anterior,
    clientes: CLIENTES,
  });
}

function reporteProveedor(filtros: FiltrosSaldos = FILTROS) {
  const { actual, anterior } = agingPara(filtros);
  return calcularSaldosPorProveedor({
    filtros,
    aging: actual,
    agingAnterior: anterior,
    proveedores: PROVEEDORES,
  });
}

describe("SDD-0756 · filtros de Saldos", () => {
  it("normaliza corte, comparativo por defecto y moneda con tasa explícita", () => {
    const { filtros, errores } = parseFiltrosSaldos(
      {
        corte: "2026-03-31",
        cliente: " dtd-0002 ",
        proveedor: " SUP1 ",
        contenedor: " C1 ",
        moneda: "ves",
        tasa: "36,5",
      },
      "2026-03-31",
    );
    expect(errores).toEqual([]);
    expect(filtros).toEqual({
      corte: "2026-03-31",
      corteAnterior: "2026-02-28",
      cliente: "DTD-0002",
      proveedor: "SUP1",
      contenedor: "C1",
      moneda: "VES",
      tasa: 36.5,
    });
    expect(queryFiltrosSaldos(filtros)).toBe(
      "corte=2026-03-31&comparar=2026-02-28&cliente=DTD-0002&proveedor=SUP1&contenedor=C1&moneda=VES&tasa=36.5",
    );
  });

  it("rechaza fechas inválidas, comparativo no anterior y moneda sin tasa", () => {
    const malCorte = parseFiltrosSaldos({ corte: "2026-02-30" }, "2026-03-31");
    expect(malCorte.errores).toContain("La fecha de corte no es una fecha válida (AAAA-MM-DD).");

    const malComparar = parseFiltrosSaldos(
      { corte: "2026-03-31", comparar: "2026-04-01" },
      "2026-03-31",
    );
    expect(malComparar.errores).toContain(
      "El corte comparativo debe ser anterior a la fecha de corte.",
    );

    const sinTasa = parseFiltrosSaldos({ moneda: "CNY" }, "2026-03-31");
    expect(sinTasa.errores.some((e) => e.includes("tasa explícita mayor que 0"))).toBe(true);

    const monedaMala = parseFiltrosSaldos({ moneda: "EUR" }, "2026-03-31");
    expect(monedaMala.errores).toContain("La moneda debe ser USD, VES o CNY.");
  });

  it("traduce los filtros al Aging conservando contenedor y moneda, sin filtrar cliente", () => {
    const base = filtrosAgingParaSaldos({
      ...FILTROS,
      cliente: "DTD-0002",
      proveedor: "SUP1",
      contenedor: "C1",
      moneda: "VES",
      tasa: 36.5,
    });
    expect(base.filtros.cliente).toBeNull();
    expect(base.filtros.contenedor).toBe("C1");
    expect(base.filtros.moneda).toBe("VES");
    expect(base.filtros.tasa).toBe(36.5);
    expect(base.corte).toBe("2026-03-31");
    expect(base.corteAnterior).toBe("2026-02-28");
  });

  it("arma URLs de PDF y detalle conservando los filtros", () => {
    const f = { ...FILTROS, cliente: "DTD-0001", contenedor: "C1" };
    expect(hrefPdfSaldosCliente(f)).toContain("/studio/reportes/saldos-cliente/pdf?corte=2026-03-31");
    expect(hrefPdfSaldosProveedor(f)).toContain("/studio/reportes/saldos-proveedor/pdf?corte=2026-03-31");
    const detalle = hrefDetalleSaldosCliente("DTD-0001", f);
    expect(detalle).toContain("/studio/reportes/saldos-cliente/DTD-0001?");
    expect(detalle).not.toContain("cliente=");
    expect(detalle).toContain("contenedor=C1");
    const detalleProv = hrefDetalleSaldosProveedor("SUP1", { ...f, proveedor: "SUP1", cliente: null });
    expect(detalleProv).toContain("/studio/reportes/saldos-proveedor/SUP1?");
    expect(detalleProv).not.toContain("proveedor=");
  });
});

describe("SDD-0756 · Saldos por cliente (derivado del Aging CxC)", () => {
  it("resuelve clientes fusionados, separa sin tasa y compara contra el corte anterior", () => {
    const r = reporteCliente();
    expect(r.lado).toBe("cliente");
    expect(r.grupos.map((g) => g.key)).toEqual(["DTD-0001", "DTD-0003", "DTD-0004"]);

    const alfa = r.grupos.find((g) => g.key === "DTD-0001")!;
    expect(alfa.nombre).toBe("Alfa Cargo");
    expect(alfa.markbox).toBe("DTD-0001");
    expect(alfa.saldoUsd).toBe(500); // F1 300 + F2 200 del markbox viejo fusionado
    expect(alfa.anteriorUsd).toBe(300);
    expect(alfa.variacion).toEqual({ delta: 200, pct: 66.67 });
    expect(alfa.count).toBe(3);
    expect(alfa.sinTasaCount).toBe(1);
    expect(alfa.documentosConTasa.map((d) => d.codigo)).toEqual(["ND-1", "ND-2"]);
    expect(alfa.documentosSinTasa.map((d) => d.codigo)).toEqual(["ND-6"]);
    // Los documentos del markbox viejo se muestran bajo el cliente vigente.
    expect(alfa.documentos.find((d) => d.codigo === "ND-2")!.contraparteNombre).toBe("Alfa Cargo");
    // Orden por vencimiento y enlace al asiento/origen.
    const nd1 = alfa.documentosConTasa.find((d) => d.codigo === "ND-1")!;
    expect(nd1.asientoId).toBe("AS-F1");
    expect(nd1.asientoCodigo).toBe("A-1");
    expect(nd1.origenHref).toBe("/studio/facturacion/ND-1");

    const beta = r.grupos.find((g) => g.key === "DTD-0003")!;
    expect(beta.saldoUsd).toBe(0);
    expect(beta.anteriorUsd).toBe(150);
    expect(beta.variacion).toEqual({ delta: -150, pct: -100 });
    expect(beta.sinTasaCount).toBe(1);
    expect(beta.documentosSinTasa.map((d) => d.codigo)).toEqual(["ND-4"]);
    expect(beta.documentosSinTasa[0].saldoUsd).toBeNull();

    // Gamma no tiene saldo al corte pero sí al corte anterior: aparece con 0.
    const gamma = r.grupos.find((g) => g.key === "DTD-0004")!;
    expect(gamma.saldoUsd).toBe(0);
    expect(gamma.anteriorUsd).toBe(50);
    expect(gamma.documentos).toEqual([]);
    expect(gamma.variacion).toEqual({ delta: -50, pct: -100 });

    expect(r.totales).toEqual({
      saldoUsd: 500,
      anteriorUsd: 500,
      variacion: { delta: 0, pct: 0 },
      count: 4,
      sinTasaCount: 2,
    });
    expect(r.advertencias.some((a) => a.includes("2 documentos con saldo sin tasa"))).toBe(true);
    expect(r.notaBase).toContain("Clientes fusionados resueltos");
  });

  it("el filtro de cliente acepta el Shipping Mark viejo y devuelve al cliente vigente", () => {
    const r = reporteCliente({ ...FILTROS, cliente: "DTD-0002" });
    expect(r.grupos).toHaveLength(1);
    expect(r.grupos[0].key).toBe("DTD-0001");
    expect(r.grupos[0].saldoUsd).toBe(500);
    expect(r.totales.anteriorUsd).toBe(300);
  });

  it("sin Aging del corte anterior usa el comparativo que ya trae el Aging actual", () => {
    const r = reporteCliente(FILTROS, true);
    expect(r.grupos.some((g) => g.key === "DTD-0004")).toBe(false);
    expect(r.totales.saldoUsd).toBe(500);
    expect(r.totales.anteriorUsd).toBe(450);
  });

  it("respeta el prorrateo por contenedor del Aging y avisa la conversión de moneda", () => {
    const r = reporteCliente({ ...FILTROS, contenedor: "C1", moneda: "VES", tasa: 40 });
    const alfa = r.grupos.find((g) => g.key === "DTD-0001")!;
    expect(alfa.saldoUsd).toBe(150); // F1 300 × 50 % del contenedor C1
    expect(alfa.anteriorUsd).toBe(150);
    expect(alfa.documentosConTasa).toHaveLength(1);
    expect(alfa.documentosConTasa[0].fraccionContenedor).toBe(0.5);
    expect(r.advertencias.some((a) => a.includes("prorratea el saldo"))).toBe(true);
    expect(r.advertencias.some((a) => a.includes("se convierten a VES"))).toBe(true);
  });

  it("sin documentos devuelve un resultado vacío honesto", () => {
    const vacio = calcularAging(
      agingInput({ facturas: [], recibos: [], cxp: [], pagosProveedor: [], asientos: [] }),
    );
    const r = calcularSaldosPorCliente({
      filtros: FILTROS,
      aging: vacio,
      agingAnterior: vacio,
      clientes: CLIENTES,
    });
    expect(r.grupos).toEqual([]);
    expect(r.totales).toEqual({
      saldoUsd: 0,
      anteriorUsd: 0,
      variacion: { delta: 0, pct: null },
      count: 0,
      sinTasaCount: 0,
    });
    expect(r.advertencias).toEqual([]);
  });

  it("ofrece opciones de cliente resueltas sin el markbox fusionado viejo", () => {
    const { actual, anterior } = agingPara(FILTROS);
    const opciones = opcionesDeClientesSaldos(actual, CLIENTES, anterior);
    expect(opciones.map((o) => o.value)).toEqual(["DTD-0001", "DTD-0003", "DTD-0004"]);
    expect(opciones.find((o) => o.value === "DTD-0001")!.label).toBe("Alfa Cargo · DTD-0001");
    expect(opciones.some((o) => o.value === "DTD-0002")).toBe(false);
  });
});

describe("SDD-0756 · Saldos por proveedor (derivado del Aging CxP)", () => {
  it("agrupa por proveedor, separa sin tasa y compara contra el corte anterior", () => {
    const r = reporteProveedor();
    expect(r.lado).toBe("proveedor");
    expect(r.grupos.map((g) => g.key)).toEqual(["SUP1", "SUP2"]);

    const sup1 = r.grupos.find((g) => g.key === "SUP1")!;
    expect(sup1.nombre).toBe("Proveedor Uno");
    expect(sup1.saldoUsd).toBe(500); // B1 400 + B2 100 (150 - pago 50)
    expect(sup1.anteriorUsd).toBe(400);
    expect(sup1.variacion).toEqual({ delta: 100, pct: 25 });
    expect(sup1.count).toBe(2);
    expect(sup1.sinTasaCount).toBe(0);
    expect(sup1.documentosConTasa.map((d) => d.codigo)).toEqual(["CXP-1", "CXP-2"]);
    const b1 = sup1.documentosConTasa[0];
    expect(b1.asientoId).toBe("AS-B1");
    expect(b1.asientoCodigo).toBe("A-2");
    expect(b1.origenHref).toBe("/studio/tesoreria?tab=previos&cxp=B1");
    expect(b1.pagos).toHaveLength(0);

    const sup2 = r.grupos.find((g) => g.key === "SUP2")!;
    expect(sup2.saldoUsd).toBe(0);
    expect(sup2.anteriorUsd).toBe(250);
    expect(sup2.variacion).toEqual({ delta: -250, pct: -100 });
    expect(sup2.sinTasaCount).toBe(1);
    expect(sup2.documentosSinTasa.map((d) => d.codigo)).toEqual(["CXP-4"]);

    expect(r.totales).toEqual({
      saldoUsd: 500,
      anteriorUsd: 650,
      variacion: { delta: -150, pct: -23.08 },
      count: 3,
      sinTasaCount: 1,
    });
    expect(r.advertencias.some((a) => a.includes("1 documento con saldo sin tasa quedó fuera"))).toBe(true);
  });

  it("filtra por proveedor y conserva el detalle con pagos", () => {
    const r = reporteProveedor({ ...FILTROS, proveedor: "SUP2" });
    expect(r.grupos).toHaveLength(1);
    expect(r.grupos[0].key).toBe("SUP2");
    expect(r.totales.anteriorUsd).toBe(250);

    const todos = reporteProveedor();
    const b2 = todos.grupos
      .find((g) => g.key === "SUP1")!
      .documentosConTasa.find((d) => d.codigo === "CXP-2")!;
    expect(b2.pagos.map((p) => p.codigo)).toEqual(["OP-1"]);
    expect(b2.saldoUsd).toBe(100);
  });

  it("ofrece opciones de proveedor con catálogo y grupos del Aging", () => {
    const { actual, anterior } = agingPara(FILTROS);
    const opciones = opcionesDeProveedoresSaldos(actual, PROVEEDORES, anterior);
    expect(opciones.map((o) => o.value)).toEqual(["SUP2", "SUP3", "SUP1"]);
    expect(opciones.find((o) => o.value === "SUP1")!.label).toBe("Proveedor Uno");
  });
});

describe("SDD-0756 · CSV y PDF con marca de Saldos", () => {
  it("exporta CSV resumen y detalle de cliente con filtros, totales y sin tasa aparte", () => {
    const opciones = {
      clientes: [{ value: "DTD-0001", label: "Alfa Cargo · DTD-0001" }],
      proveedores: [],
      contenedores: [{ value: "C1", label: "DTD-CONSOL-1" }],
    };
    const r = reporteCliente();
    const resumen = buildSaldosClienteCsv(r, opciones, new Date("2026-03-31T12:00:00Z"));
    expect(resumen.filename).toContain("saldos-por-cliente");
    expect(resumen.filename).toContain("2026-03-31");
    expect(resumen.content).toContain("DTD Cargo — Saldos por cliente");
    expect(resumen.content).toContain("Corte,2026-03-31");
    expect(resumen.content).toContain("Corte comparativo,2026-02-28");
    expect(resumen.content).toContain("Alfa Cargo");
    expect(resumen.content).toContain("TOTAL");
    expect(resumen.content).not.toContain("DOCUMENTOS CON SALDO AL CORTE");

    const detalle = buildSaldosClienteCsv(r, opciones, new Date("2026-03-31T12:00:00Z"), { detalle: true });
    expect(detalle.filename).toContain("saldos-por-cliente-detalle");
    expect(detalle.content).toContain("DOCUMENTOS CON SALDO AL CORTE · Alfa Cargo");
    expect(detalle.content).toContain("DOCUMENTOS SIN TASA (FUERA DE LOS TOTALES EN USD) · Alfa Cargo");
    expect(detalle.content).toContain("ND-1");
    expect(detalle.content).toContain("ND-6");
    expect(detalle.content).toContain("A-1");
    expect(detalle.content).toContain("/studio/facturacion/ND-1");
  });

  it("exporta PDF de cliente con sección resumen, detalle y avisos", () => {
    const opciones = { clientes: [], proveedores: [], contenedores: [] };
    const r = reporteCliente();
    const resumen = buildSaldosClientePdf(r, opciones, "2026-03-31");
    expect(resumen.titulo).toBe("Saldos por cliente");
    expect(resumen.generadoEl).toBe("2026-03-31");
    expect(resumen.filtros).toContainEqual({ label: "Corte", value: "2026-03-31" });
    expect(resumen.filtros).toContainEqual({ label: "Corte comparativo", value: "2026-02-28" });
    expect(resumen.secciones).toHaveLength(1);
    expect(resumen.secciones[0].filas[0][0]).toContain("Alfa Cargo");
    expect(resumen.secciones[0].totales?.[0]).toBe("Total");
    expect(resumen.avisos?.some((a) => a.includes("sin tasa"))).toBe(true);

    const detalle = buildSaldosClientePdf(r, opciones, "2026-03-31", { detalle: true });
    expect(detalle.titulo).toBe("Saldos por cliente · detalle");
    expect(detalle.secciones.some((s) => s.titulo.startsWith("Documentos con saldo al corte"))).toBe(true);
    expect(detalle.secciones.some((s) => s.titulo.startsWith("Documentos sin tasa"))).toBe(true);
  });

  it("exporta CSV y PDF de proveedor y convierte importes a la moneda elegida", () => {
    const f = { ...FILTROS, moneda: "VES" as const, tasa: 40 };
    const r = reporteProveedor(f);
    const csv = buildSaldosProveedorCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toContain("saldos-por-proveedor");
    expect(csv.content).toContain("DTD Cargo — Saldos por proveedor");
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,40 VES por 1 USD");
    // 500 USD × 40 = 20 000,00 en la moneda de visualización (valor numérico crudo).
    expect(csv.content).toContain(",20000,");

    const pdf = buildSaldosProveedorPdf(r, undefined, "2026-03-31", { detalle: true });
    expect(pdf.titulo).toBe("Saldos por proveedor · detalle");
    expect(pdf.subtitulo).toContain("VES");
    expect(pdf.secciones[0].titulo).toBe("Resumen por contraparte");
    expect(pdf.secciones.some((s) => s.titulo.includes("Documentos sin tasa"))).toBe(true);
  });
});
