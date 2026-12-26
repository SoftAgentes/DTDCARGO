import { describe, expect, it } from "vitest";
import { draftToLines } from "@/lib/studio/invoice-types";
import {
  buildIngresosClienteCsv,
  buildIngresosClientePdf,
  buildVentasClienteCsv,
  buildVentasClientePdf,
  buildVentasProductoCsv,
  buildVentasProductoPdf,
} from "../export";
import {
  calcularIngresosPorCliente,
  calcularVentasPorCliente,
  calcularVentasPorProducto,
  construirMapaClientes,
  hrefDetalleVentasCliente,
  hrefDetalleVentasProducto,
  parseFiltrosVentas,
  queryFiltrosVentas,
  type CatalogoItemRow,
  type VentasInput,
  type VentasProductoInput,
} from "../ventas";
import type {
  AsientoRow,
  ClienteRow,
  ContenedorRow,
  EmbarqueRow,
  FacturaRow,
  FiltrosReporte,
  ItemRow,
  ReciboRow,
} from "../types";

const FILTROS: FiltrosReporte = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cliente: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

const CLIENTES: ClienteRow[] = [
  { id: "c1", markbox: "DTD-001", name: "Alfa Cargo", merged_into_client_id: null, deleted_at: null },
  { id: "c2", markbox: "DTD-002", name: "Alfa Antiguo", merged_into_client_id: "c1", deleted_at: "2026-01-01T00:00:00Z" },
  { id: "c3", markbox: "DTD-003", name: "Beta Logística", merged_into_client_id: null, deleted_at: null },
];

function factura(over: Partial<FacturaRow> & { id: string }): FacturaRow {
  return {
    invoice_code: `ND-${over.id}`,
    status: "emitida",
    deleted_at: null,
    client_markbox: "DTD-001",
    client_name: "Alfa Cargo",
    shipment_id: null,
    shipment_code: null,
    lines: null,
    currency: "USD",
    fx_rate: null,
    base_amount: 100,
    iva_amount: 0,
    total_amount: 100,
    issued_at: "2026-03-10",
    due_date: null,
    paid_amount: 0,
    created_at: "2026-03-10T12:00:00Z",
    ...over,
  };
}

function recibo(over: Partial<ReciboRow> & { id: string }): ReciboRow {
  return {
    receipt_code: `RC-${over.id}`,
    invoice_id: null,
    amount: 0,
    currency: "USD",
    fx_rate: null,
    received_at: "2026-03-15",
    deleted_at: null,
    journal_entry_id: null,
    ...over,
  };
}

const FACTURAS: FacturaRow[] = [
  factura({
    id: "f1",
    invoice_code: "ND-001",
    client_markbox: "DTD-001",
    client_name: "Alfa Cargo",
    base_amount: 100,
    iva_amount: 16,
    total_amount: 116,
    issued_at: "2026-03-10",
    lines: [{ desc: "Flete", qty: 1, unitPrice: 100, shipmentCode: "S-1" }],
  }),
  factura({
    id: "f2",
    invoice_code: "ND-002",
    client_markbox: "DTD-002",
    client_name: "Alfa Antiguo",
    status: "parcial",
    base_amount: 200,
    iva_amount: 32,
    total_amount: 232,
    issued_at: "2026-03-20",
    shipment_id: "s1",
  }),
  factura({
    id: "f3",
    invoice_code: "ND-003",
    client_markbox: "DTD-003",
    client_name: "Beta Logística",
    status: "pagada",
    currency: "VES",
    fx_rate: 36.5,
    base_amount: 3650,
    iva_amount: 0,
    total_amount: 3650,
    issued_at: "2026-03-25",
  }),
  factura({
    id: "f4",
    invoice_code: "ND-004",
    client_markbox: "DTD-001",
    status: "borrador",
    base_amount: 999,
    total_amount: 999,
  }),
  factura({
    id: "f5",
    invoice_code: "ND-005",
    client_markbox: "DTD-001",
    status: "anulada",
    base_amount: 888,
    total_amount: 888,
  }),
  factura({
    id: "f6",
    invoice_code: "ND-006",
    client_markbox: "DTD-003",
    client_name: "Beta Logística",
    currency: "VES",
    fx_rate: null,
    base_amount: 1000,
    iva_amount: 0,
    total_amount: 1000,
    issued_at: "2026-03-12",
  }),
  factura({
    id: "f7",
    invoice_code: "ND-007",
    client_markbox: "DTD-001",
    client_name: "Alfa Cargo",
    base_amount: 50,
    iva_amount: 0,
    total_amount: 50,
    issued_at: "2026-02-15",
  }),
];

const RECIBOS: ReciboRow[] = [
  recibo({ id: "r1", invoice_id: "f1", amount: 50, received_at: "2026-03-15" }),
  recibo({ id: "r2", invoice_id: "f2", amount: 100, received_at: "2026-03-22" }),
  recibo({ id: "r3", invoice_id: "f3", amount: 3650, currency: "VES", fx_rate: 36.5, received_at: "2026-03-27" }),
  recibo({ id: "r6", invoice_id: "f6", amount: 1000, currency: "VES", fx_rate: null, received_at: "2026-03-14" }),
];

const ASIENTOS: AsientoRow[] = [
  { id: "e1", entry_code: "AS-001", status: "asentado", deleted_at: null, invoice_id: "f1" },
  { id: "e2", entry_code: "AS-002", status: "asentado", deleted_at: null, receipt_id: "r1" },
];

const BASE_INPUT: VentasInput = {
  filtros: FILTROS,
  facturas: FACTURAS,
  recibos: RECIBOS,
  clientes: CLIENTES,
  asientos: ASIENTOS,
};

describe("SDD-0749 · filtros de ventas", () => {
  it("valida fechas, moneda y tasa explícita", () => {
    const malo = parseFiltrosVentas({ desde: "2026-03-31", hasta: "2026-03-01" }, "2026-03-31");
    expect(malo.errores.join(" ")).toContain("no puede ser posterior");

    const sinTasa = parseFiltrosVentas({ moneda: "VES" }, "2026-03-31");
    expect(sinTasa.errores.join(" ")).toContain("tasa explícita");

    const bueno = parseFiltrosVentas(
      { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES", tasa: "36,5", cliente: "dtd-001" },
      "2026-03-31",
    );
    expect(bueno.errores).toEqual([]);
    expect(bueno.filtros.moneda).toBe("VES");
    expect(bueno.filtros.tasa).toBe(36.5);
    expect(bueno.filtros.cliente).toBe("DTD-001");
    expect(queryFiltrosVentas(bueno.filtros)).toContain("tasa=36.5");
  });

  it("conserva cliente y contenedor en el detalle de producto; el detalle de cliente solo limpia cliente", () => {
    const f: FiltrosReporte = { ...FILTROS, cliente: "DTD-001", contenedor: "con1" };
    const hrefProducto = hrefDetalleVentasProducto("item:i1", f);
    expect(hrefProducto.startsWith("/studio/reportes/ventas-producto/item%3Ai1?")).toBe(true);
    expect(decodeURIComponent(hrefProducto)).toContain("cliente=DTD-001");
    expect(decodeURIComponent(hrefProducto)).toContain("contenedor=con1");

    const hrefCliente = hrefDetalleVentasCliente("DTD-001", f);
    expect(decodeURIComponent(hrefCliente)).not.toContain("cliente=");
    expect(decodeURIComponent(hrefCliente)).toContain("contenedor=con1");
  });
});

describe("SDD-0749 · clientes fusionados", () => {
  it("sigue la cadena merged_into_client_id y resuelve filtros viejos", () => {
    const mapa = construirMapaClientes(CLIENTES);
    expect(mapa.resolver("DTD-002", "Viejo")).toMatchObject({
      key: "DTD-001",
      markbox: "DTD-001",
      nombre: "Alfa Cargo",
    });
    expect(mapa.normalizarFiltro("dtd-002")).toBe("DTD-001");
    expect(mapa.resolver(null, null)).toMatchObject({ key: "SIN-CLIENTE" });
  });
});

describe("SDD-0749 · ventas por cliente", () => {
  it("suma facturado base sin IVA, IVA informativo, cobrado y saldo; resuelve fusionados y excluye borradores/anuladas", () => {
    const r = calcularVentasPorCliente(BASE_INPUT);
    expect(r.totales.facturadoBaseUsd).toBe(400); // 100 + 200 + 100 (VES convertido); f6 sin tasa fuera
    expect(r.totales.ivaUsd).toBe(48);
    expect(r.totales.totalFacturadoUsd).toBe(448);
    expect(r.totales.cobradoUsd).toBe(250); // 50 + 100 + 100 VES convertido; r6 sin tasa fuera
    expect(r.totales.saldoUsd).toBe(198);
    expect(r.totales.facturas).toBe(4); // f1, f2, f3, f6
    expect(r.totales.sinTasa).toBe(1);
    expect(r.totales.recibos).toBe(4);
    expect(r.totales.recibosSinTasa).toBe(1);

    const alfa = r.grupos.find((g) => g.key === "DTD-001")!;
    expect(alfa.nombre).toBe("Alfa Cargo");
    expect(alfa.actual.facturadoBaseUsd).toBe(300); // f1 + f2 fusionado
    expect(alfa.actual.ivaUsd).toBe(48);
    expect(alfa.actual.cobradoUsd).toBe(150);
    expect(alfa.actual.saldoUsd).toBe(198);
    expect(alfa.actual.facturas).toBe(2);
    expect(alfa.anterior.facturadoBaseUsd).toBe(50);
    expect(alfa.variaciones.facturadoBase.delta).toBe(250);
    expect(alfa.variaciones.facturadoBase.pct).toBe(500);
    expect(alfa.documentos.map((d) => d.codigo)).toEqual(["ND-002", "ND-001"]);
    const d1 = alfa.documentos.find((d) => d.facturaId === "f1")!;
    expect(d1.asientoId).toBe("e1");
    expect(d1.asientoCodigo).toBe("AS-001");
    expect(d1.recibos[0]).toMatchObject({ codigo: "RC-r1", montoUsd: 50, asientoCodigo: "AS-002" });
    expect(d1.origenHref).toBe("/studio/facturacion/ND-001");

    const beta = r.grupos.find((g) => g.key === "DTD-003")!;
    expect(beta.actual.facturadoBaseUsd).toBe(100);
    expect(beta.actual.cobradoUsd).toBe(100);
    expect(beta.actual.saldoUsd).toBe(0);
    expect(beta.actual.sinTasa).toBe(1);
    expect(beta.actual.recibosSinTasa).toBe(1);
    expect(r.advertencias.join(" ")).toContain("sin tasa");
  });

  it("filtra por cliente fusionado usando su Shipping Mark viejo", () => {
    const r = calcularVentasPorCliente({ ...BASE_INPUT, filtros: { ...FILTROS, cliente: "DTD-002" } });
    expect(r.grupos).toHaveLength(1);
    expect(r.grupos[0].key).toBe("DTD-001");
    expect(r.totales.facturadoBaseUsd).toBe(300);
  });

  it("prorratea por contenedor con la misma fracción de embarques de la Fase 1", () => {
    const contenedores: ContenedorRow[] = [
      { id: "con1", ref: "CONT-1", deleted_at: null },
      { id: "con2", ref: "CONT-2", deleted_at: null },
    ];
    const embarques: EmbarqueRow[] = [{ id: "s1", code: "S-1", client_markbox: "DTD-001", deleted_at: null }];
    const items: ItemRow[] = [
      { consolidation_id: "con1", shipment_id: "s1", cbm: 1 },
      { consolidation_id: "con2", shipment_id: "s1", cbm: 1 },
    ];
    const r = calcularVentasPorCliente({
      ...BASE_INPUT,
      contenedores,
      embarques,
      items,
      filtros: { ...FILTROS, contenedor: "con1" },
    });
    // f1 (línea shipmentCode S-1) y f2 (header shipment_id s1) al 50 %; f3 y f6 sin contenedor quedan fuera
    expect(r.totales.facturadoBaseUsd).toBe(150);
    expect(r.totales.ivaUsd).toBe(24);
    expect(r.totales.cobradoUsd).toBe(75);
    expect(r.totales.saldoUsd).toBe(99);
    const d1 = r.grupos[0].documentos.find((d) => d.facturaId === "f1")!;
    expect(d1.fraccionContenedor).toBe(0.5);
    expect(d1.contenedores).toEqual([
      { id: "con1", ref: "CONT-1", label: "Contenedor sin número", fraccion: 0.5 },
      { id: "con2", ref: "CONT-2", label: "Contenedor sin número", fraccion: 0.5 },
    ]);
    expect(r.advertencias.join(" ")).toContain("prorratea");
  });

  it("genera CSV y PDF con marca, filtros, detalle y neutraliza fórmulas", () => {
    const r = calcularVentasPorCliente({
      ...BASE_INPUT,
      facturas: [
        ...FACTURAS,
        factura({ id: "fx", invoice_code: "ND-X", client_markbox: "DTD-900", client_name: "=HYPERLINK(\"x\")", base_amount: 10, total_amount: 10 }),
      ],
    });
    const csvResumen = buildVentasClienteCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csvResumen.filename).toContain("ventas-por-cliente");
    expect(csvResumen.content).toContain("DTD Cargo — Ventas por cliente");
    expect(csvResumen.content).toContain("TOTAL");
    expect(csvResumen.content).toContain("'=HYPERLINK");
    expect(csvResumen.content).not.toContain("FACTURAS DEL PERÍODO");

    const csvDetalle = buildVentasClienteCsv(r, undefined, new Date("2026-03-31T12:00:00Z"), { detalle: true });
    expect(csvDetalle.content).toContain("FACTURAS DEL PERÍODO");
    expect(csvDetalle.content).toContain("RECIBOS DE LAS FACTURAS");
    expect(csvDetalle.content).toContain("RC-r1");

    const pdf = buildVentasClientePdf(r, undefined, "2026-03-31", { detalle: true });
    expect(pdf.titulo).toBe("Ventas por cliente · detalle");
    expect(pdf.filtros.some((f) => f.label === "Fecha de referencia" && f.value.includes("issued_at"))).toBe(true);
    expect(pdf.secciones.map((s) => s.titulo)).toContain("Recibos de las facturas");
    expect((pdf.avisos ?? []).length).toBeGreaterThan(0);
  });
});

describe("SDD-0749 · ingresos por cliente", () => {
  it("concilia contra el ingreso del P&L y muestra Sin cliente / no atribuible", () => {
    const r = calcularIngresosPorCliente({
      ...BASE_INPUT,
      ingresoPnlUsd: 500,
      ingresoPnlAnteriorUsd: 100,
    });
    expect(r.conciliado).toBe(true);
    expect(r.totalAtribuidoUsd).toBe(400);
    expect(r.sinClienteUsd).toBe(100);
    expect(r.totalConciliadoUsd).toBe(500);
    expect(r.diferenciaUsd).toBe(0);
    expect(r.sinClienteAnteriorUsd).toBe(50); // P&L previo 100 - facturado previo 50
    expect(r.advertencias.join(" ")).toContain("sin cliente atribuible");

    const csv = buildIngresosClienteCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.content).toContain("Sin cliente / no atribuible");
    expect(csv.content).toContain("CONCILIACIÓN CONTRA EL INGRESO DEL P&L");
    const pdf = buildIngresosClientePdf(r, undefined, "2026-03-31");
    expect(pdf.titulo).toBe("Ingresos por cliente");
    expect(pdf.secciones.map((s) => s.titulo)).toContain("Conciliación contra el ingreso del P&L");
  });

  it("avisa si el P&L está en cero o lo facturado supera el mayor, sin asignar la diferencia", () => {
    const r = calcularIngresosPorCliente({
      ...BASE_INPUT,
      ingresoPnlUsd: 0,
      ingresoPnlAnteriorUsd: 0,
    });
    expect(r.sinClienteUsd).toBe(0);
    expect(r.totalConciliadoUsd).toBe(400);
    expect(r.diferenciaUsd).toBe(-400);
    expect(r.advertencias.join(" ")).toContain("cero o incompleto");

    const r2 = calcularIngresosPorCliente({
      ...BASE_INPUT,
      ingresoPnlUsd: 300,
      ingresoPnlAnteriorUsd: 0,
    });
    expect(r2.diferenciaUsd).toBe(-100);
    expect(r2.advertencias.join(" ")).toContain("supera el ingreso del P&L");
  });

  it("con filtro de cliente no inventa conciliación global: deja la conciliación en null y las exportaciones dicen No aplica", () => {
    const r = calcularIngresosPorCliente({
      ...BASE_INPUT,
      filtros: { ...FILTROS, cliente: "DTD-001" },
      ingresoPnlUsd: 500,
      ingresoPnlAnteriorUsd: 100,
    });
    expect(r.conciliado).toBe(false);
    expect(r.sinClienteUsd).toBeNull();
    expect(r.sinClienteAnteriorUsd).toBeNull();
    expect(r.totalConciliadoUsd).toBeNull();
    expect(r.diferenciaUsd).toBeNull();
    expect(r.advertencias.join(" ")).toContain("no aplica con filtros activos");

    const csv = buildIngresosClienteCsv(r, undefined, new Date("2026-03-31T12:00:00Z"));
    expect(csv.content).toContain("No aplica con filtros activos");
    expect(csv.content).not.toContain("Diferencia P&L − conciliado");

    const pdf = buildIngresosClientePdf(r, undefined, "2026-03-31");
    const seccion = pdf.secciones.find((s) => s.titulo.includes("Conciliación"));
    expect(seccion?.filas).toEqual([["No aplica con filtros activos (cliente o contenedor)", "—", "—"]]);

    const rContenedor = calcularIngresosPorCliente({
      ...BASE_INPUT,
      filtros: { ...FILTROS, contenedor: "con1" },
      ingresoPnlUsd: 500,
      ingresoPnlAnteriorUsd: 100,
    });
    expect(rContenedor.conciliado).toBe(false);
    expect(rContenedor.diferenciaUsd).toBeNull();
  });
});

describe("SDD-0749 · ventas por producto/servicio", () => {
  const CATALOGO: CatalogoItemRow[] = [
    { id: "i1", code: "FLETE", name: "Flete marítimo", kind: "Flete", unit: "m³", account_id: "a1", deactivated_at: null },
  ];
  const PRODUCTO_INPUT: VentasProductoInput = {
    filtros: FILTROS,
    facturas: [
      factura({
        id: "p1",
        invoice_code: "ND-P1",
        issued_at: "2026-03-10",
        base_amount: 127,
        iva_amount: 0,
        total_amount: 127,
        lines: draftToLines([
          { itemId: "i1", unit: "m³", desc: "Flete marítimo", qty: "2", unitPrice: "50", cierre: { tipo: "subtotal" } },
          { desc: "Flete local", qty: "1", unitPrice: "30", cierre: { tipo: "porcentaje", valor: 10 } },
        ]),
      }),
      factura({
        id: "p2",
        invoice_code: "ND-P2",
        issued_at: "2026-03-12",
        currency: "VES",
        fx_rate: null,
        base_amount: 10,
        iva_amount: 0,
        total_amount: 10,
        lines: [{ itemId: "i1", desc: "Flete sin tasa", qty: 1, unitPrice: 10 }],
      }),
      factura({
        id: "p0",
        invoice_code: "ND-P0",
        issued_at: "2026-02-10",
        base_amount: 50,
        iva_amount: 0,
        total_amount: 50,
        lines: [{ itemId: "i1", desc: "Flete anterior", qty: 1, unitPrice: 50 }],
      }),
    ],
    recibos: [],
    clientes: CLIENTES,
    catalogo: CATALOGO,
  };

  it("agrupa por itemId, separa Sin ítem y Descuentos, cuenta la línea con marca subtotal y reconcilia con base_amount", () => {
    const r = calcularVentasPorProducto(PRODUCTO_INPUT);
    expect(r.totales.baseUsd).toBe(127);
    expect(r.totales.cantidad).toBe(3);
    expect(r.totales.lineas).toBe(4);
    expect(r.totales.sinTasa).toBe(1);
    expect(r.conciliado).toBe(true);
    expect(r.diferenciaReconciliacionUsd).toBe(0);
    expect(r.sumaLineasUsd).toBe(127);
    expect(r.baseFacturasUsd).toBe(127);
    expect(r.lineasConMarcaSubtotal).toBe(1);
    expect(r.lineasSinItem).toBe(1);
    expect(r.lineasDescuento).toBe(1);
    expect(r.advertencias.join(" ")).toContain("se contaron una sola vez");

    const item = r.grupos.find((g) => g.key === "item:i1")!;
    expect(item.nombre).toBe("Flete marítimo");
    expect(item.codigo).toBe("FLETE");
    expect(item.actual.baseUsd).toBe(100);
    expect(item.actual.cantidad).toBe(2);
    expect(item.actual.lineas).toBe(2);
    expect(item.actual.sinTasa).toBe(1);
    expect(item.anterior.baseUsd).toBe(50);
    expect(item.variaciones.base.delta).toBe(50);
    expect(item.variaciones.base.pct).toBe(100);

    const sinItem = r.grupos.find((g) => g.key === "sin-item")!;
    expect(sinItem.tipo).toBe("sin_item");
    expect(sinItem.nombre).toBe("Sin ítem / descripción libre");
    expect(sinItem.actual.baseUsd).toBe(30);
    expect(sinItem.actual.cantidad).toBe(1);

    const descuento = r.grupos.find((g) => g.key === "descuento")!;
    expect(descuento.tipo).toBe("descuento");
    expect(descuento.actual.baseUsd).toBe(-3);
    expect(descuento.actual.cantidad).toBe(0);
    // El grupo de descuentos va al final.
    expect(r.grupos[r.grupos.length - 1].key).toBe("descuento");
  });

  it("cuenta una sola vez la línea con subtotal:true generada por draftToLines con subtotal + descuento", () => {
    const lines = draftToLines([
      { desc: "Despacho", qty: "1", unitPrice: "25", cierre: { tipo: "subtotal" } },
      { desc: "Flete", qty: "1", unitPrice: "120", cierre: { tipo: "porcentaje", valor: 10 } },
    ]);
    const base = lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitPrice), 0);
    expect(base).toBe(133);
    expect(lines.some((l) => l.subtotal === true)).toBe(true);

    const r = calcularVentasPorProducto({
      ...PRODUCTO_INPUT,
      facturas: [
        factura({
          id: "pdraft",
          invoice_code: "ND-DRAFT",
          base_amount: 133,
          iva_amount: 0,
          total_amount: 133,
          lines,
        }),
      ],
    });
    expect(r.totales.baseUsd).toBe(133);
    expect(r.sumaLineasUsd).toBe(133);
    expect(r.baseFacturasUsd).toBe(133);
    expect(r.conciliado).toBe(true);
    expect(r.diferenciaReconciliacionUsd).toBe(0);
    expect(r.lineasConMarcaSubtotal).toBe(1);
    expect(r.lineasDescuento).toBe(1);
    const sinItem = r.grupos.find((g) => g.key === "sin-item")!;
    expect(sinItem.actual.baseUsd).toBe(145); // Despacho 25 + Flete 120
    expect(sinItem.actual.lineas).toBe(2);
    const descuento = r.grupos.find((g) => g.key === "descuento")!;
    expect(descuento.actual.baseUsd).toBe(-12);
  });

  it("explica la diferencia cuando la suma de líneas no coincide con base_amount", () => {
    const r = calcularVentasPorProducto({
      ...PRODUCTO_INPUT,
      facturas: [
        factura({
          id: "pd",
          invoice_code: "ND-PD",
          base_amount: 200,
          iva_amount: 0,
          total_amount: 200,
          lines: [{ itemId: "i1", desc: "Flete", qty: 1, unitPrice: 190 }],
        }),
      ],
    });
    expect(r.conciliado).toBe(false);
    expect(r.diferenciaReconciliacionUsd).toBe(10);
    expect(r.advertencias.join(" ")).toContain("no coincide con la base facturada");
  });

  it("exporta CSV/PDF de resumen y detalle del grupo", () => {
    const r = calcularVentasPorProducto(PRODUCTO_INPUT);
    const csv = buildVentasProductoCsv(r, undefined, new Date("2026-03-31T12:00:00Z"), { grupo: "item:i1" });
    expect(csv.content).toContain("DTD Cargo — Ventas por producto / servicio");
    expect(csv.content).toContain("DETALLE DEL GRUPO: Flete marítimo");
    expect(csv.content).toContain("RECONCILIACIÓN CON LA BASE FACTURADA");
    const pdf = buildVentasProductoPdf(r, undefined, "2026-03-31", { grupo: "sin-item" });
    expect(pdf.titulo).toContain("detalle");
    expect(pdf.secciones.map((s) => s.titulo)).toContain("Detalle · Sin ítem / descripción libre");
  });
});
