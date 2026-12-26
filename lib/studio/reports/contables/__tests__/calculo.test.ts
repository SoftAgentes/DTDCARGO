import { describe, expect, it } from "vitest";
import {
  calcularAging,
  calcularPylContenedores,
  clasificarTramo,
  diasVencimiento,
  etiquetaTramo,
  filtrosAQuery,
  formatearMontoReporte,
  hrefConFiltros,
  hrefDocumento,
  montoEnMoneda,
  parseFiltrosReporte,
  rangoAnterior,
  sumarDias,
  type AgingInput,
  type AsientoRow,
  type CreditoReferidoRow,
  type CxpRow,
  type FacturaRow,
  type FiltrosReporte,
  type PylInput,
  type ReciboRow,
  type ReportePagoRow,
} from "../types";
import {
  buildAgingCsv,
  buildAgingDetalleCsv,
  buildAgingPdf,
  buildPlContenedorCsv,
  buildPlContenedorDetalleCsv,
  buildPlContenedorPdf,
} from "../export";

const FILTROS: FiltrosReporte = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cliente: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

// ── P&L por contenedor ─────────────────────────────────────────

function factura(over: Partial<FacturaRow> & Pick<FacturaRow, "id" | "invoice_code">): FacturaRow {
  return {
    status: "emitida",
    client_markbox: "DTD-0001",
    client_name: "Cliente A",
    shipment_id: "S1",
    shipment_code: "S-1",
    currency: "USD",
    fx_rate: null,
    base_amount: 100,
    iva_amount: 0,
    total_amount: 100,
    issued_at: "2026-03-10",
    created_at: "2026-03-10T12:00:00Z",
    ...over,
  };
}

function cxp(over: Partial<CxpRow> & Pick<CxpRow, "id" | "bill_code">): CxpRow {
  return {
    status: "pendiente",
    supplier_id: "SUP1",
    supplier_name: "Proveedor 1",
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

function inputPyl(over: Partial<PylInput> = {}): PylInput {
  return {
    filtros: FILTROS,
    contenedores: [
      { id: "C1", ref: "DTD-CONSOL-1", notes: "Carga · contenedor DTD #64 · ddp", container_no: "MSCU123", status: "arribado" },
      { id: "C2", ref: "ffffffff-ffff-4fff-8fff-ffffffffffff", notes: "Carga · contenedor DTD #63 · fcl", container_no: "TGHU999", status: "consolidando" },
    ],
    items: [
      { consolidation_id: "C1", shipment_id: "S1", cbm: 10 },
      { consolidation_id: "C1", shipment_id: "S2", cbm: 10 },
    ],
    embarques: [
      { id: "S1", code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", shipment_service: "puerta_a_puerta_DDP", created_at: "2026-03-01T12:00:00Z", volume_m3: 10 },
      { id: "S2", code: "S-2", client_markbox: "DTD-0002", client_name: "Cliente B", shipment_service: "puerta_a_puerta_DDP", created_at: "2026-03-02T12:00:00Z", volume_m3: 10 },
    ],
    clientes: [
      { id: "CLI-A", markbox: "DTD-0001", name: "Cliente A" },
      { id: "CLI-B", markbox: "DTD-0002", name: "Cliente B" },
    ],
    facturas: [
      // I1: emitida USD, base 1000 + IVA 160
      factura({ id: "I1", invoice_code: "NT-1", base_amount: 1000, iva_amount: 160, total_amount: 1160 }),
      // I2: emitida VES 400 / 40 = 10 USD
      factura({
        id: "I2",
        invoice_code: "NT-2",
        shipment_id: "S2",
        shipment_code: "S-2",
        client_markbox: "DTD-0002",
        client_name: "Cliente B",
        currency: "VES",
        fx_rate: 40,
        base_amount: 400,
        iva_amount: 0,
        total_amount: 400,
      }),
      // Borrador, anulada y borrada: NO cuentan
      factura({ id: "I3", invoice_code: "NT-DRAFT", status: "borrador", base_amount: 999 }),
      factura({ id: "I4", invoice_code: "NT-VOID", status: "anulada", base_amount: 888 }),
      factura({ id: "I5", invoice_code: "NT-DEL", deleted_at: "2026-03-11T00:00:00Z", base_amount: 777 }),
      // Sin tasa: fuera del total, se cuenta aparte
      factura({ id: "I6", invoice_code: "NT-CNY", currency: "CNY", base_amount: 700, issued_at: "2026-03-11" }),
      // Período anterior: 300
      factura({ id: "I7", invoice_code: "NT-PREV", status: "pagada", base_amount: 300, issued_at: "2026-02-15" }),
    ],
    cxp: [
      // B1: contenedor, freight 300 → reparte 150/150 por CBM y cubre freight de S1/S2
      cxp({ id: "B1", bill_code: "CXP-1", consolidation_id: "C1", cost_category: "freight", total_amount: 300 }),
      // B2: embarque S1, customs 100
      cxp({ id: "B2", bill_code: "CXP-2", shipment_id: "S1", cost_category: "customs", total_amount: 100, status: "parcial" }),
      // B3: embarque S1 + contenedor C1, transport 70 → cuenta UNA vez
      cxp({ id: "B3", bill_code: "CXP-3", shipment_id: "S1", consolidation_id: "C1", cost_category: "transport", total_amount: 70 }),
      // B4 anulada y B5 borrada: no cuentan
      cxp({ id: "B4", bill_code: "CXP-4", consolidation_id: "C1", cost_category: "freight", total_amount: 999, status: "anulada" }),
      cxp({ id: "B5", bill_code: "CXP-5", consolidation_id: "C1", cost_category: "customs", total_amount: 555, deleted_at: "2026-03-07T00:00:00Z" }),
      // B6 período anterior: 80
      cxp({ id: "B6", bill_code: "CXP-6", consolidation_id: "C1", cost_category: "transport", total_amount: 80, issue_date: "2026-02-10" }),
      // B7: S2 handling 50 (cubre handling manual de S2)
      cxp({ id: "B7", bill_code: "CXP-7", shipment_id: "S2", cost_category: "handling", total_amount: 50, status: "pagada" }),
      // B8: S2 sin tasa → no suma, se cuenta
      cxp({ id: "B8", bill_code: "CXP-8", shipment_id: "S2", cost_category: "other", currency: "CNY", fx_rate: null, total_amount: 1000 }),
    ],
    gastos: [
      // E1: gasto de contenedor C1, 80 → reparte 40/40
      { id: "E1", expense_code: "EXP-1", amount: 80, amount_usd: 80, currency: "USD", scope: "container", expense_consolidation_id: "C1", shipment_id: null, category: "op_local_transport", occurred_at: "2026-03-12T15:00:00Z" },
      // E4: gasto de embarque S1, 25
      { id: "E4", expense_code: "EXP-4", amount: 25, amount_usd: 25, currency: "USD", scope: "shipment", shipment_id: "S1", expense_consolidation_id: null, category: "taxi", occurred_at: "2026-03-13T15:00:00Z" },
      // E3/E6: externos del período (60 + 40 = 100), separados del contenedor
      { id: "E3", expense_code: "EXP-3", amount: 60, amount_usd: 60, currency: "USD", scope: "external", expense_consolidation_id: null, shipment_id: null, category: "op_rent", occurred_at: "2026-03-15T15:00:00Z" },
      { id: "E6", expense_code: "EXP-6", amount: 40, amount_usd: 40, currency: "USD", scope: "external", expense_consolidation_id: null, shipment_id: null, category: "op_utilities", occurred_at: "2026-03-20T15:00:00Z" },
      // E7: externo del período anterior (30)
      { id: "E7", expense_code: "EXP-7", amount: 30, amount_usd: 30, currency: "USD", scope: "external", expense_consolidation_id: null, shipment_id: null, category: "op_rent", occurred_at: "2026-02-20T15:00:00Z" },
      // E9 borrado: no cuenta
      { id: "E9", expense_code: "EXP-9", amount: 500, amount_usd: 500, currency: "USD", scope: "external", expense_consolidation_id: null, shipment_id: null, category: "op_rent", occurred_at: "2026-03-15T15:00:00Z", deleted_at: "2026-03-16T00:00:00Z" },
    ],
    costosManuales: [
      // S1: freight cubierto por B1, customs por B2, transport por B3 → quedan other 15 + handling 10 = 25
      { shipment_id: "S1", created_at: "2026-03-10T12:00:00Z", freight: 50, customs: 20, transport: 30, handling: 10, other: 15 },
      // S2: freight cubierto por B1, handling por B7 → queda other 25
      { shipment_id: "S2", created_at: "2026-03-10T12:00:00Z", freight: 30, handling: 40, other: 25 },
    ],
    asientos: [
      { id: "AS-I1", entry_code: "A-2026-0001", source: "invoice", status: "asentado", invoice_id: "I1" },
      { id: "AS-B1", entry_code: "A-2026-0002", source: "supplier_bill", status: "asentado", bill_id: "B1" },
      { id: "AS-E1", entry_code: "A-2026-0003", source: "expense", status: "asentado", expense_id: "E1" },
    ],
    ...over,
  };
}

describe("P&L por contenedor", () => {
  it("calcula ingresos sin IVA, costos sin doble conteo, utilidad y margen", () => {
    const r = calcularPylContenedores(inputPyl());
    const c1 = r.contenedores.find((c) => c.id === "C1");
    expect(c1).toBeTruthy();
    expect(c1!.label).toBe("DDP 64");
    expect(c1!.label).not.toContain("DTD-CONSOL");
    expect(c1!.ingresosUsd).toBe(1010); // 1000 + 10 (VES convertido)
    expect(c1!.ivaFacturadoUsd).toBe(160);
    expect(c1!.cxpUsd).toBe(520); // 300 + 100 + 70 + 50
    expect(c1!.gastosUsd).toBe(105); // 80 contenedor + 25 embarque
    expect(c1!.costosManualesUsd).toBe(50); // 25 S1 + 25 S2 con categorías cubiertas suprimidas
    expect(c1!.costosUsd).toBe(675);
    expect(c1!.utilidadUsd).toBe(335);
    expect(c1!.margenPct).toBe(33.17);
    expect(c1!.sinTasaIngresos).toBe(1);
    expect(c1!.sinTasaCostos).toBe(1);
    expect(c1!.completo).toBe(false);
    // Excluidos: borrador, anulada y borrada no aparecen en los documentos
    expect(c1!.ingresos.some((d) => d.codigo === "NT-DRAFT")).toBe(false);
    expect(c1!.ingresos.some((d) => d.codigo === "NT-VOID")).toBe(false);
    expect(c1!.ingresos.some((d) => d.codigo === "NT-DEL")).toBe(false);
    expect(c1!.ingresos.some((d) => d.codigo === "NT-CNY" && d.sinTasa)).toBe(true);
    // B3 (embarque + contenedor) aparece una sola vez y por su monto completo
    const b3 = c1!.costos.filter((d) => d.codigo === "CXP-3");
    expect(b3).toHaveLength(1);
    expect(b3[0].montoAtribuidoUsd).toBe(70);
    // B1 repartida: una fila agrupada por documento con monto completo
    const b1 = c1!.costos.find((d) => d.codigo === "CXP-1");
    expect(b1!.montoAtribuidoUsd).toBe(300);
    expect(b1!.proporcion).toBe(1);
    // Un gasto sin tasa no suma y queda marcado
    const cny = c1!.costos.find((d) => d.codigo === "CXP-8");
    expect(cny!.sinTasa).toBe(true);
    expect(cny!.montoAtribuidoUsd).toBe(0);
    // Totales generales
    expect(r.totales.ingresosUsd).toBe(1010);
    expect(r.totales.costosUsd).toBe(675);
    expect(r.totales.utilidadUsd).toBe(335);
    expect(r.totales.sinTasaIngresos).toBe(1);
    expect(r.totales.sinTasaCostos).toBe(1);
  });

  it("separa el gasto externo mensual y lo excluye del margen por contenedor", () => {
    const r = calcularPylContenedores(inputPyl());
    const c1 = r.contenedores.find((c) => c.id === "C1")!;
    expect(c1.costos.some((d) => d.codigo === "EXP-3")).toBe(false);
    expect(c1.costos.some((d) => d.codigo === "EXP-4")).toBe(true); // embarque sí es del contenedor
    expect(r.gastosExternos).toHaveLength(1);
    expect(r.gastosExternos[0].mes).toBe("2026-03");
    expect(r.gastosExternos[0].totalUsd).toBe(100);
    expect(r.gastosExternos[0].count).toBe(2);
    expect(r.gastosExternos[0].porCategoria).toHaveLength(2);
    expect(r.gastosExternos[0].documentos.some((d) => d.codigo === "EXP-9")).toBe(false);
    expect(r.totales.gastoExternoUsd).toBe(100);
    expect(r.totales.gastoExternoCount).toBe(2);
    // El margen del contenedor no cambió por el gasto externo
    expect(c1.costosUsd).toBe(675);
  });

  it("compara contra el período anterior y calcula variación en $ y %", () => {
    const r = calcularPylContenedores(inputPyl());
    expect(r.rangoAnterior).toEqual({ desde: "2026-01-29", hasta: "2026-02-28" });
    const c1 = r.contenedores.find((c) => c.id === "C1")!;
    expect(c1.anterior).toEqual({
      ingresosUsd: 300,
      costosUsd: 80,
      utilidadUsd: 220,
      margenPct: 73.33,
    });
    expect(c1.variacionUtilidad).toEqual({ delta: 115, pct: 52.27 });
    expect(r.totales.anterior?.gastoExternoUsd).toBe(30);
    expect(r.totales.variacionGastoExterno).toEqual({ delta: 70, pct: 233.33 });
  });

  it("filtra por cliente atribuyendo ingresos y costos por embarque; el externo queda completo", () => {
    const r = calcularPylContenedores(
      inputPyl({ filtros: { ...FILTROS, cliente: "DTD-0001" } }),
    );
    const c1 = r.contenedores.find((c) => c.id === "C1")!;
    // Solo S1: I1 = 1000; B1 freight reparte 150 a S1; B2 100; B3 70;
    // manual S1 25; E1 reparte 40; E4 25.
    expect(c1.ingresosUsd).toBe(1000);
    expect(c1.cxpUsd).toBe(320);
    expect(c1.costosManualesUsd).toBe(25);
    expect(c1.gastosUsd).toBe(65);
    expect(c1.costosUsd).toBe(410);
    expect(c1.utilidadUsd).toBe(590);
    expect(c1.ingresos.some((d) => d.codigo === "NT-2")).toBe(false);
    expect(r.totales.gastoExternoUsd).toBe(100);
  });

  it("filtra por contenedor y muestra el seleccionado aunque no tenga actividad", () => {
    const r = calcularPylContenedores(
      inputPyl({ filtros: { ...FILTROS, contenedor: "C2" } }),
    );
    expect(r.contenedores).toHaveLength(1);
    expect(r.contenedores[0].id).toBe("C2");
    expect(r.contenedores[0].label).toBe("FCL 63");
    expect(r.contenedores[0].label).not.toContain("ffffffff-ffff-4fff-8fff-ffffffffffff");
    expect(r.contenedores[0].ingresosUsd).toBe(0);
    expect(r.contenedores[0].costosUsd).toBe(0);
  });

  it("sin número DTD usa el ISO y nunca imprime la referencia interna", () => {
    const r = calcularPylContenedores(inputPyl({
      filtros: { ...FILTROS, contenedor: "C1" },
      contenedores: [{ id: "C1", ref: "DTD-CONSOL-9999", notes: null, container_no: "TLLU7792550" }],
      items: [],
      embarques: [],
      facturas: [],
      cxp: [],
      gastos: [],
      costosManuales: [],
    }));
    expect(r.contenedores[0].label).toBe("Contenedor TLLU7792550");
    expect(buildPlContenedorCsv(r).content).not.toContain("DTD-CONSOL-9999");
  });

  it("prorratea un embarque presente en dos contenedores sin duplicar ingresos ni costos", () => {
    const base = inputPyl();
    const input = {
      ...base,
      items: [
        { consolidation_id: "C1", shipment_id: "S1", cbm: 10 },
        { consolidation_id: "C1", shipment_id: "S2", cbm: 10 },
        { consolidation_id: "C2", shipment_id: "S1", cbm: 10 },
      ],
      embarques: base.embarques,
      facturas: [factura({ id: "I1", invoice_code: "NT-1", base_amount: 1000, iva_amount: 0, total_amount: 1000 })],
      cxp: [],
      gastos: [],
      costosManuales: [],
      asientos: [],
    };
    const r = calcularPylContenedores(input);
    const c1 = r.contenedores.find((c) => c.id === "C1")!;
    const c2 = r.contenedores.find((c) => c.id === "C2")!;
    expect(c1.ingresosUsd).toBe(500);
    expect(c2.ingresosUsd).toBe(500);
    expect(c1.ingresosUsd + c2.ingresosUsd).toBe(1000);
  });

  it("enlaza asiento, documento origen y conserva filtros en los enlaces", () => {
    const r = calcularPylContenedores(inputPyl());
    const c1 = r.contenedores.find((c) => c.id === "C1")!;
    const f1 = c1.ingresos.find((d) => d.codigo === "NT-1")!;
    expect(f1.asientoId).toBe("AS-I1");
    expect(f1.origenHref).toBe("/studio/facturacion/NT-1");
    const b1 = c1.costos.find((d) => d.codigo === "CXP-1")!;
    expect(b1.asientoCodigo).toBe("A-2026-0002");
    expect(b1.origenHref).toBe("/studio/tesoreria?tab=previos&cxp=B1");
    const e1 = c1.costos.find((d) => d.codigo === "EXP-1")!;
    expect(e1.origenHref).toContain("/studio/gastos?");
    expect(e1.origenHref).toContain("q=EXP-1");
    expect(e1.origenHref).toContain("scope=container");
    expect(hrefConFiltros("/studio/reportes/pl-contenedor/C1", {
      ...FILTROS,
      cliente: "DTD-0001",
      moneda: "VES",
      tasa: 36.5,
    })).toBe("/studio/reportes/pl-contenedor/C1?desde=2026-03-01&hasta=2026-03-31&cliente=DTD-0001&moneda=VES&tasa=36.5");
    expect(hrefDocumento("cliente", { markbox: "DTD-0001" })).toBe("/studio/clientes/DTD-0001");
  });

  it("atribuye el gasto con expense_client_id solo a los embarques del cliente y reparte por CBM los gastos sin cliente", () => {
    const gastos = [
      {
        id: "E10",
        expense_code: "EXP-10",
        amount: 90,
        amount_usd: 90,
        currency: "USD",
        scope: "container",
        expense_consolidation_id: "C1",
        expense_client_id: "CLI-A",
        shipment_id: null,
        category: "op_local_transport",
        occurred_at: "2026-03-12T15:00:00Z",
      },
      {
        id: "E11",
        expense_code: "EXP-11",
        amount: 60,
        amount_usd: 60,
        currency: "USD",
        scope: "container",
        expense_consolidation_id: "C1",
        expense_client_id: null,
        shipment_id: null,
        category: "op_local_transport",
        occurred_at: "2026-03-12T15:00:00Z",
      },
    ];
    const sinFiltro = calcularPylContenedores(
      inputPyl({ gastos, facturas: [], cxp: [], costosManuales: [], asientos: [] }),
    );
    const c1 = sinFiltro.contenedores.find((c) => c.id === "C1")!;
    expect(c1.costosUsd).toBe(150);
    const e10 = c1.costos.find((d) => d.codigo === "EXP-10")!;
    expect(e10.montoAtribuidoUsd).toBe(90);
    expect(e10.clienteMarkbox).toBe("DTD-0001");
    expect(e10.detalle).toContain("Cliente A");

    const soloA = calcularPylContenedores(
      inputPyl({
        filtros: { ...FILTROS, cliente: "DTD-0001" },
        gastos,
        facturas: [],
        cxp: [],
        costosManuales: [],
        asientos: [],
      }),
    );
    const c1A = soloA.contenedores.find((c) => c.id === "C1")!;
    // E10 (cliente A) completo 90 + E11 sin cliente repartido 50/50 → 30
    expect(c1A.costosUsd).toBe(120);
    expect(c1A.costos.find((d) => d.codigo === "EXP-10")!.montoAtribuidoUsd).toBe(90);
    expect(c1A.costos.find((d) => d.codigo === "EXP-11")!.montoAtribuidoUsd).toBe(30);

    const soloB = calcularPylContenedores(
      inputPyl({
        filtros: { ...FILTROS, cliente: "DTD-0002" },
        gastos,
        facturas: [],
        cxp: [],
        costosManuales: [],
        asientos: [],
      }),
    );
    const c1B = soloB.contenedores.find((c) => c.id === "C1")!;
    // E10 no se atribuye a B; solo la mitad de E11 (sin cliente)
    expect(c1B.costosUsd).toBe(30);
    expect(c1B.costos.some((d) => d.codigo === "EXP-10")).toBe(false);
  });

  it("exporta CSV con marca, filtros aplicados y montos en la moneda elegida", () => {
    const r = calcularPylContenedores(
      inputPyl({ filtros: { ...FILTROS, moneda: "VES", tasa: 36.5 } }),
    );
    const csv = buildPlContenedorCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toContain("2026-03-31");
    expect(csv.content).toContain("DTD Cargo — P&L por contenedor");
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,36.5 VES por 1 USD");
    expect(csv.content).toContain("GASTO EXTERNO MENSUAL");
    expect(csv.content).toContain("DDP 64");
    expect(csv.content).not.toMatch(/DTD-CONSOL|ffffffff-ffff-4fff-8fff-ffffffffffff/);
    const c1 = r.contenedores.find((c) => c.id === "C1")!;
    expect(montoEnMoneda(c1.utilidadUsd, "VES", 36.5)).toBe(12227.5);
    const detalle = buildPlContenedorDetalleCsv(c1, r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(detalle.filename).toContain("pyl-contenedor-ddp-64");
    expect(detalle.content).toContain("INGRESOS (BASE SIN IVA)");
    expect(detalle.content).toContain("NT-1");
    expect(detalle.content).toContain("CXP-1");
    expect(detalle.content).not.toMatch(/DTD-CONSOL|ffffffff-ffff-4fff-8fff-ffffffffffff/);
  });
});

// ── Aging CxC / CxP ────────────────────────────────────────────

function agingInput(over: Partial<AgingInput> = {}): AgingInput {
  const asientos: AsientoRow[] = [
    { id: "AS-F1", entry_code: "A-2026-0101", source: "invoice", status: "asentado", invoice_id: "F1" },
    { id: "AS-R1", entry_code: "A-2026-0102", source: "receipt", status: "asentado", receipt_id: "R1" },
    { id: "AS-B1", entry_code: "A-2026-0103", source: "supplier_bill", status: "asentado", bill_id: "B1" },
    { id: "AS-P1", entry_code: "A-2026-0104", source: "supplier_payment", status: "asentado", supplier_payment_id: "P1" },
  ];
  return {
    filtros: FILTROS,
    corte: "2026-03-15",
    corteAnterior: "2026-02-28",
    contenedores: [{ id: "C1", ref: "DTD-CONSOL-1", notes: "Carga · contenedor DTD #64 · ddp" }],
    items: [{ consolidation_id: "C1", shipment_id: "S1", cbm: 10 }],
    embarques: [
      { id: "S1", code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", shipment_service: "puerta_a_puerta_DDP" },
      { id: "S2", code: "S-2", client_markbox: "DTD-0002", client_name: "Cliente B", shipment_service: "fcl_directo" },
    ],
    facturas: [
      // A: al corte 3/15: 33 días vencida → 31-60
      factura({ id: "F1", invoice_code: "F-1", shipment_id: "S1", shipment_code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", issued_at: "2026-01-10", due_date: "2026-02-10", base_amount: 1000, total_amount: 1000, paid_amount: 0 }),
      // A: parcial 500 con recibo R1 de 200 antes del corte → saldo 300
      factura({ id: "F2", invoice_code: "F-2", shipment_id: "S1", shipment_code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", issued_at: "2026-01-05", due_date: "2026-01-31", base_amount: 500, total_amount: 500, paid_amount: 200, status: "parcial" }),
      // B: pagada con recibo posterior al corte → al corte sigue debiendo 400
      factura({ id: "F3", invoice_code: "F-3", shipment_id: "S2", shipment_code: "S-2", client_markbox: "DTD-0002", client_name: "Cliente B", issued_at: "2026-01-01", due_date: "2026-01-15", base_amount: 400, total_amount: 400, paid_amount: 400, status: "pagada" }),
      // Excluidos: borrador, anulada, borrada y emitida después del corte
      factura({ id: "F4", invoice_code: "F-DRAFT", status: "borrador", issued_at: "2026-01-01", due_date: "2026-01-01", base_amount: 999, total_amount: 999 }),
      factura({ id: "F5", invoice_code: "F-VOID", status: "anulada", issued_at: "2026-01-01", due_date: "2026-01-01", base_amount: 888, total_amount: 888 }),
      factura({ id: "F6", invoice_code: "F-DEL", deleted_at: "2026-03-01T00:00:00Z", issued_at: "2026-01-01", due_date: "2026-01-01", base_amount: 777, total_amount: 777 }),
      factura({ id: "F7", invoice_code: "F-FUTURE", issued_at: "2026-03-20", due_date: "2026-03-25", base_amount: 650, total_amount: 650 }),
      // C: al día
      factura({ id: "F8", invoice_code: "F-8", shipment_id: null, shipment_code: null, client_markbox: "DTD-0003", client_name: "Cliente C", issued_at: "2026-02-01", due_date: "2026-03-30", base_amount: 200, total_amount: 200 }),
      // C: sin tasa → no suma, se cuenta
      factura({ id: "F9", invoice_code: "F-9", shipment_id: null, shipment_code: null, client_markbox: "DTD-0003", client_name: "Cliente C", currency: "VES", fx_rate: null, issued_at: "2026-01-15", due_date: "2026-01-20", base_amount: 1000, total_amount: 1000 }),
      // A: 61-90 y 90+
      factura({ id: "F10", invoice_code: "F-10", shipment_id: null, shipment_code: null, issued_at: "2025-12-01", due_date: "2025-12-20", base_amount: 100, total_amount: 100 }),
      factura({ id: "F11", invoice_code: "F-11", shipment_id: null, shipment_code: null, issued_at: "2025-11-01", due_date: "2025-12-01", base_amount: 150, total_amount: 150 }),
      // A: recién vencida (5 días) y no existía al corte anterior
      factura({ id: "F12", invoice_code: "F-12", shipment_id: null, shipment_code: null, issued_at: "2026-03-05", due_date: "2026-03-10", base_amount: 50, total_amount: 50 }),
    ],
    recibos: [
      { id: "R1", receipt_code: "R-1", invoice_id: "F2", amount: 200, currency: "USD", fx_rate: null, received_at: "2026-02-01" },
      { id: "R2", receipt_code: "R-2", invoice_id: "F3", amount: 400, currency: "USD", fx_rate: null, received_at: "2026-03-20" },
      { id: "R9", receipt_code: "R-9", invoice_id: "F2", amount: 999, currency: "USD", fx_rate: null, received_at: "2026-03-01", deleted_at: "2026-03-02T00:00:00Z" },
    ],
    cxp: [
      // SUP1: B1 600 vencida 42d → 31-60; B2 parcial 200 → 1-30
      cxp({ id: "B1", bill_code: "CXP-1", supplier_id: "SUP1", supplier_name: "Proveedor 1", shipment_id: "S1", issue_date: "2026-01-01", due_date: "2026-02-01", total_amount: 600, paid_amount: 0 }),
      cxp({ id: "B2", bill_code: "CXP-2", supplier_id: "SUP1", supplier_name: "Proveedor 1", issue_date: "2026-01-10", due_date: "2026-02-20", total_amount: 300, paid_amount: 100, status: "parcial" }),
      // SUP2: pagada con pago posterior al corte → 500 sigue abierta al 3/15
      cxp({ id: "B3", bill_code: "CXP-3", supplier_id: "SUP2", supplier_name: "Proveedor 2", shipment_id: "S2", issue_date: "2026-01-01", due_date: "2026-01-10", total_amount: 500, paid_amount: 500, status: "pagada" }),
      // Excluidas
      cxp({ id: "B4", bill_code: "CXP-4", supplier_id: "SUP2", supplier_name: "Proveedor 2", issue_date: "2026-01-01", due_date: "2026-01-10", total_amount: 999, status: "anulada" }),
      cxp({ id: "B5", bill_code: "CXP-5", supplier_id: "SUP2", supplier_name: "Proveedor 2", issue_date: "2026-01-01", due_date: "2026-01-10", total_amount: 555, deleted_at: "2026-03-01T00:00:00Z" }),
      // SUP3: VES 4000 / 40 = 100 USD
      cxp({ id: "B6", bill_code: "CXP-6", supplier_id: "SUP3", supplier_name: "Proveedor 3", currency: "VES", fx_rate: 40, issue_date: "2026-02-01", due_date: "2026-03-01", total_amount: 4000 }),
      // SUP4: contenedor C1
      cxp({ id: "B7", bill_code: "CXP-7", supplier_id: "SUP4", supplier_name: "Proveedor 4", consolidation_id: "C1", issue_date: "2026-02-01", due_date: "2026-03-01", total_amount: 250 }),
    ],
    pagosProveedor: [
      { id: "P1", payment_code: "OP-1", bill_id: "B2", amount: 100, currency: "USD", fx_rate: null, paid_at: "2026-02-10" },
      { id: "P2", payment_code: "OP-2", bill_id: "B3", amount: 500, currency: "USD", fx_rate: null, paid_at: "2026-03-20" },
      { id: "P9", payment_code: "OP-9", bill_id: "B2", amount: 999, currency: "USD", fx_rate: null, paid_at: "2026-03-01", deleted_at: "2026-03-02T00:00:00Z" },
    ],
    asientos,
    ...over,
  };
}

describe("Aging CxC / CxP", () => {
  it("clasifica los tramos en los bordes correctos", () => {
    expect(clasificarTramo(null)).toBe("al_dia");
    expect(clasificarTramo(-5)).toBe("al_dia");
    expect(clasificarTramo(0)).toBe("al_dia");
    expect(clasificarTramo(1)).toBe("1_30");
    expect(clasificarTramo(30)).toBe("1_30");
    expect(clasificarTramo(31)).toBe("31_60");
    expect(clasificarTramo(60)).toBe("31_60");
    expect(clasificarTramo(61)).toBe("61_90");
    expect(clasificarTramo(90)).toBe("61_90");
    expect(clasificarTramo(91)).toBe("90_plus");
    expect(etiquetaTramo("90_plus")).toBe("90+");
    expect(diasVencimiento("2026-02-10", "2026-03-15")).toBe(33);
    expect(diasVencimiento(null, "2026-03-15")).toBeNull();
  });

  it("calcula resumen por cliente con tramos, saldo total y sin tasa aparte", () => {
    const r = calcularAging(agingInput());
    expect(r.corte).toBe("2026-03-15");
    expect(r.corteAnterior).toBe("2026-02-28");
    expect(r.cxc.totales.saldoTotalUsd).toBe(2200);
    expect(r.cxc.totales.count).toBe(8);
    expect(r.cxc.totales.sinTasaCount).toBe(1);
    expect(r.cxc.totales.tramos).toEqual({
      al_dia: 200,
      "1_30": 50,
      "31_60": 1700, // 1000 + 300 + 400
      "61_90": 100,
      "90_plus": 150,
    });
    const a = r.cxc.grupos.find((g) => g.key === "DTD-0001")!;
    expect(a.label).toBe("Cliente A");
    expect(a.saldoTotalUsd).toBe(1600);
    expect(a.tramos).toEqual({ al_dia: 0, "1_30": 50, "31_60": 1300, "61_90": 100, "90_plus": 150 });
    expect(a.count).toBe(5);
    const b = r.cxc.grupos.find((g) => g.key === "DTD-0002")!;
    expect(b.saldoTotalUsd).toBe(400);
    const c = r.cxc.grupos.find((g) => g.key === "DTD-0003")!;
    expect(c.saldoTotalUsd).toBe(200);
    expect(c.sinTasaCount).toBe(1);
    // Excluidos: borrador, anulada, borrada y futura
    const codigos = r.cxc.grupos.flatMap((g) => g.documentos.map((d) => d.codigo));
    expect(codigos).not.toContain("F-DRAFT");
    expect(codigos).not.toContain("F-VOID");
    expect(codigos).not.toContain("F-DEL");
    expect(codigos).not.toContain("F-FUTURE");
    // Factura pagada con recibo posterior al corte sigue abierta
    expect(codigos).toContain("F-3");
  });

  it("calcula aging CxP por proveedor, con pagos y sin anuladas/borradas", () => {
    const r = calcularAging(agingInput());
    expect(r.cxp.totales.saldoTotalUsd).toBe(1650);
    expect(r.cxp.totales.count).toBe(5);
    expect(r.cxp.totales.sinTasaCount).toBe(0);
    expect(r.cxp.totales.tramos).toEqual({
      al_dia: 0,
      "1_30": 550, // 200 + 100 + 250
      "31_60": 600,
      "61_90": 500,
      "90_plus": 0,
    });
    const sup1 = r.cxp.grupos.find((g) => g.key === "SUP1")!;
    expect(sup1.saldoTotalUsd).toBe(800);
    expect(sup1.count).toBe(2);
    const sup2 = r.cxp.grupos.find((g) => g.key === "SUP2")!;
    expect(sup2.saldoTotalUsd).toBe(500);
    expect(sup2.documentos.map((d) => d.codigo)).toEqual(["CXP-3"]);
    const codigos = r.cxp.grupos.flatMap((g) => g.documentos.map((d) => d.codigo));
    expect(codigos).not.toContain("CXP-4");
    expect(codigos).not.toContain("CXP-5");
    // Saldo VES convertido a USD
    const b6 = r.cxp.grupos.find((g) => g.key === "SUP3")!.documentos[0];
    expect(b6.saldoUsd).toBe(100);
    expect(b6.monedaOriginal).toBe("VES");
  });

  it("compara contra el corte anterior con variación en $ y %", () => {
    const r = calcularAging(agingInput());
    expect(r.cxc.anterior).toEqual({ saldoTotalUsd: 2150, count: 7 });
    expect(r.cxc.variacion).toEqual({ delta: 50, pct: 2.33 });
    const a = r.cxc.grupos.find((g) => g.key === "DTD-0001")!;
    expect(a.anteriorTotalUsd).toBe(1550);
    expect(a.variacion).toEqual({ delta: 50, pct: 3.23 });
    expect(r.cxp.anterior).toEqual({ saldoTotalUsd: 1650, count: 5 });
    expect(r.cxp.variacion).toEqual({ delta: 0, pct: 0 });
  });

  it("al mover el corte, un pago posterior deja de restar y la factura saldada desaparece", () => {
    const r = calcularAging(
      agingInput({
        corte: "2026-03-25",
        corteAnterior: "2026-03-15",
        filtros: { ...FILTROS, hasta: "2026-03-25" },
      }),
    );
    const cxcCodigos = r.cxc.grupos.flatMap((g) => g.documentos.map((d) => d.codigo));
    expect(cxcCodigos).not.toContain("F-3"); // ya cobrada el 3/20
    expect(cxcCodigos).toContain("F-FUTURE"); // emitida el 3/20, ya existe al corte 3/25
    const cxpCodigos = r.cxp.grupos.flatMap((g) => g.documentos.map((d) => d.codigo));
    expect(cxpCodigos).not.toContain("CXP-3"); // orden de pago del 3/20
  });

  it("filtra por contenedor en CxC y CxP, y por cliente solo en CxC", () => {
    const cont = calcularAging(agingInput({ filtros: { ...FILTROS, contenedor: "C1" } }));
    const cxcDocs = cont.cxc.grupos.flatMap((g) => g.documentos.map((d) => d.codigo));
    expect(cxcDocs).toEqual(["F-2", "F-1"]); // solo embarques de C1 (S1)
    expect(cont.cxc.totales.saldoTotalUsd).toBe(1300);
    const cxpDocs = cont.cxp.grupos.flatMap((g) => g.documentos.map((d) => d.codigo));
    expect(cxpDocs).toEqual(["CXP-1", "CXP-7"]); // C1 directo + B1 por S1; B2/B6/B3 quedan fuera
    expect(cont.cxp.totales.saldoTotalUsd).toBe(850);

    const cli = calcularAging(agingInput({ filtros: { ...FILTROS, cliente: "DTD-0001" } }));
    expect(cli.cxc.totales.saldoTotalUsd).toBe(1600);
    expect(cli.cxc.grupos.every((g) => g.key === "DTD-0001")).toBe(true);
    // El filtro de cliente no recorta CxP
    expect(cli.cxp.totales.saldoTotalUsd).toBe(1650);
  });

  it("excluye créditos de referido y reportes de pago legados posteriores al corte del saldo histórico", () => {
    const base = agingInput();
    // Factura con 200 de recibo previo + 100 de crédito de referido aplicado
    // después del corte: al 15/03 debe seguir debiendo 100.
    const f13: FacturaRow = factura({
      id: "F13",
      invoice_code: "F-13",
      shipment_id: null,
      shipment_code: null,
      client_markbox: "DTD-0009",
      client_name: "Cliente Referido",
      issued_at: "2026-01-10",
      due_date: "2026-02-10",
      base_amount: 300,
      total_amount: 300,
      paid_amount: 300,
      status: "pagada",
    });
    const r13: ReciboRow = {
      id: "R13",
      receipt_code: "R-13",
      invoice_id: "F13",
      amount: 200,
      currency: "USD",
      fx_rate: null,
      received_at: "2026-02-01",
    };
    const credito: CreditoReferidoRow = {
      id: "REF-1",
      status: "aplicado",
      applied_invoice_id: "F13",
      applied_at: "2026-03-20T12:00:00Z",
      reward_usd: 100,
      deleted_at: null,
    };
    const conCredito = calcularAging(
      agingInput({
        facturas: [...base.facturas, f13],
        recibos: [...base.recibos, r13],
        referidos: [credito],
      }),
    );
    const doc13 = conCredito.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-13");
    expect(doc13).toBeTruthy();
    expect(doc13!.saldoOriginal).toBe(100);
    expect(doc13!.saldoUsd).toBe(100);
    expect(doc13!.tramo).toBe("31_60");

    // Al 25/03 el crédito ya está aplicado: la factura queda saldada.
    const despues = calcularAging(
      agingInput({
        filtros: { ...FILTROS, hasta: "2026-03-25" },
        corte: "2026-03-25",
        corteAnterior: "2026-03-15",
        facturas: [...base.facturas, f13],
        recibos: [...base.recibos, r13],
        referidos: [credito],
      }),
    );
    expect(
      despues.cxc.grupos.flatMap((g) => g.documentos).some((d) => d.codigo === "F-13"),
    ).toBe(false);

    // Reporte de pago pre-0537 (sin recibo): confirmado después del corte no
    // debe descontar el saldo histórico anterior.
    const f14: FacturaRow = factura({
      id: "F14",
      invoice_code: "F-14",
      shipment_id: null,
      shipment_code: null,
      client_markbox: "DTD-0010",
      client_name: "Cliente Legado",
      issued_at: "2026-01-10",
      due_date: "2026-02-10",
      base_amount: 500,
      total_amount: 500,
      paid_amount: 500,
      status: "pagada",
    });
    const r14: ReciboRow = {
      id: "R14",
      receipt_code: "R-14",
      invoice_id: "F14",
      amount: 300,
      currency: "USD",
      fx_rate: null,
      received_at: "2026-02-01",
    };
    const reporteLegado: ReportePagoRow = {
      id: "PR-14",
      invoice_id: "F14",
      amount: 200,
      currency: "USD",
      status: "confirmado",
      paid_at: "2026-03-10",
      confirmed_at: "2026-03-18T12:00:00Z",
      deleted_at: null,
    };
    const conLegado = calcularAging(
      agingInput({
        facturas: [...base.facturas, f14],
        recibos: [...base.recibos, r14],
        reportesPago: [reporteLegado],
      }),
    );
    const doc14 = conLegado.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-14");
    expect(doc14).toBeTruthy();
    expect(doc14!.saldoOriginal).toBe(200);
  });

  it("no trata como legado un reporte confirmado cuyo recibo quedó anulado", () => {
    const f15: FacturaRow = factura({
      id: "F15",
      invoice_code: "F-15",
      shipment_id: null,
      shipment_code: null,
      client_markbox: "DTD-0011",
      client_name: "Cliente Anulado",
      issued_at: "2026-01-10",
      due_date: "2026-02-10",
      base_amount: 1000,
      total_amount: 1000,
      paid_amount: 600,
      status: "parcial",
    });
    const input = {
      facturas: [f15],
      recibos: [
        {
          id: "R15",
          receipt_code: "R-15",
          invoice_id: "F15",
          amount: 600,
          currency: "USD",
          fx_rate: null,
          received_at: "2026-02-01",
        },
        {
          id: "R16",
          receipt_code: "R-16",
          invoice_id: "F15",
          amount: 200,
          currency: "USD",
          fx_rate: null,
          received_at: "2026-03-20",
          deleted_at: "2026-03-21T00:00:00Z",
          payment_report_id: "PR15",
        },
      ],
      reportesPago: [
        {
          id: "PR15",
          invoice_id: "F15",
          amount: 200,
          currency: "USD",
          status: "confirmado",
          paid_at: "2026-03-20",
          confirmed_at: "2026-03-20T12:00:00Z",
          deleted_at: null,
        },
      ],
      vinculosReporteRecibo: ["PR15"],
      cxp: [],
      pagosProveedor: [],
      referidos: [],
      asientos: [],
    };
    const antes = calcularAging(
      agingInput({ ...input, filtros: { ...FILTROS, hasta: "2026-03-15" }, corte: "2026-03-15" }),
    );
    const docAntes = antes.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-15")!;
    expect(docAntes.saldoOriginal).toBe(400);
    const despues = calcularAging(
      agingInput({ ...input, filtros: { ...FILTROS, hasta: "2026-03-25" }, corte: "2026-03-25" }),
    );
    const docDespues = despues.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-15")!;
    expect(docDespues.saldoOriginal).toBe(400);
  });

  it("prorratea el saldo de una factura multi-embarque/multi-contenedor y muestra todos sus contenedores", () => {
    const base = agingInput();
    const f20: FacturaRow = factura({
      id: "F20",
      invoice_code: "F-20",
      client_markbox: "DTD-0001",
      client_name: "Cliente A",
      shipment_id: "S1",
      shipment_code: "S-1",
      issued_at: "2026-01-10",
      due_date: "2026-02-10",
      base_amount: 1000,
      total_amount: 1000,
      paid_amount: 0,
      lines: [
        { shipmentCode: "S-1", qty: 1, unitPrice: 500 },
        { shipmentCode: "S-2", qty: 1, unitPrice: 500 },
      ],
    });
    const baseInput: Partial<AgingInput> = {
      contenedores: [
        { id: "C1", ref: "DTD-CONSOL-1", notes: "Carga · contenedor DTD #64 · ddp" },
        { id: "C2", ref: "ffffffff-ffff-4fff-8fff-ffffffffffff", notes: "Carga · contenedor DTD #63 · fcl" },
      ],
      items: [
        { consolidation_id: "C1", shipment_id: "S1", cbm: 10 },
        { consolidation_id: "C1", shipment_id: "S2", cbm: 10 },
        { consolidation_id: "C2", shipment_id: "S2", cbm: 10 },
      ],
      embarques: base.embarques,
      facturas: [f20],
      recibos: [],
      cxp: [],
      pagosProveedor: [],
      asientos: [],
    };
    const enC1 = calcularAging(
      agingInput({
        ...baseInput,
        filtros: { ...FILTROS, contenedor: "C1" },
      }),
    );
    const docC1 = enC1.cxc.grupos.flatMap((g) => g.documentos)[0]!;
    // S1 pesa 500 (100 % en C1) + S2 pesa 500 (50 % en C1) = 75 % de 1000.
    expect(docC1.saldoOriginalDocumento).toBe(1000);
    expect(docC1.saldoOriginal).toBe(750);
    expect(docC1.saldoUsd).toBe(750);
    expect(docC1.fraccionContenedor).toBe(0.75);
    expect(docC1.contenedores).toEqual([
      { id: "C1", ref: "DTD-CONSOL-1", label: "DDP 64", fraccion: 0.75 },
      { id: "C2", ref: "ffffffff-ffff-4fff-8fff-ffffffffffff", label: "FCL 63", fraccion: 0.25 },
    ]);
    expect(enC1.cxc.totales.saldoTotalUsd).toBe(750);

    const enC2 = calcularAging(
      agingInput({
        ...baseInput,
        filtros: { ...FILTROS, contenedor: "C2" },
      }),
    );
    const docC2 = enC2.cxc.grupos.flatMap((g) => g.documentos)[0]!;
    expect(docC2.saldoOriginal).toBe(250);
    expect(docC2.fraccionContenedor).toBe(0.25);
    expect(docC2.contenedores).toEqual([
      { id: "C1", ref: "DTD-CONSOL-1", label: "DDP 64", fraccion: 0.75 },
      { id: "C2", ref: "ffffffff-ffff-4fff-8fff-ffffffffffff", label: "FCL 63", fraccion: 0.25 },
    ]);
    const grupo = enC2.cxc.grupos.flatMap((g) => g.documentos).length > 0
      ? enC2.cxc.grupos.find((g) => g.documentos.includes(docC2))!
      : null;
    expect(grupo).toBeTruthy();
    const csv = buildAgingDetalleCsv(enC2.cxc, grupo!, [docC2], enC2);
    const pdf = buildAgingPdf(enC2, undefined, { lado: "cxc", grupo: grupo!.key });
    expect(csv.content).toContain("DDP 64");
    expect(csv.content).toContain("FCL 63");
    expect(csv.content).not.toMatch(/DTD-CONSOL|ffffffff-ffff-4fff-8fff-ffffffffffff/);
    expect(pdf.secciones[0].filas[0][6]).toBe("DDP 64; FCL 63");
    expect(JSON.stringify(pdf)).not.toMatch(/DTD-CONSOL|ffffffff-ffff-4fff-8fff-ffffffffffff/);
  });

  it("arma el drill-down a documento, pagos, asiento y origen", () => {
    const r = calcularAging(agingInput());
    const f1 = r.cxc.grupos.find((g) => g.key === "DTD-0001")!.documentos.find((d) => d.codigo === "F-1")!;
    expect(f1.origenHref).toBe("/studio/facturacion/F-1");
    expect(f1.asientoId).toBe("AS-F1");
    expect(f1.asientoCodigo).toBe("A-2026-0101");
    expect(f1.embarqueCodigo).toBe("S-1");
    expect(f1.contenedorRef).toBe("DTD-CONSOL-1");

    const f2 = r.cxc.grupos.find((g) => g.key === "DTD-0001")!.documentos.find((d) => d.codigo === "F-2")!;
    expect(f2.saldoOriginal).toBe(300);
    expect(f2.pagos).toHaveLength(1);
    expect(f2.pagos[0].codigo).toBe("R-1");
    expect(f2.pagos[0].origenHref).toBe("/studio/cobranzas/recibo/R-1");
    expect(f2.pagos[0].asientoId).toBe("AS-R1");

    const b2 = r.cxp.grupos.find((g) => g.key === "SUP1")!.documentos.find((d) => d.codigo === "CXP-2")!;
    expect(b2.saldoOriginal).toBe(200);
    expect(b2.pagos[0].codigo).toBe("OP-1");
    expect(b2.pagos[0].asientoId).toBe("AS-P1");
    expect(b2.origenHref).toBe("/studio/tesoreria?tab=previos&cxp=B2");
  });

  it("exporta CSV de aging con filtros y tramos", () => {
    const r = calcularAging(agingInput());
    const csv = buildAgingCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.content).toContain("DTD Cargo — Aging CxC / CxP");
    expect(csv.content).toContain("Corte,2026-03-15");
    expect(csv.content).toContain("Corte comparativo,2026-02-28");
    expect(csv.content).toContain("CUENTAS POR COBRAR");
    expect(csv.content).toContain("CUENTAS POR PAGAR");
    expect(csv.content).toContain("Cliente A");

    const grupo = r.cxc.grupos.find((g) => g.key === "DTD-0001")!;
    const detalle = buildAgingDetalleCsv(
      r.cxc,
      grupo,
      grupo.documentos.filter((d) => d.tramo === "31_60"),
      r,
      undefined,
      { tramo: "31_60" },
      new Date("2026-03-31T12:00:00Z"),
    );
    expect(detalle.content).toContain("Tramo,31-60");
    expect(detalle.content).toContain("F-1");
    expect(detalle.content).toContain("F-2");
    expect(detalle.content).not.toContain("F-8");
  });

  it("arma el contenido del PDF con marca, filtros y secciones reutilizables", () => {
    const pyl = calcularPylContenedores(inputPyl());
    const pdfPyl = buildPlContenedorPdf(pyl, undefined, "2026-03-31");
    expect(pdfPyl.titulo).toBe("P&L por contenedor");
    expect(pdfPyl.generadoEl).toBe("2026-03-31");
    expect(pdfPyl.filtros).toContainEqual({ label: "Período", value: "2026-03-01 a 2026-03-31" });
    expect(pdfPyl.filtros).toContainEqual({ label: "Moneda", value: "USD ($)" });
    expect(pdfPyl.secciones.map((s) => s.titulo)).toContain("Resumen por contenedor");
    expect(pdfPyl.secciones.map((s) => s.titulo)).toContain(
      "Gasto externo mensual (no atribuible a contenedor)",
    );

    const aging = calcularAging(agingInput());
    const pdfAging = buildAgingPdf(
      aging,
      undefined,
      { lado: "cxc", grupo: "DTD-0001", tramo: "31_60" },
      "2026-03-31",
    );
    expect(pdfAging.titulo).toBe("Aging CxC / CxP");
    expect(pdfAging.filtros).toContainEqual({ label: "Corte", value: "2026-03-15" });
    expect(pdfAging.filtros).toContainEqual({ label: "Tramo", value: "31-60" });
    expect(pdfAging.secciones[0].titulo).toContain("Cliente A");
    expect(pdfAging.secciones[0].filas.map((f) => f[0])).toEqual(["F-2", "F-1"]);
  });
});

// ── Filtros, moneda y utilidades ───────────────────────────────

describe("filtros, moneda y fechas", () => {
  it("normaliza filtros y exige tasa explícita para VES/CNY", () => {
    const sinTasa = parseFiltrosReporte(
      { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES" },
      "2026-03-31",
    );
    expect(sinTasa.errores.join(" ")).toContain("tasa explícita");
    expect(sinTasa.filtros.moneda).toBe("VES");
    expect(sinTasa.filtros.tasa).toBeNull();

    const conTasa = parseFiltrosReporte(
      { desde: "2026-03-01", hasta: "2026-03-31", moneda: "CNY", tasa: "7,2", cliente: "dtd-0001" },
      "2026-03-31",
    );
    expect(conTasa.errores).toEqual([]);
    expect(conTasa.filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cliente: "DTD-0001",
      contenedor: null,
      moneda: "CNY",
      tasa: 7.2,
    });

    const invertido = parseFiltrosReporte({ desde: "2026-04-01", hasta: "2026-03-01" }, "2026-04-01");
    expect(invertido.errores.join(" ")).toContain("posterior");
    expect(invertido.filtros.desde).toBe("2026-04-01");
  });

  it("convierte con tasa explícita y formatea sin inventar tasa", () => {
    expect(montoEnMoneda(100, "USD", null)).toBe(100);
    expect(montoEnMoneda(100, "VES", 36.5)).toBe(3650);
    expect(montoEnMoneda(100, "VES", null)).toBeNull();
    expect(formatearMontoReporte(100, "VES", 36.5)).toContain("Bs.");
    expect(formatearMontoReporte(100, "CNY", null)).toBe("—");
  });

  it("calcula el período anterior de igual duración", () => {
    expect(rangoAnterior({ desde: "2026-03-01", hasta: "2026-03-31" })).toEqual({
      desde: "2026-01-29",
      hasta: "2026-02-28",
    });
    expect(rangoAnterior({ desde: "2026-03-10", hasta: "2026-03-10" })).toEqual({
      desde: "2026-03-09",
      hasta: "2026-03-09",
    });
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
    expect(filtrosAQuery({ ...FILTROS, cliente: "DTD-0001" })).toContain("cliente=DTD-0001");
  });
});
