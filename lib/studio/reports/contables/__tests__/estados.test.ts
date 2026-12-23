import { describe, expect, it } from "vitest";
import type { Account, AcctType } from "@/lib/studio/account-types";
import { computeBalances, type AccountBalanceMap } from "@/lib/studio/account-queries";
import type { IngresoPeriodo } from "@/lib/studio/accounting/ingreso-periodo";
import {
  calcularBalanceComprobacion,
  calcularBalanceGeneral,
  calcularEstadoResultados,
  filasJerarquia,
  finMesAnterior,
  hrefCuentaReporte,
  hrefPdfBalanceComprobacion,
  hrefPdfBalanceGeneral,
  hrefPdfEstadoResultados,
  parseFiltrosBalance,
  parseFiltrosComprobacion,
  parseFiltrosCuenta,
  parseFiltrosPeriodo,
  queryFiltrosBalance,
  queryFiltrosComprobacion,
  queryFiltrosPeriodo,
  type FiltrosBalance,
  type FiltrosComprobacion,
  type FiltrosPeriodo,
} from "../estados";
import {
  buildBalanceComprobacionCsv,
  buildBalanceComprobacionPdf,
  buildBalanceGeneralCsv,
  buildBalanceGeneralPdf,
  buildEstadoResultadosCsv,
  buildEstadoResultadosPdf,
} from "../export";

function cuenta(
  id: string,
  code: string,
  name: string,
  type: AcctType,
  is_postable = true,
): Account {
  return {
    id,
    tenant_id: "t-sintetico",
    code,
    name,
    type,
    parent_id: null,
    qbo_type: null,
    subtype: null,
    is_postable,
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

type Post = { account_id: string; debit: number; credit: number };

const CUENTAS: Account[] = [
  cuenta("a1", "1", "Activo", "A", false),
  cuenta("a11", "1.1", "Caja y bancos", "A", false),
  cuenta("a111", "1.1.1", "Caja chica", "A"),
  cuenta("a12", "1.2", "Clientes", "A"),
  cuenta("p2", "2", "Pasivo", "P", false),
  cuenta("p21", "2.1", "Proveedores", "P"),
  cuenta("pt3", "3", "Patrimonio", "PT", false),
  cuenta("pt34", "3.4", "Resultados acumulados", "PT"),
  cuenta("i4", "4", "Ingresos", "I", false),
  cuenta("i45", "4.5", "Ventas", "I", false),
  cuenta("i451", "4.5.1", "Ventas locales", "I"),
  cuenta("i46", "4.6", "Otros ingresos", "I"),
  cuenta("c5", "5", "Costo de ventas", "CGS", false),
  cuenta("c51", "5.1", "Fletes", "CGS"),
  cuenta("g6", "6", "Gastos operativos", "G", false),
  cuenta("g61", "6.1", "Sueldos", "G"),
  cuenta("g62", "6.2", "Servicios", "G"),
];

const FILTROS_PERIODO: FiltrosPeriodo = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  moneda: "USD",
  tasa: null,
};

const FILTROS_BALANCE: FiltrosBalance = {
  corte: "2026-03-31",
  corteAnterior: "2026-02-28",
  moneda: "USD",
  tasa: null,
};

const FILTROS_COMPROBACION: FiltrosComprobacion = {
  corte: "2026-03-31",
  comparar: null,
  moneda: "USD",
  tasa: null,
};

function ingresoFixture(over: Partial<IngresoPeriodo> = {}): IngresoPeriodo {
  return {
    rango: { from: "2026-03-01", to: "2026-03-31" },
    facturado: { propio: 1000, terceros: 0, total: 1000 },
    facturas: 1,
    sinConvertir: 0,
    enOtraMoneda: 0,
    mayor: {
      ventas: 1000,
      ventasConMovimiento: true,
      ingresos: 1050,
      otrosIngresos: 50,
    },
    ajusteAnulacionesUsd: 0,
    baseComparacionUsd: 1000,
    controlI2: {
      verificacion: "completa",
      unidadMayor: "usd",
      hayActividad: true,
      contribucionesAjuste: 0,
      incidencias: [],
    },
    diferenciaUsd: 0,
    ...over,
  };
}

function saldos(cuentas: Account[], postings: Post[]): AccountBalanceMap {
  return computeBalances(cuentas, postings);
}

// ── Filtros ─────────────────────────────────────────────────────

describe("SDD-0748 · filtros de estados financieros", () => {
  it("valida rango del período y moneda con tasa explícita", () => {
    const ok = parseFiltrosPeriodo(
      { desde: "2026-03-01", hasta: "2026-03-31", moneda: "VES", tasa: "36,5" },
      "2026-03-20",
    );
    expect(ok.errores).toEqual([]);
    expect(ok.filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "VES",
      tasa: 36.5,
    });

    const invalido = parseFiltrosPeriodo(
      { desde: "2026-03-31", hasta: "2026-03-01", moneda: "CNY", tasa: "0" },
      "2026-03-20",
    );
    expect(invalido.errores).toContain(
      "La fecha «desde» no puede ser posterior a la fecha «hasta».",
    );
    expect(invalido.errores.some((e) => /tasa explícita mayor que 0/.test(e))).toBe(true);

    const fechaMala = parseFiltrosPeriodo({ desde: "2026-02-31" }, "2026-03-20");
    expect(fechaMala.errores.some((e) => /no es una fecha válida/.test(e))).toBe(true);
  });

  it("valida corte y comparativo del balance; por defecto el fin del mes anterior", () => {
    const ok = parseFiltrosBalance({}, "2026-03-15");
    expect(ok.errores).toEqual([]);
    expect(ok.filtros).toEqual({
      corte: "2026-03-15",
      corteAnterior: "2026-02-28",
      moneda: "USD",
      tasa: null,
    });
    expect(finMesAnterior("2026-01-10")).toBe("2025-12-31");

    const mal = parseFiltrosBalance(
      { corte: "2026-03-31", comparar: "2026-03-31" },
      "2026-03-15",
    );
    expect(mal.errores).toContain(
      "El corte comparativo debe ser anterior a la fecha de corte.",
    );

    const corteMalo = parseFiltrosBalance({ corte: "2026-13-01" }, "2026-03-15");
    expect(corteMalo.errores.some((e) => /fecha de corte no es una fecha válida/.test(e))).toBe(true);
  });

  it("admite comparativo opcional en comprobación y lo valida si viene", () => {
    const sinComparar = parseFiltrosComprobacion({ corte: "2026-03-31" }, "2026-03-15");
    expect(sinComparar.errores).toEqual([]);
    expect(sinComparar.filtros.comparar).toBeNull();

    const conComparar = parseFiltrosComprobacion(
      { corte: "2026-03-31", comparar: "2026-02-28" },
      "2026-03-15",
    );
    expect(conComparar.filtros.comparar).toBe("2026-02-28");

    const mal = parseFiltrosComprobacion(
      { corte: "2026-02-28", comparar: "2026-03-31" },
      "2026-03-15",
    );
    expect(mal.errores).toContain(
      "El corte comparativo debe ser anterior a la fecha de corte.",
    );
  });

  it("valida los filtros del mayor de la cuenta (desde opcional)", () => {
    const ok = parseFiltrosCuenta({ hasta: "2026-03-31" }, "a1", "2026-03-20");
    expect(ok.errores).toEqual([]);
    expect(ok.filtros).toMatchObject({
      cuentaId: "a1",
      desde: null,
      hasta: "2026-03-31",
      moneda: "USD",
    });

    const mal = parseFiltrosCuenta(
      { desde: "2026-03-31", hasta: "2026-03-01", moneda: "VES" },
      "a1",
      "2026-03-20",
    );
    expect(mal.errores.some((e) => /posterior a la fecha/.test(e))).toBe(true);
    expect(mal.errores.some((e) => /tasa explícita/.test(e))).toBe(true);
  });

  it("arma URLs reproducibles con los filtros aplicados", () => {
    expect(queryFiltrosPeriodo({ ...FILTROS_PERIODO, moneda: "VES", tasa: 40 })).toBe(
      "desde=2026-03-01&hasta=2026-03-31&moneda=VES&tasa=40",
    );
    expect(queryFiltrosBalance(FILTROS_BALANCE)).toBe(
      "corte=2026-03-31&comparar=2026-02-28",
    );
    expect(queryFiltrosComprobacion({ ...FILTROS_COMPROBACION, comparar: "2026-02-28" })).toBe(
      "corte=2026-03-31&comparar=2026-02-28",
    );
    expect(hrefPdfEstadoResultados(FILTROS_PERIODO)).toBe(
      "/studio/reportes/estado-resultados/pdf?desde=2026-03-01&hasta=2026-03-31",
    );
    expect(hrefPdfBalanceGeneral(FILTROS_BALANCE)).toContain(
      "/studio/reportes/balance-general/pdf?corte=2026-03-31&comparar=2026-02-28",
    );
    expect(hrefPdfBalanceComprobacion(FILTROS_COMPROBACION)).toContain(
      "/studio/reportes/balance-comprobacion/pdf?corte=2026-03-31",
    );
    expect(
      hrefCuentaReporte("a111", {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        moneda: "USD",
        tasa: null,
        volver: "/studio/reportes/estado-resultados?desde=2026-03-01",
      }),
    ).toContain("/studio/reportes/cuenta/a111?desde=2026-03-01&hasta=2026-03-31&volver=");
  });
});

// ── Jerarquía y P&L ────────────────────────────────────────────

describe("SDD-0748 · estado de resultados del período", () => {
  const postingsActual: Post[] = [
    { account_id: "i451", debit: 0, credit: 1000 },
    { account_id: "i46", debit: 0, credit: 50 },
    { account_id: "c51", debit: 300, credit: 0 },
    { account_id: "g61", debit: 200, credit: 0 },
    { account_id: "g62", debit: 50, credit: 0 },
  ];
  const postingsPrevio: Post[] = [
    { account_id: "i451", debit: 0, credit: 500 },
    { account_id: "g61", debit: 100, credit: 0 },
  ];

  it("calcula totales, jerarquía padre-hijo y comparativo sin inventar % con base 0", () => {
    const saldosActual = saldos(CUENTAS, postingsActual);
    const saldosAnterior = saldos(CUENTAS, postingsPrevio);
    const r = calcularEstadoResultados({
      filtros: FILTROS_PERIODO,
      cuentas: CUENTAS,
      saldosActual,
      saldosAnterior,
      ingreso: ingresoFixture(),
      ingresoAnterior: ingresoFixture({
        facturado: { propio: 500, terceros: 0, total: 500 },
        facturas: 1,
      }),
    });

    expect(r.rango).toEqual({ desde: "2026-03-01", hasta: "2026-03-31" });
    expect(r.rangoAnterior).toEqual({ desde: "2026-01-29", hasta: "2026-02-28" });
    expect(r.totales).toEqual({
      ingresos: 1050,
      costoVentas: 300,
      utilidadBruta: 750,
      gastosOperativos: 250,
      utilidadNeta: 500,
    });
    expect(r.anterior).toEqual({
      ingresos: 500,
      costoVentas: 0,
      utilidadBruta: 500,
      gastosOperativos: 100,
      utilidadNeta: 400,
    });
    expect(r.variaciones.ingresos).toEqual({ delta: 550, pct: 110 });
    expect(r.variaciones.costoVentas).toEqual({ delta: 300, pct: null });
    expect(r.variaciones.utilidadNeta).toEqual({ delta: 100, pct: 25 });
    expect(r.variacionIngresoOficial).toEqual({ delta: 500, pct: 100 });

    // Jerarquía: 4 (grupo) → 4.5 (grupo) → 4.5.1 (hoja); 4.6 hoja.
    expect(r.ingresos.map((f) => f.code)).toEqual(["4", "4.5", "4.5.1", "4.6"]);
    const grupo4 = r.ingresos[0];
    expect(grupo4.esGrupo).toBe(true);
    expect(grupo4.nivel).toBe(0);
    expect(grupo4.montoDirectoUsd).toBe(0);
    expect(grupo4.montoTotalUsd).toBe(1050);
    expect(grupo4.montoActualUsd).toBe(1050);
    const hoja451 = r.ingresos[2];
    expect(hoja451.esGrupo).toBe(false);
    expect(hoja451.nivel).toBe(2);
    expect(hoja451.montoDirectoUsd).toBe(1000);
    expect(hoja451.montoActualUsd).toBe(1000);
    expect(hoja451.montoAnteriorUsd).toBe(500);
    expect(hoja451.variacion).toEqual({ delta: 500, pct: 100 });

    // Suma de hojas = total de sección (no se duplica el rollup).
    const hojasIngreso = r.ingresos.filter((f) => !f.esGrupo);
    expect(hojasIngreso.reduce((s, f) => s + f.montoDirectoUsd, 0)).toBe(1050);
    expect(r.gastosOperativos.map((f) => f.code)).toEqual(["6", "6.1", "6.2"]);
    expect(r.costoVentas.map((f) => f.code)).toEqual(["5", "5.1"]);
  });

  it("fila directa = saldo con rollup menos hijas directas", () => {
    const cuentas = [
      cuenta("p4", "4", "Ingresos", "I", false),
      cuenta("p45", "4.5", "Ventas", "I", false),
      cuenta("p451", "4.5.1", "Ventas locales", "I"),
    ];
    const s = saldos(cuentas, [
      { account_id: "p45", debit: 0, credit: 100 },
      { account_id: "p451", debit: 0, credit: 900 },
    ]);
    const filas = filasJerarquia(cuentas, s, null, ["I"]);
    const f45 = filas.find((f) => f.accountId === "p45")!;
    const f451 = filas.find((f) => f.accountId === "p451")!;
    expect(f45.montoDirectoUsd).toBe(100);
    expect(f45.montoTotalUsd).toBe(1000);
    expect(f451.montoDirectoUsd).toBe(900);
    expect(f451.montoTotalUsd).toBe(900);
  });

  it("muestra control y aviso cuando el mayor está incompleto o en cero sin reemplazar la cifra oficial", () => {
    const vacio = saldos(CUENTAS, []);
    const r = calcularEstadoResultados({
      filtros: FILTROS_PERIODO,
      cuentas: CUENTAS,
      saldosActual: vacio,
      saldosAnterior: vacio,
      ingreso: ingresoFixture({
        facturado: { propio: 1000, terceros: 0, total: 1000 },
        mayor: {
          ventas: 0,
          ventasConMovimiento: false,
          ingresos: 0,
          otrosIngresos: 0,
        },
        diferenciaUsd: 1000,
        baseComparacionUsd: 1000,
      }),
      ingresoAnterior: null,
    });
    expect(r.totales.ingresos).toBe(0);
    expect(r.ingreso.facturado.total).toBe(1000);
    expect(r.controlIngreso.estado).toBe("mayor_menor");
    expect(r.controlIngreso.etiqueta).toBe("El mayor tiene menos");
    expect(
      r.advertencias.some(
        (a) =>
          a.includes("Control del ingreso oficial contra la cuenta 4.5") &&
          a.includes("incompleto o en cero"),
      ),
    ).toBe(true);
    expect(r.advertencias.some((a) => /no reemplaza la cifra oficial/.test(a))).toBe(true);
    expect(r.ingresos).toEqual([]);
    expect(r.ingresoAnterior).toBeNull();
    expect(r.variacionIngresoOficial).toBeNull();
  });

  it("cuenta aparte las facturas sin tasa y expone avisos del control", () => {
    const s = saldos(CUENTAS, postingsActual);
    const r = calcularEstadoResultados({
      filtros: FILTROS_PERIODO,
      cuentas: CUENTAS,
      saldosActual: s,
      saldosAnterior: saldos(CUENTAS, postingsPrevio),
      ingreso: ingresoFixture({
        sinConvertir: 2,
        facturado: { propio: 1000, terceros: 0, total: 1000 },
        baseComparacionUsd: null,
        diferenciaUsd: null,
      }),
    });
    expect(r.ingreso.sinConvertir).toBe(2);
    expect(r.advertencias.some((a) => /2 facturas no suman/.test(a))).toBe(true);
  });
});

// ── Balance general ────────────────────────────────────────────

describe("SDD-0748 · balance general a una fecha", () => {
  const postingsCorte: Post[] = [
    { account_id: "a111", debit: 600, credit: 0 },
    { account_id: "a12", debit: 400, credit: 0 },
    { account_id: "p21", debit: 0, credit: 300 },
    { account_id: "pt34", debit: 0, credit: 200 },
    { account_id: "i451", debit: 0, credit: 1000 },
    { account_id: "c51", debit: 300, credit: 0 },
    { account_id: "g61", debit: 200, credit: 0 },
  ];
  const postingsAnterior: Post[] = [
    { account_id: "a111", debit: 700, credit: 0 },
    { account_id: "p21", debit: 0, credit: 250 },
    { account_id: "pt34", debit: 0, credit: 200 },
    { account_id: "i451", debit: 0, credit: 500 },
    { account_id: "c51", debit: 150, credit: 0 },
    { account_id: "g61", debit: 100, credit: 0 },
  ];

  it("verifica A = P + PT + R, etiqueta el resultado acumulado y compara contra el corte anterior", () => {
    const r = calcularBalanceGeneral({
      filtros: FILTROS_BALANCE,
      cuentas: CUENTAS,
      saldosCorte: saldos(CUENTAS, postingsCorte),
      saldosAnterior: saldos(CUENTAS, postingsAnterior),
    });

    expect(r.totales).toMatchObject({
      assets: 1000,
      liabilities: 300,
      equity: 200,
      netIncome: 500,
      ok: true,
      difference: 0,
    });
    expect(r.ecuacion).toMatchObject({
      activo: 1000,
      pasivo: 300,
      patrimonio: 200,
      resultadoAcumulado: 500,
      totalDerecho: 1000,
      diferencia: 0,
      cuadra: true,
    });
    expect(r.etiquetaResultado).toContain("sin cierre contra 3.4");
    expect(r.notaResultado).toContain("3.4");

    // Anterior: 700 = 250 + 200 + 250.
    expect(r.anterior).toMatchObject({
      assets: 700,
      liabilities: 250,
      equity: 200,
      netIncome: 250,
      ok: true,
    });
    expect(r.comparativo.activos).toEqual({ delta: 300, pct: 42.86 });
    expect(r.comparativo.pasivos).toEqual({ delta: 50, pct: 20 });
    expect(r.comparativo.patrimonio).toEqual({ delta: 0, pct: 0 });
    expect(r.comparativo.resultadoAcumulado).toEqual({ delta: 250, pct: 100 });

    // Jerarquía del activo: 1 → 1.1 → 1.1.1 y 1.2.
    expect(r.activos.map((f) => f.code)).toEqual(["1", "1.1", "1.1.1", "1.2"]);
    const grupo1 = r.activos[0];
    expect(grupo1.esGrupo).toBe(true);
    expect(grupo1.montoDirectoUsd).toBe(0);
    expect(grupo1.montoTotalUsd).toBe(1000);
    const caja = r.activos.find((f) => f.code === "1.1.1")!;
    expect(caja.montoDirectoUsd).toBe(600);
    expect(caja.montoAnteriorUsd).toBe(700);
    expect(caja.variacion).toEqual({ delta: -100, pct: -14.29 });
    expect(r.pasivos.map((f) => f.code)).toEqual(["2", "2.1"]);
    expect(r.patrimonio.map((f) => f.code)).toEqual(["3", "3.4"]);
  });

  it("muestra descuadre si A ≠ P + PT + R", () => {
    const descuadrado = saldos(CUENTAS, [
      { account_id: "a111", debit: 1000, credit: 0 },
      { account_id: "p21", debit: 0, credit: 300 },
    ]);
    const r = calcularBalanceGeneral({
      filtros: FILTROS_BALANCE,
      cuentas: CUENTAS,
      saldosCorte: descuadrado,
      saldosAnterior: descuadrado,
    });
    expect(r.ecuacion.cuadra).toBe(false);
    expect(r.ecuacion.diferencia).toBe(700);
    expect(r.advertencias.some((a) => /no cuadra/.test(a))).toBe(true);
  });
});

// ── Balance de comprobación ────────────────────────────────────

describe("SDD-0748 · balance de comprobación al corte", () => {
  const postingsCorte: Post[] = [
    { account_id: "a111", debit: 600, credit: 0 },
    { account_id: "a12", debit: 400, credit: 0 },
    { account_id: "p21", debit: 0, credit: 300 },
    { account_id: "pt34", debit: 0, credit: 200 },
    { account_id: "i451", debit: 0, credit: 1000 },
    { account_id: "c51", debit: 300, credit: 0 },
    { account_id: "g61", debit: 200, credit: 0 },
  ];
  const postingsAnterior: Post[] = [
    { account_id: "a111", debit: 700, credit: 0 },
    { account_id: "p21", debit: 0, credit: 250 },
    { account_id: "pt34", debit: 0, credit: 200 },
    { account_id: "i451", debit: 0, credit: 500 },
    { account_id: "c51", debit: 150, credit: 0 },
    { account_id: "g61", debit: 100, credit: 0 },
  ];

  it("calcula filas directas, totales y cuadre sin comparativo", () => {
    const r = calcularBalanceComprobacion({
      filtros: FILTROS_COMPROBACION,
      cuentas: CUENTAS,
      saldosCorte: saldos(CUENTAS, postingsCorte),
    });
    expect(r.corte).toBe("2026-03-31");
    expect(r.comparar).toBeNull();
    expect(r.anterior).toBeNull();
    expect(r.variacionTotales).toBeNull();
    expect(r.cuadra).toBe(true);
    expect(r.diferencia).toBe(0);
    expect(r.totalDebe).toBe(1500);
    expect(r.totalHaber).toBe(1500);
    expect(r.totalDeudor).toBe(1500);
    expect(r.totalAcreedor).toBe(1500);
    expect(r.saldoNeto).toBe(0);
    expect(r.cantidadFilas).toBe(r.filas.length);
    expect(r.filas.map((f) => f.code)).toEqual([
      "1.1.1",
      "1.2",
      "2.1",
      "3.4",
      "4.5.1",
      "5.1",
      "6.1",
    ]);
    const caja = r.filas.find((f) => f.code === "1.1.1")!;
    expect(caja).toMatchObject({
      debe: 600,
      haber: 0,
      saldoDeudor: 600,
      saldoAcreedor: 0,
      saldoNeto: 600,
      anterior: null,
      variacionSaldoNeto: null,
    });
    expect(r.notaCuentasResultado).toContain("antes del cierre");
    expect(r.filas.every((f) => f.anterior === null)).toBe(true);
  });

  it("incluye comparativo opcional contra el corte anterior", () => {
    const r = calcularBalanceComprobacion({
      filtros: { ...FILTROS_COMPROBACION, comparar: "2026-02-28" },
      cuentas: CUENTAS,
      saldosCorte: saldos(CUENTAS, postingsCorte),
      saldosComparar: saldos(CUENTAS, postingsAnterior),
    });
    expect(r.comparar).toBe("2026-02-28");
    expect(r.anterior).toMatchObject({
      corte: "2026-02-28",
      debe: 950,
      haber: 950,
      saldoNeto: 0,
      cuadra: true,
    });
    const caja = r.filas.find((f) => f.code === "1.1.1")!;
    expect(caja.anterior).toMatchObject({ debe: 700, saldoNeto: 700 });
    expect(caja.variacionSaldoNeto).toEqual({ delta: -100, pct: -14.29 });
    expect(r.variacionTotales?.debe).toEqual({ delta: 550, pct: 57.89 });
  });

  it("no trunca filas: exporta todas las cuentas con movimiento", () => {
    const muchas: Account[] = [
      cuenta("act", "1", "Activo", "A", false),
      cuenta("pas", "2", "Pasivo", "P", false),
    ];
    const posts: Post[] = [];
    for (let i = 1; i <= 30; i++) {
      muchas.push(cuenta(`a${i}`, `1.${i}`, `Cuenta activo ${i}`, "A"));
      muchas.push(cuenta(`p${i}`, `2.${i}`, `Cuenta pasivo ${i}`, "P"));
      posts.push({ account_id: `a${i}`, debit: 10, credit: 0 });
      posts.push({ account_id: `p${i}`, debit: 0, credit: 10 });
    }
    const r = calcularBalanceComprobacion({
      filtros: FILTROS_COMPROBACION,
      cuentas: muchas,
      saldosCorte: saldos(muchas, posts),
    });
    expect(r.filas).toHaveLength(60);
    expect(r.cantidadFilas).toBe(60);
    expect(r.totalDebe).toBe(300);
    expect(r.totalHaber).toBe(300);
    expect(r.cuadra).toBe(true);

    const csv = buildBalanceComprobacionCsv(r, new Date("2026-04-01T00:00:00Z"));
    expect(csv.content).toContain("Cuenta pasivo 30");
    expect(csv.content).toContain("Filas exportadas,60");
    expect(csv.content).toContain("Cuadre,Cuadra");
    expect(csv.content).toContain("Diario CSV hasta el corte:");
    const pdf = buildBalanceComprobacionPdf(r, "2026-04-01");
    expect(pdf.secciones[0].filas).toHaveLength(60);
    expect(
      pdf.avisos?.some((a) => /60 fila\(s\) en la tabla \(60 con movimiento al corte\)/.test(a)),
    ).toBe(true);
  });

  it("incluye coherentemente las cuentas con movimiento solo en el corte comparativo", () => {
    const r = calcularBalanceComprobacion({
      filtros: { ...FILTROS_COMPROBACION, comparar: "2026-02-28" },
      cuentas: CUENTAS,
      saldosCorte: saldos(CUENTAS, [
        { account_id: "a111", debit: 100, credit: 0 },
        { account_id: "p21", debit: 0, credit: 100 },
      ]),
      saldosComparar: saldos(CUENTAS, [
        { account_id: "a111", debit: 200, credit: 0 },
        { account_id: "a12", debit: 50, credit: 0 },
        { account_id: "p21", debit: 0, credit: 250 },
      ]),
    });

    // 1.2 (Clientes) solo tiene movimiento en el corte comparativo.
    expect(r.filas.map((f) => f.code)).toEqual(["1.1.1", "1.2", "2.1"]);
    expect(r.cantidadFilas).toBe(3);
    expect(r.cuentasCorteActual).toBe(2);
    expect(r.cuentasSoloComparativo).toBe(1);
    const clientes = r.filas.find((f) => f.code === "1.2")!;
    expect(clientes).toMatchObject({
      debe: 0,
      haber: 0,
      saldoDeudor: 0,
      saldoAcreedor: 0,
      saldoNeto: 0,
    });
    expect(clientes.anterior).toEqual({
      debe: 50,
      haber: 0,
      saldoDeudor: 50,
      saldoAcreedor: 0,
      saldoNeto: 50,
    });
    expect(clientes.variacionSaldoNeto).toEqual({ delta: -50, pct: -100 });
    expect(r.totalDebe).toBe(100);
    expect(r.totalHaber).toBe(100);
    expect(r.anterior).toMatchObject({
      debe: 250,
      haber: 250,
      saldoDeudor: 250,
      saldoAcreedor: 250,
      saldoNeto: 0,
      cuadra: true,
    });

    // Los totales anteriores coinciden con la suma de las filas comparativas,
    // incluida la cuenta que solo existía en el corte anterior.
    const sumaAnteriorDebe = r.filas.reduce((s, f) => s + (f.anterior?.debe ?? 0), 0);
    expect(sumaAnteriorDebe).toBe(250);

    const csv = buildBalanceComprobacionCsv(r, new Date("2026-04-01T00:00:00Z"));
    expect(csv.content).toContain("Cuentas con movimiento al corte,2");
    expect(csv.content).toContain("Cuentas solo en corte comparativo,1");
    expect(csv.content).toContain("Filas exportadas,3");
    expect(csv.content).toContain("1.2,Clientes");
    expect(csv.content).toContain("Las cuentas con movimiento solo en 2026-02-28 aparecen con importes actuales en cero");

    const pdf = buildBalanceComprobacionPdf(r, "2026-04-01");
    expect(pdf.secciones[0].filas).toHaveLength(3);
    expect(pdf.secciones[0].filas.some((f) => f[0] === "1.2")).toBe(true);
    expect(
      pdf.avisos?.some((a) =>
        /3 fila\(s\) en la tabla \(2 con movimiento al corte, 1 solo en el comparativo\)/.test(a),
      ),
    ).toBe(true);
    expect(pdf.secciones[0].nota).toContain("2026-02-28");
  });
});

// ── CSV y PDF con marca ────────────────────────────────────────

describe("SDD-0748 · exportaciones CSV y PDF", () => {
  const postingsActual: Post[] = [
    { account_id: "i451", debit: 0, credit: 1000 },
    { account_id: "c51", debit: 300, credit: 0 },
    { account_id: "g61", debit: 200, credit: 0 },
  ];
  const postingsPrevio: Post[] = [{ account_id: "i451", debit: 0, credit: 500 }];

  function resultadoPyl(over: Partial<FiltrosPeriodo> = {}) {
    return calcularEstadoResultados({
      filtros: { ...FILTROS_PERIODO, ...over },
      cuentas: CUENTAS,
      saldosActual: saldos(CUENTAS, postingsActual),
      saldosAnterior: saldos(CUENTAS, postingsPrevio),
      ingreso: ingresoFixture(),
      ingresoAnterior: ingresoFixture({
        facturado: { propio: 500, terceros: 0, total: 500 },
      }),
    });
  }

  it("P&L en CSV y PDF lleva marca, filtros, cifra oficial, control 4.5 y comparativo", () => {
    const r = resultadoPyl();
    const csv = buildEstadoResultadosCsv(r, new Date("2026-04-01T00:00:00Z"));
    expect(csv.filename).toBe("reporte-estado-resultados-2026-04-01.csv");
    expect(csv.content).toContain("DTD Cargo — Estado de resultados del período");
    expect(csv.content).toContain("Período,2026-03-01 a 2026-03-31");
    expect(csv.content).toContain("Período anterior,2026-01-29 a 2026-02-28");
    expect(csv.content).toContain("INGRESO OFICIAL DEL PERÍODO (USD)");
    expect(csv.content).toContain("Control contra cuenta 4.5,Cuadra");
    expect(csv.content).toContain("Facturas sin tasa (fuera de totales),0");
    expect(csv.content).toContain("4.5.1,Ventas locales,Ingresos,2,No,1000,1000,500,500,500,100");
    expect(csv.content).toContain("Utilidad neta,500,500,0,0");
    expect(csv.content).not.toContain("NaN");

    const pdf = buildEstadoResultadosPdf(r, "2026-04-01");
    expect(pdf.titulo).toBe("Estado de resultados del período");
    expect(pdf.generadoEl).toBe("2026-04-01");
    expect(pdf.filtros).toEqual(
      expect.arrayContaining([
        { label: "Período", value: "2026-03-01 a 2026-03-31" },
        { label: "Período anterior", value: "2026-01-29 a 2026-02-28" },
        { label: "Moneda", value: "USD ($)" },
      ]),
    );
    expect(pdf.secciones.map((s) => s.titulo)).toEqual(
      expect.arrayContaining([
        "Ingreso oficial del período (USD) — control contra cuenta 4.5",
        "Resumen del estado de resultados (desde el mayor)",
        "Ingresos por cuenta",
        "Costo de ventas por cuenta",
        "Gastos operativos por cuenta",
      ]),
    );
    const pdfIngresos = pdf.secciones.find((s) => s.titulo === "Ingresos por cuenta")!;
    expect(pdfIngresos.filas.some((f) => f[0].includes("4.5.1") && f[1] === "Ventas locales")).toBe(true);
    expect(pdfIngresos.totales?.[0]).toBe("Total");
    expect(pdf.avisos?.length).toBeGreaterThan(0);
  });

  it("convierte la vista en VES con tasa explícita sin usar $ en los montos del mayor", () => {
    const r = resultadoPyl({ moneda: "VES", tasa: 40 });
    expect(r.totales.ingresos).toBe(1000);
    const csv = buildEstadoResultadosCsv(r);
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,40 VES por 1 USD");
    expect(csv.content).toContain("40000");
    const pdf = buildEstadoResultadosPdf(r, "2026-04-01");
    const resumen = pdf.secciones.find((s) => s.titulo.startsWith("Resumen"))!;
    expect(resumen.filas[0][1]).toContain("Bs.");
    const oficial = pdf.secciones.find((s) => s.titulo.startsWith("Ingreso oficial"))!;
    const totalOficial = oficial.filas.find((f) => f[0] === "Facturado sin IVA (total, USD)")!;
    expect(totalOficial[1]).toContain("$");
  });

  it("neutraliza fórmulas en nombres de cuenta del CSV", () => {
    const cuentas = [
      cuenta("g6", "6", "Gastos", "G", false),
      cuenta("g61", "6.1", "=HYPERLINK(\"http://x\")", "G"),
    ];
    const r = calcularEstadoResultados({
      filtros: FILTROS_PERIODO,
      cuentas,
      saldosActual: saldos(cuentas, [{ account_id: "g61", debit: 50, credit: 0 }]),
      saldosAnterior: saldos(cuentas, []),
      ingreso: ingresoFixture(),
    });
    const csv = buildEstadoResultadosCsv(r);
    expect(csv.content).toContain(`'=HYPERLINK`);
  });

  it("balance general en CSV y PDF muestra verificación, resultado acumulado y corte comparativo", () => {
    const r = calcularBalanceGeneral({
      filtros: { ...FILTROS_BALANCE, moneda: "USD", tasa: null },
      cuentas: CUENTAS,
      saldosCorte: saldos(CUENTAS, postingsActual),
      saldosAnterior: saldos(CUENTAS, postingsPrevio),
    });
    const csv = buildBalanceGeneralCsv(r, new Date("2026-04-01T00:00:00Z"));
    expect(csv.filename).toBe("reporte-balance-general-2026-04-01.csv");
    expect(csv.content).toContain("DTD Cargo — Balance general a una fecha");
    expect(csv.content).toContain("Corte,2026-03-31");
    expect(csv.content).toContain("Corte comparativo,2026-02-28");
    expect(csv.content).toContain("Resultado acumulado (sin cierre contra 3.4)");
    expect(csv.content).toContain("Estado del cuadre,Descuadre");

    const pdf = buildBalanceGeneralPdf(r, "2026-04-01");
    expect(pdf.titulo).toBe("Balance general a una fecha");
    expect(pdf.secciones.map((s) => s.titulo)).toEqual(
      expect.arrayContaining([
        "Verificación A = P + PT + R",
        "Activo",
        "Pasivo",
        "Patrimonio",
      ]),
    );
    expect(pdf.secciones[0].filas.some((f) => f[0].includes("sin cierre contra 3.4"))).toBe(true);
    expect(pdf.avisos?.some((a) => /sin cierre contra la cuenta 3.4/.test(a))).toBe(true);
  });
});
