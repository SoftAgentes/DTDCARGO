import { describe, expect, it } from "vitest";
import type { AcctType } from "@/lib/studio/account-types";
import {
  buscarCuentaFlujo,
  calcularFlujoCajaDirecto,
  esCuentaEfectivo,
  ETIQUETA_SIN_CONTRAPARTE,
  hrefPdfFlujo,
  NOTA_BASE_FLUJO_CAJA,
  opcionesCuentasFlujo,
  parseFiltrosFlujo,
  queryFiltrosFlujo,
  TITULO_FLUJO_CAJA,
  type AsientoFlujo,
  type CuentaFlujo,
  type FiltrosFlujo,
} from "../flujo";
import { buildFlujoCajaCsv, buildFlujoCajaPdf } from "../export";

function cuenta(
  id: string,
  code: string,
  name: string,
  type: AcctType,
  over: Partial<CuentaFlujo> = {},
): CuentaFlujo {
  return { id, code, name, type, qbo_type: null, is_postable: true, ...over };
}

const CUENTAS: CuentaFlujo[] = [
  cuenta("a1111", "1.1.1.1", "Caja chica", "A"),
  cuenta("a1112", "1.1.1.2", "Banco cuenta corriente", "A", { qbo_type: "Bank" }),
  cuenta("a1113", "1.1.1.3", "Banco USD (USDT)", "A"),
  cuenta("a112", "1.1.2", "Clientes", "A"),
  cuenta("p211", "2.1.1", "Proveedores", "P"),
  cuenta("p212", "2.1.2", "Tarjeta de crédito", "P", { qbo_type: "Credit Card" }),
  cuenta("i45", "4.5", "Ventas", "I"),
  cuenta("g61", "6.1", "Sueldos", "G"),
  cuenta("g699", "6.99", "Gastos varios", "G"),
  cuenta("a111no", "1.1.1.9", "Cuenta no postable", "A", { is_postable: false }),
];

type Linea = [accountId: string, debit: number, credit: number];

function asiento(
  id: string,
  fecha: string,
  lineas: Linea[],
  over: Partial<AsientoFlujo> = {},
): AsientoFlujo {
  return {
    id,
    entryCode: `A-2026-${id}`,
    entryDate: fecha,
    memo: `Asiento ${id}`,
    source: "manual",
    estado: "asentado",
    deletedAt: null,
    lines: lineas.map(([accountId, debit, credit], i) => ({
      lineId: `${id}-l${i}`,
      entryId: id,
      accountId,
      debit,
      credit,
      lineMemo: `Línea ${i} de ${id}`,
    })),
    origenes: [],
    contraparte: null,
    ...over,
  };
}

const ASIENTOS: AsientoFlujo[] = [
  // Saldos iniciales antes del período anterior.
  asiento("e0", "2026-01-15", [
    ["a1112", 1000, 0],
    ["i45", 0, 1000],
  ]),
  asiento("e0b", "2026-01-20", [
    ["a1111", 400, 0],
    ["i45", 0, 400],
  ]),
  // Período anterior (2026-02-19 a 2026-02-28).
  asiento(
    "ep1",
    "2026-02-20",
    [
      ["a1112", 300, 0],
      ["a112", 0, 300],
    ],
    {
      source: "receipt",
      origenes: [{ label: "Recibo de cobro R-090", href: "/studio/cobranzas/recibo/R-090" }],
      contraparte: "Cliente Previo",
    },
  ),
  asiento(
    "ep2",
    "2026-02-25",
    [
      ["p211", 100, 0],
      ["a1112", 0, 100],
    ],
    {
      source: "supplier_payment",
      origenes: [{ label: "Orden de pago OP-090", href: "/studio/tesoreria?tab=ordenes&orden=OP-090" }],
      contraparte: "Proveedor Previo",
    },
  ),
  // Período actual (2026-03-01 a 2026-03-10).
  asiento(
    "e1",
    "2026-03-05",
    [
      ["a1112", 500, 0],
      ["a112", 0, 500],
    ],
    {
      source: "receipt",
      origenes: [{ label: "Recibo de cobro R-100", href: "/studio/cobranzas/recibo/R-100" }],
      contraparte: "Cliente X",
    },
  ),
  asiento(
    "e2",
    "2026-03-06",
    [
      ["p211", 200, 0],
      ["a1112", 0, 200],
    ],
    {
      source: "supplier_payment",
      origenes: [{ label: "Orden de pago OP-100", href: "/studio/tesoreria?tab=ordenes&orden=OP-100" }],
      contraparte: "Proveedor Y",
    },
  ),
  asiento(
    "e3",
    "2026-03-07",
    [
      ["g61", 50, 0],
      ["a1111", 0, 50],
    ],
    {
      source: "expense",
      origenes: [{ label: "Gasto EXP-100", href: "/studio/gastos?g=EXP-100" }],
      contraparte: "Proveedor Z",
    },
  ),
  asiento("e4", "2026-03-08", [
    ["a1111", 100, 0],
    ["i45", 0, 100],
  ]),
  asiento("e5", "2026-03-09", [
    ["a1112", 300, 0],
    ["a1111", 0, 300],
  ]),
  // Excluidos: borrador, anulado y borrado.
  asiento("e-borrador", "2026-03-09", [["a1112", 999, 0], ["i45", 0, 999]], { estado: "borrador" }),
  asiento("e-anulado", "2026-03-09", [["a1112", 888, 0], ["i45", 0, 888]], { estado: "anulado" }),
  asiento("e-borrado", "2026-03-09", [["a1112", 777, 0], ["i45", 0, 777]], {
    deletedAt: "2026-03-09T12:00:00Z",
  }),
  // Fuera del rango (después del hasta): el motor también lo excluye.
  asiento("e-futuro", "2026-03-11", [["a1112", 60, 0], ["i45", 0, 60]]),
];

const FILTROS: FiltrosFlujo = {
  desde: "2026-03-01",
  hasta: "2026-03-10",
  cuenta: null,
  moneda: "USD",
  tasa: null,
};

const SALDOS_OK = { alDiaAnteriorUsd: 1600, alHastaUsd: 1950 };

function calcular(over: Partial<Parameters<typeof calcularFlujoCajaDirecto>[0]> = {}) {
  return calcularFlujoCajaDirecto({
    filtros: FILTROS,
    cuentas: CUENTAS,
    asientos: ASIENTOS,
    saldosBalance: SALDOS_OK,
    ...over,
  });
}

describe("SDD-0751 · filtros y criterio de cuenta de efectivo", () => {
  it("aplica criterio único: postable y qbo_type Bank o código 1.1.1.*", () => {
    expect(esCuentaEfectivo(CUENTAS[0])).toBe(true); // 1.1.1.1 por código
    expect(esCuentaEfectivo(CUENTAS[1])).toBe(true); // qbo_type Bank
    expect(esCuentaEfectivo(CUENTAS[2])).toBe(true); // 1.1.1.3 (USDT/caja)
    expect(esCuentaEfectivo(CUENTAS[9])).toBe(false); // no postable
    expect(esCuentaEfectivo(CUENTAS[5])).toBe(false); // tarjeta de crédito
    expect(esCuentaEfectivo(CUENTAS[3])).toBe(false); // clientes
    expect(esCuentaEfectivo(cuenta("x", "1.1.2", "Banco mal codificado", "A", { qbo_type: "Bank" }))).toBe(true);
  });

  it("parsea filtros con valores por defecto del mes, trim, moneda y tasa", () => {
    const base = parseFiltrosFlujo({}, "2026-03-15");
    expect(base.errores).toEqual([]);
    expect(base.filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-15",
      cuenta: null,
      moneda: "USD",
      tasa: null,
    });

    const conFiltros = parseFiltrosFlujo(
      { cuenta: " 1.1.1.2 ", desde: "2026-02-01", hasta: "2026-02-28", moneda: "veS", tasa: "36,5" },
      "2026-03-15",
    );
    expect(conFiltros.errores).toEqual([]);
    expect(conFiltros.filtros).toEqual({
      desde: "2026-02-01",
      hasta: "2026-02-28",
      cuenta: "1.1.1.2",
      moneda: "VES",
      tasa: 36.5,
    });
  });

  it("rechaza fechas inválidas, rango invertido, moneda desconocida y tasa ausente o <= 0", () => {
    expect(parseFiltrosFlujo({ desde: "2026-02-31" }, "2026-03-15").errores.join(" ")).toMatch(/desde/);
    expect(parseFiltrosFlujo({ hasta: "31/03/2026" }, "2026-03-15").errores.join(" ")).toMatch(/hasta/);
    expect(
      parseFiltrosFlujo({ desde: "2026-03-31", hasta: "2026-03-01" }, "2026-03-15").errores.join(" "),
    ).toMatch(/no puede ser posterior/);
    expect(parseFiltrosFlujo({ moneda: "EUR" }, "2026-03-15").errores.join(" ")).toMatch(/USD, VES o CNY/);
    expect(parseFiltrosFlujo({ moneda: "VES" }, "2026-03-15").errores.join(" ")).toMatch(/tasa explícita/);
    expect(parseFiltrosFlujo({ moneda: "CNY", tasa: "0" }, "2026-03-15").errores.join(" ")).toMatch(
      /tasa explícita/,
    );
  });

  it("genera query reproducible y enlace PDF, y opciones solo con cuentas de efectivo", () => {
    const f: FiltrosFlujo = {
      desde: "2026-03-01",
      hasta: "2026-03-10",
      cuenta: "a1111",
      moneda: "VES",
      tasa: 40,
    };
    expect(queryFiltrosFlujo(f)).toBe("desde=2026-03-01&hasta=2026-03-10&cuenta=a1111&moneda=VES&tasa=40");
    expect(hrefPdfFlujo(f)).toBe(
      "/studio/reportes/flujo-caja/pdf?desde=2026-03-01&hasta=2026-03-10&cuenta=a1111&moneda=VES&tasa=40",
    );
    const opciones = opcionesCuentasFlujo(CUENTAS);
    expect(opciones.map((o) => o.value)).toEqual(["a1111", "a1112", "a1113"]);
    expect(opciones[0].label).toBe("1.1.1.1 · Caja chica");
    expect(buscarCuentaFlujo(CUENTAS, "1.1.1.1")?.id).toBe("a1111");
    expect(buscarCuentaFlujo(CUENTAS, "a112")).toBeNull(); // existe pero no es efectivo
  });
});

describe("SDD-0751 · cálculo del flujo de caja directo", () => {
  it("calcula saldo inicial, entradas, salidas, transferencias netas y saldo final por cuenta", () => {
    const r = calcular();
    expect(r.titulo).toBe(TITULO_FLUJO_CAJA);
    expect(r.titulo).toBe("Flujo de caja directo (cuentas de efectivo)");
    expect(r.rango).toEqual({ desde: "2026-03-01", hasta: "2026-03-10" });
    expect(r.rangoAnterior).toEqual({ desde: "2026-02-19", hasta: "2026-02-28" });

    expect(r.saldoInicialUsd).toBe(1600);
    expect(r.entradasUsd).toBe(600);
    expect(r.salidasUsd).toBe(250);
    expect(r.transferenciasEntradaUsd).toBe(300);
    expect(r.transferenciasSalidaUsd).toBe(300);
    expect(r.transferenciasNetasUsd).toBe(0);
    expect(r.cambioNetoUsd).toBe(350);
    expect(r.saldoFinalUsd).toBe(1950);

    expect(r.verificacion).toMatchObject({
      saldoInicialUsd: 1600,
      entradasUsd: 600,
      salidasUsd: 250,
      transferenciasNetasUsd: 0,
      resultadoUsd: 1950,
      saldoFinalUsd: 1950,
      diferenciaUsd: 0,
      cuadra: true,
    });

    expect(r.porCuenta).toEqual([
      {
        id: "a1111",
        code: "1.1.1.1",
        name: "Caja chica",
        saldoInicialUsd: 400,
        entradasUsd: 100,
        salidasUsd: 50,
        transferenciasEntradaUsd: 0,
        transferenciasSalidaUsd: 300,
        transferenciasNetasUsd: -300,
        saldoFinalUsd: 150,
        entradasAnteriorUsd: 0,
        salidasAnteriorUsd: 0,
        cambioNetoAnteriorUsd: 0,
      },
      {
        id: "a1112",
        code: "1.1.1.2",
        name: "Banco cuenta corriente",
        saldoInicialUsd: 1200,
        entradasUsd: 500,
        salidasUsd: 200,
        transferenciasEntradaUsd: 300,
        transferenciasSalidaUsd: 0,
        transferenciasNetasUsd: 300,
        saldoFinalUsd: 1800,
        entradasAnteriorUsd: 300,
        salidasAnteriorUsd: 100,
        cambioNetoAnteriorUsd: 200,
      },
      {
        id: "a1113",
        code: "1.1.1.3",
        name: "Banco USD (USDT)",
        saldoInicialUsd: 0,
        entradasUsd: 0,
        salidasUsd: 0,
        transferenciasEntradaUsd: 0,
        transferenciasSalidaUsd: 0,
        transferenciasNetasUsd: 0,
        saldoFinalUsd: 0,
        entradasAnteriorUsd: 0,
        salidasAnteriorUsd: 0,
        cambioNetoAnteriorUsd: 0,
      },
    ]);
  });

  it("agrupa por categoría (cuenta contraparte) y por contraparte sin inflar con transferencias", () => {
    const r = calcular();
    const cat = new Map(r.porCategoria.map((c) => [c.code, c]));
    expect(cat.get("1.1.2")).toMatchObject({
      code: "1.1.2",
      name: "Clientes",
      tipoLabel: "Activo",
      entradasUsd: 500,
      salidasUsd: 0,
      netoUsd: 500,
    });
    expect(cat.get("2.1.1")).toMatchObject({
      entradasUsd: 0,
      salidasUsd: 200,
      netoUsd: -200,
    });
    expect(cat.get("6.1")).toMatchObject({ entradasUsd: 0, salidasUsd: 50, netoUsd: -50 });
    expect(cat.get("4.5")).toMatchObject({ entradasUsd: 100, salidasUsd: 0, netoUsd: 100 });
    expect(r.porCategoria.reduce((s, c) => s + c.entradasUsd, 0)).toBe(600);
    expect(r.porCategoria.reduce((s, c) => s + c.salidasUsd, 0)).toBe(250);

    const contra = new Map(r.porContraparte.map((c) => [c.contraparte, c]));
    expect(contra.get("Cliente X")).toMatchObject({ entradasUsd: 500, salidasUsd: 0, netoUsd: 500 });
    expect(contra.get("Proveedor Y")).toMatchObject({ entradasUsd: 0, salidasUsd: 200, netoUsd: -200 });
    expect(contra.get("Proveedor Z")).toMatchObject({ entradasUsd: 0, salidasUsd: 50, netoUsd: -50 });
    expect(contra.get(ETIQUETA_SIN_CONTRAPARTE)).toMatchObject({
      entradasUsd: 100,
      salidasUsd: 0,
      netoUsd: 100,
    });
    expect(r.porContraparte.reduce((s, c) => s + c.entradasUsd, 0)).toBe(600);
    expect(r.porContraparte.reduce((s, c) => s + c.salidasUsd, 0)).toBe(250);
  });

  it("expone movimientos con enlaces a asiento y documento origen y marca transferencias", () => {
    const r = calcular();
    expect(r.movimientos).toHaveLength(6);
    const cobro = r.movimientos.find((m) => m.entryId === "e1")!;
    expect(cobro).toMatchObject({
      entryCode: "A-2026-e1",
      entryDate: "2026-03-05",
      cuentaCode: "1.1.1.2",
      categoriaCode: "1.1.2",
      contraparte: "Cliente X",
      entradaUsd: 500,
      salidaUsd: 0,
      transferenciaEntradaUsd: 0,
      transferenciaSalidaUsd: 0,
      esTransferencia: false,
    });
    expect(cobro.origenes).toEqual([
      { label: "Recibo de cobro R-100", href: "/studio/cobranzas/recibo/R-100" },
    ]);
    const pago = r.movimientos.find((m) => m.entryId === "e2")!;
    expect(pago).toMatchObject({
      cuentaCode: "1.1.1.2",
      categoriaCode: "2.1.1",
      contraparte: "Proveedor Y",
      entradaUsd: 0,
      salidaUsd: 200,
    });
    expect(pago.origenes).toEqual([
      { label: "Orden de pago OP-100", href: "/studio/tesoreria?tab=ordenes&orden=OP-100" },
    ]);
    const gasto = r.movimientos.find((m) => m.entryId === "e3")!;
    expect(gasto).toMatchObject({
      cuentaCode: "1.1.1.1",
      categoriaCode: "6.1",
      contraparte: "Proveedor Z",
      salidaUsd: 50,
    });
    expect(gasto.origenes).toEqual([
      { label: "Gasto EXP-100", href: "/studio/gastos?g=EXP-100" },
    ]);
    expect(r.movimientos.some((m) => /e-(borrador|anulado|borrado|futuro)|e0|ep1/.test(m.entryId))).toBe(false);

    const transferencias = r.movimientos.filter((m) => m.entryId === "e5");
    expect(transferencias).toHaveLength(2);
    expect(transferencias.find((m) => m.cuentaCode === "1.1.1.2")).toMatchObject({
      entradaUsd: 0,
      salidaUsd: 0,
      transferenciaEntradaUsd: 300,
      transferenciaSalidaUsd: 0,
      esTransferencia: true,
    });
    expect(transferencias.find((m) => m.cuentaCode === "1.1.1.1")).toMatchObject({
      entradaUsd: 0,
      salidaUsd: 0,
      transferenciaEntradaUsd: 0,
      transferenciaSalidaUsd: 300,
      esTransferencia: true,
    });
    expect(transferencias.every((m) => m.origenes.length === 0)).toBe(true);
  });

  it("netear transferencias con comisión: solo la comisión queda como salida operativa", () => {
    const cuentas = CUENTAS;
    const mixto: AsientoFlujo[] = [
      asiento("m1", "2026-03-05", [
        ["a1112", 100, 0],
        ["g699", 5, 0],
        ["a1111", 0, 105],
      ]),
    ];
    const r = calcularFlujoCajaDirecto({
      filtros: { ...FILTROS, desde: "2026-03-01", hasta: "2026-03-10" },
      cuentas,
      asientos: mixto,
      saldosBalance: { alDiaAnteriorUsd: 0, alHastaUsd: -5 },
    });
    expect(r.entradasUsd).toBe(0);
    expect(r.salidasUsd).toBe(5);
    expect(r.transferenciasEntradaUsd).toBe(100);
    expect(r.transferenciasSalidaUsd).toBe(100);
    expect(r.transferenciasNetasUsd).toBe(0);
    expect(r.saldoFinalUsd).toBe(-5);
    expect(r.verificacion.cuadra).toBe(true);
    expect(r.porCategoria).toEqual([
      expect.objectContaining({ code: "6.99", entradasUsd: 0, salidasUsd: 5, netoUsd: -5 }),
    ]);
    const caja = r.porCuenta.find((c) => c.code === "1.1.1.1")!;
    expect(caja).toMatchObject({
      entradasUsd: 0,
      salidasUsd: 5,
      transferenciasSalidaUsd: 100,
      saldoFinalUsd: -105,
    });
    const banco = r.porCuenta.find((c) => c.code === "1.1.1.2")!;
    expect(banco).toMatchObject({
      transferenciasEntradaUsd: 100,
      saldoFinalUsd: 100,
    });
  });

  it("filtra una sola cuenta de efectivo: las transferencias netas ajustan la ecuación y no inflan", () => {
    const r = calcular({
      filtros: { ...FILTROS, cuenta: "1.1.1.1" },
      saldosBalance: { alDiaAnteriorUsd: 400, alHastaUsd: 150 },
    });
    expect(r.cuentaFiltro).toMatchObject({ code: "1.1.1.1", name: "Caja chica" });
    expect(r.cuentasEfectivo.map((c) => c.code)).toEqual(["1.1.1.1"]);
    expect(r.saldoInicialUsd).toBe(400);
    expect(r.entradasUsd).toBe(100);
    expect(r.salidasUsd).toBe(50);
    expect(r.transferenciasNetasUsd).toBe(-300);
    expect(r.saldoFinalUsd).toBe(150);
    expect(r.cambioNetoUsd).toBe(-250);
    expect(r.verificacion).toMatchObject({
      resultadoUsd: 150,
      saldoFinalUsd: 150,
      diferenciaUsd: 0,
      cuadra: true,
      sinTransferenciasCuadra: false,
    });
    expect(r.conciliacion).toMatchObject({
      saldoBalanceAlDiaAnteriorUsd: 400,
      saldoBalanceAlHastaUsd: 150,
      cambioNetoBalanceUsd: -250,
      cambioNetoFlujoUsd: -250,
      diferenciaUsd: 0,
      conciliado: true,
    });
    expect(r.porCuenta).toHaveLength(1);
    expect(r.movimientos.every((m) => m.cuentaCode === "1.1.1.1")).toBe(true);
    expect(r.variaciones.entradas).toEqual({ delta: 100, pct: null });
    expect(r.variaciones.salidas).toEqual({ delta: 50, pct: null });
  });

  it("cuenta filtrada inexistente o no efectiva se informa y no calcula", () => {
    for (const cuentaFiltro of ["no-existe", "a112", "p212"]) {
      const r = calcular({
        filtros: { ...FILTROS, cuenta: cuentaFiltro },
        saldosBalance: null,
      });
      expect(r.cuentaFiltradaNoEncontrada).toBe(true);
      expect(r.cuentaFiltro).toBeNull();
      expect(r.cuentasEfectivo).toEqual([]);
      expect(r.saldoInicialUsd).toBe(0);
      expect(r.entradasUsd).toBe(0);
      expect(r.salidasUsd).toBe(0);
      expect(r.saldoFinalUsd).toBe(0);
      expect(r.conciliacion).toBeNull();
      expect(r.advertencias.some((a) => /no existe.*cuenta de efectivo/i.test(a))).toBe(true);
    }
  });

  it("compara contra el período anterior de igual duración", () => {
    const r = calcular();
    expect(r.anterior).toEqual({
      entradasUsd: 300,
      salidasUsd: 100,
      transferenciasNetasUsd: 0,
      cambioNetoUsd: 200,
    });
    expect(r.variaciones).toEqual({
      entradas: { delta: 300, pct: 100 },
      salidas: { delta: 150, pct: 150 },
      cambioNeto: { delta: 150, pct: 75 },
    });
  });

  it("concilia el cambio neto contra el Balance y muestra la diferencia en voz alta si no cuadra", () => {
    const ok = calcular();
    expect(ok.conciliacion).toMatchObject({
      saldoBalanceAlDiaAnteriorUsd: 1600,
      saldoBalanceAlHastaUsd: 1950,
      cambioNetoBalanceUsd: 350,
      cambioNetoFlujoUsd: 350,
      diferenciaUsd: 0,
      conciliado: true,
    });
    expect(ok.advertencias.some((a) => /no concilia/i.test(a))).toBe(false);

    const roto = calcular({ saldosBalance: { alDiaAnteriorUsd: 1600, alHastaUsd: 1962.34 } });
    expect(roto.conciliacion).toMatchObject({
      cambioNetoBalanceUsd: 362.34,
      cambioNetoFlujoUsd: 350,
      diferenciaUsd: -12.34,
      conciliado: false,
    });
    const aviso = roto.advertencias.find((a) => /no concilia/i.test(a));
    expect(aviso).toBeDefined();
    expect(aviso).toMatch(/no concilia/i);
    expect(aviso).toMatch(/12[,.]34/);
  });

  it("degrada solo los enlaces documentales con aviso cuando la bandera está en false", () => {
    const r = calcular({ enlacesOrigenDisponibles: false });
    expect(r.enlacesOrigenDisponibles).toBe(false);
    expect(r.advertencias.some((a) => /tablas de origen documental/.test(a))).toBe(true);
    expect(r.saldoFinalUsd).toBe(1950);
  });

  it("avisa cuando no hay cuentas de efectivo en el plan", () => {
    const sinEfectivo = CUENTAS.filter((c) => !esCuentaEfectivo(c));
    const r = calcularFlujoCajaDirecto({
      filtros: FILTROS,
      cuentas: sinEfectivo,
      asientos: [],
      saldosBalance: null,
    });
    expect(r.sinCuentasEfectivo).toBe(true);
    expect(r.entradasUsd).toBe(0);
    expect(r.advertencias.some((a) => /no hay cuentas de efectivo/i.test(a))).toBe(true);
  });
});

describe("SDD-0751 · CSV y PDF con marca del flujo de caja directo", () => {
  it("CSV lleva marca, título honesto, filtros, resumen, conciliación, comparativo y movimientos con enlaces", () => {
    const r = calcular();
    const csv = buildFlujoCajaCsv(r, new Date("2026-03-15T12:00:00Z"));
    expect(csv.filename).toBe("reporte-flujo-caja-2026-03-01-a-2026-03-10-2026-03-15.csv");
    expect(csv.content).toContain("DTD Cargo — Flujo de caja directo (cuentas de efectivo)");
    expect(csv.content).toContain("Período,2026-03-01 a 2026-03-10");
    expect(csv.content).toContain("Período anterior,2026-02-19 a 2026-02-28");
    expect(csv.content).toContain("Moneda,USD ($)");
    expect(csv.content).toContain("Saldo inicial,1600");
    expect(csv.content).toContain("Entradas,600");
    expect(csv.content).toContain("Salidas,250");
    expect(csv.content).toContain("Transferencias netas,0");
    expect(csv.content).toContain("Saldo final,1950");
    expect(csv.content).toContain("Conciliado,Sí");
    expect(csv.content).toContain("POR CUENTA DE EFECTIVO");
    expect(csv.content).toContain("POR CATEGORÍA (CUENTA CONTRAPARTE)");
    expect(csv.content).toContain("POR CONTRAPARTE");
    expect(csv.content).toContain("MOVIMIENTOS DE EFECTIVO");
    expect(csv.content).toContain("/studio/reportes/asiento/e1");
    expect(csv.content).toContain("/studio/cobranzas/recibo/R-100");
    expect(csv.content).toContain("Cliente X");
    expect(csv.content).not.toContain("Statement of Cash Flows");
    expect(csv.content).toContain(NOTA_BASE_FLUJO_CAJA);
  });

  it("CSV convierte a VES con tasa explícita y muestra tasa en metadatos", () => {
    const r = calcular({ filtros: { ...FILTROS, moneda: "VES", tasa: 40 } });
    const csv = buildFlujoCajaCsv(r, new Date("2026-03-15T12:00:00Z"));
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,40 VES por 1 USD");
    expect(csv.content).toContain("Entradas,24000");
  });

  it("CSV muestra el aviso de conciliación en voz alta cuando no cuadra", () => {
    const roto = calcular({ saldosBalance: { alDiaAnteriorUsd: 1600, alHastaUsd: 1962.34 } });
    const csv = buildFlujoCajaCsv(roto, new Date("2026-03-15T12:00:00Z"));
    expect(csv.content).toMatch(/Aviso,.*no concilia/i);
    expect(csv.content).toContain("Conciliado,No");
  });

  it("PDF usa el contrato ReporteContablePdfInput con título honesto, secciones y avisos", () => {
    const r = calcular();
    const pdf = buildFlujoCajaPdf(r, "2026-03-15");
    expect(pdf.titulo).toBe("Flujo de caja directo (cuentas de efectivo)");
    expect(pdf.generadoEl).toBe("2026-03-15");
    expect(pdf.filtros).toContainEqual({ label: "Período", value: "2026-03-01 a 2026-03-10" });
    expect(pdf.filtros).toContainEqual({ label: "Período anterior", value: "2026-02-19 a 2026-02-28" });
    expect(pdf.filtros).toContainEqual({ label: "Cuenta", value: "Todas las cuentas de efectivo" });
    expect(pdf.secciones.map((s) => s.titulo)).toEqual([
      "Resumen del flujo de caja directo",
      "Conciliación contra el Balance",
      "Comparativo contra el período anterior",
      "Por cuenta de efectivo",
      "Por categoría (cuenta contraparte)",
      "Por contraparte",
      "Movimientos de efectivo",
    ]);
    expect(pdf.secciones[0].filas).toContainEqual(["Saldo inicial", "$1.600,00"]);
    expect(pdf.secciones[0].filas).toContainEqual(["Saldo final", "$1.950,00"]);
    expect(pdf.secciones[1].filas).toContainEqual(["Conciliado", "Sí"]);
    expect(pdf.secciones[6].filas.some((f) => f.includes("A-2026-e1"))).toBe(true);
    expect(pdf.secciones[6].filas.some((f) => f.includes("Recibo de cobro R-100"))).toBe(true);
    expect(pdf.titulo).not.toMatch(/Statement of Cash Flows/i);
    expect(pdf.avisos).toContain(NOTA_BASE_FLUJO_CAJA);
  });

  it("PDF muestra la conciliación no cuadrada como aviso y estado No", () => {
    const roto = calcular({ saldosBalance: { alDiaAnteriorUsd: 1600, alHastaUsd: 1962.34 } });
    const pdf = buildFlujoCajaPdf(roto, "2026-03-15");
    expect(pdf.secciones[1].filas).toContainEqual(["Conciliado", "No"]);
    expect(pdf.avisos?.some((a) => /no concilia/i.test(a))).toBe(true);
    expect(pdf.secciones[1].totales?.some((v) => /12[,.]34/.test(v))).toBe(true);
  });
});
