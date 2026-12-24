/**
 * SDD-0755 · Pruebas puras del reporte de conciliación bancaria.
 *
 * Fixtures sintéticos sin PII ni datos reales: cubren cálculo de estados
 * (conciliados = matched + manual, pendientes, ignorados), saldo conciliado,
 * diferencia contra el extracto, tira de saldos, verificación de identidad,
 * filtros y período por meses, comparativo, moneda distinta de USD, avisos,
 * drill-down, CSV y PDF.
 */
import { describe, expect, it } from "vitest";
import {
  calcularConciliacionBancaria,
  calcularPeriodoConciliacion,
  desplazarMes,
  hrefAsientoConciliacion,
  hrefExtractoConciliacion,
  hrefPdfConciliacion,
  mesDelExtracto,
  opcionesCuentasConciliacion,
  parseFiltrosConciliacion,
  queryFiltrosConciliacion,
  TITULO_CONCILIACION,
  type ConciliacionInput,
  type CuentaConciliacion,
  type ExtractoConciliacionCrudo,
  type FiltrosConciliacion,
  type LineaExtractoCruda,
} from "../conciliacion";
import {
  buildConciliacionCsv,
  buildConciliacionPdf,
} from "../export-conciliacion";
import { formatearMontoReporte } from "../types";

const CUENTAS: CuentaConciliacion[] = [
  { id: "a1", code: "1.1.1.1", name: "Banco Operativo USD" },
  { id: "a2", code: "1.1.1.2", name: "Banco Nómina USD" },
  { id: "a3", code: "1.1.1.3", name: "Cuenta VES" },
];

function linea(
  id: string,
  statementId: string,
  fecha: string,
  direction: "credit" | "debit",
  amount: number,
  status: LineaExtractoCruda["status"],
  over: Partial<LineaExtractoCruda> = {},
): LineaExtractoCruda {
  return {
    id,
    statementId,
    lineDate: fecha,
    description: `Movimiento sintético ${id}`,
    reference: `REF-${id}`,
    direction,
    amount,
    status,
    matchedEntryId: null,
    matchedEntryCode: null,
    matchConfidence: null,
    note: null,
    reconciledAt: null,
    ...over,
  };
}

function extracto(
  over: Partial<ExtractoConciliacionCrudo> & { id: string; accountId: string; periodLabel: string },
): ExtractoConciliacionCrudo {
  return {
    periodStart: null,
    periodEnd: null,
    bankName: "Banco sintético",
    statementRef: `EXT-${over.id}`,
    openingBalance: 0,
    closingBalance: 0,
    currency: "USD",
    status: "open",
    lines: [],
    ...over,
  };
}

const EXTRACTOS: ExtractoConciliacionCrudo[] = [
  extracto({
    id: "s1",
    accountId: "a1",
    periodLabel: "2026-03",
    openingBalance: 1000,
    closingBalance: 1550,
    lines: [
      linea("l1", "s1", "2026-03-02", "credit", 500, "matched", {
        matchedEntryId: "e1",
        matchedEntryCode: "A-2026-001",
      }),
      linea("l2", "s1", "2026-03-05", "debit", 200, "manual"),
      linea("l3", "s1", "2026-03-10", "credit", 300, "pending"),
      linea("l4", "s1", "2026-03-12", "debit", 50, "ignored"),
    ],
  }),
  extracto({
    id: "s2",
    accountId: "a1",
    periodLabel: "2026-02",
    openingBalance: 500,
    closingBalance: 600,
    status: "reconciled",
    lines: [
      linea("l20", "s2", "2026-02-10", "credit", 100, "matched", {
        matchedEntryId: "e0",
        matchedEntryCode: "A-2026-000",
      }),
    ],
  }),
  extracto({
    id: "s3",
    accountId: "a2",
    periodLabel: "2026-03",
    openingBalance: 0,
    closingBalance: 900,
    status: "reconciled",
    lines: [
      linea("l30", "s3", "2026-03-03", "credit", 1000, "matched", {
        matchedEntryId: "e2",
        matchedEntryCode: "A-2026-002",
      }),
      linea("l31", "s3", "2026-03-04", "debit", 100, "pending"),
    ],
  }),
  extracto({
    id: "s4",
    accountId: "a3",
    periodLabel: "2026-03",
    openingBalance: 0,
    closingBalance: 50000,
    currency: "VES",
    lines: [linea("l40", "s4", "2026-03-01", "credit", 50000, "pending")],
  }),
  extracto({
    id: "s5",
    accountId: "a1",
    periodLabel: "2026-13",
    bankName: "Extracto sin período",
    lines: [],
  }),
];

const FILTROS_MARZO: FiltrosConciliacion = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cuenta: null,
  moneda: "USD",
  tasa: null,
};

function input(over: Partial<ConciliacionInput> = {}): ConciliacionInput {
  return {
    filtros: FILTROS_MARZO,
    cuentas: CUENTAS,
    extractos: EXTRACTOS,
    ...over,
  };
}

describe("SDD-0755 · filtros y URLs del reporte de conciliación", () => {
  it("normaliza filtros válidos: fechas, cuenta y moneda/tasa", () => {
    const { filtros, errores } = parseFiltrosConciliacion(
      {
        cuenta: " a1 ",
        desde: "2026-03-01",
        hasta: "2026-03-31",
        moneda: "ves",
        tasa: "36,5",
      },
      "2026-03-31",
    );
    expect(errores).toEqual([]);
    expect(filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cuenta: "a1",
      moneda: "VES",
      tasa: 36.5,
    });
  });

  it("por defecto usa el mes en curso hasta hoy", () => {
    const { filtros, errores } = parseFiltrosConciliacion({}, "2026-03-18");
    expect(errores).toEqual([]);
    expect(filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-18",
      cuenta: null,
      moneda: "USD",
      tasa: null,
    });
  });

  it("rechaza fechas inválidas, rango invertido y moneda sin tasa", () => {
    expect(parseFiltrosConciliacion({ desde: "2026-02-31" }, "2026-03-31").errores.length).toBeGreaterThan(0);
    const invertido = parseFiltrosConciliacion({ desde: "2026-03-31", hasta: "2026-03-01" }, "2026-03-31");
    expect(invertido.errores).toContain("La fecha «desde» no puede ser posterior a la fecha «hasta».");
    expect(invertido.filtros.desde).toBe("2026-03-01");
    expect(invertido.filtros.hasta).toBe("2026-03-31");
    const sinTasa = parseFiltrosConciliacion({ moneda: "VES" }, "2026-03-31");
    expect(sinTasa.errores.some((e) => e.includes("tasa explícita"))).toBe(true);
    const monedaMala = parseFiltrosConciliacion({ moneda: "EUR" }, "2026-03-31");
    expect(monedaMala.errores).toContain("La moneda debe ser USD, VES o CNY.");
    expect(monedaMala.filtros.moneda).toBe("USD");
  });

  it("arma query, PDF y enlaces de drill-down con vuelta validada", () => {
    const f: FiltrosConciliacion = {
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cuenta: "1.1.1.1",
      moneda: "VES",
      tasa: 36.5,
    };
    expect(queryFiltrosConciliacion(f)).toBe(
      "desde=2026-03-01&hasta=2026-03-31&cuenta=1.1.1.1&moneda=VES&tasa=36.5",
    );
    expect(hrefPdfConciliacion(f)).toBe(
      `/studio/reportes/conciliacion-bancaria/pdf?${queryFiltrosConciliacion(f)}`,
    );
    expect(hrefExtractoConciliacion("s1")).toBe(
      "/studio/contabilidad?tab=conciliacion&extracto=s1",
    );
    const asiento = hrefAsientoConciliacion("e1", f);
    expect(asiento).toContain("/studio/reportes/asiento/e1?volver=");
    expect(decodeURIComponent(asiento.split("volver=")[1])).toContain(
      "/studio/reportes/conciliacion-bancaria?desde=2026-03-01",
    );
  });

  it("calcula el período por meses de extracto y el anterior de igual cantidad de meses", () => {
    expect(desplazarMes("2026-01", -1)).toBe("2025-12");
    expect(desplazarMes("2026-12", 1)).toBe("2027-01");
    expect(mesDelExtracto({ periodLabel: "2026-03" })).toBe("2026-03");
    expect(mesDelExtracto({ periodLabel: "basura", periodStart: "2026-02-01" })).toBe("2026-02");
    expect(mesDelExtracto({ periodLabel: "2026-13", periodEnd: null })).toBeNull();

    const marzo = calcularPeriodoConciliacion({ desde: "2026-03-01", hasta: "2026-03-31" });
    expect(marzo.meses).toBe(1);
    expect(marzo.mesesActuales).toEqual(["2026-03"]);
    expect(marzo.mesesAnteriores).toEqual(["2026-02"]);
    expect(marzo.anteriorDesdeMes).toBe("2026-02");
    expect(marzo.anteriorHastaMes).toBe("2026-02");

    const trimestre = calcularPeriodoConciliacion({ desde: "2026-01-15", hasta: "2026-03-10" });
    expect(trimestre.meses).toBe(3);
    expect(trimestre.mesesActuales).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(trimestre.mesesAnteriores).toEqual(["2025-10", "2025-11", "2025-12"]);
  });

  it("arma opciones de cuentas ordenadas por código y busca por id o código", () => {
    expect(opcionesCuentasConciliacion(CUENTAS)).toEqual([
      { value: "a1", label: "1.1.1.1 · Banco Operativo USD" },
      { value: "a2", label: "1.1.1.2 · Banco Nómina USD" },
      { value: "a3", label: "1.1.1.3 · Cuenta VES" },
    ]);
  });
});

describe("SDD-0755 · cálculo de conciliación bancaria", () => {
  it("reporta conciliados (matched + manual), pendientes e ignorados y la diferencia contra el extracto", () => {
    const r = calcularConciliacionBancaria(input());
    expect(r.titulo).toBe(TITULO_CONCILIACION);
    expect(r.sinExtractos).toBe(false);
    expect(r.cuentaFiltradaNoEncontrada).toBe(false);

    const grupoA1 = r.cuentas.find((c) => c.cuenta.id === "a1")!;
    const s1 = grupoA1.extractos[0];
    expect(s1.id).toBe("s1");
    expect(s1.resumen.conciliados).toBe(2);
    expect(s1.resumen.conciliadosCreditosUsd).toBe(500);
    expect(s1.resumen.conciliadosDebitosUsd).toBe(200);
    expect(s1.resumen.pendientes).toBe(1);
    expect(s1.resumen.pendientesCreditosUsd).toBe(300);
    expect(s1.resumen.ignorados).toBe(1);
    expect(s1.resumen.ignoradosDebitosUsd).toBe(50);
    expect(s1.resumen.creditosUsd).toBe(800);
    expect(s1.resumen.debitosUsd).toBe(250);
    expect(s1.resumen.movimientos).toBe(4);
    expect(s1.resumen.conciliadosPct).toBe(50);

    // Saldo conciliado = 1000 + 500 - 200; cierre 1550 -> diferencia 250.
    expect(s1.saldoConciliadoUsd).toBe(1300);
    expect(s1.diferenciaContraExtractoUsd).toBe(250);
    expect(s1.conciliado).toBe(false);
    expect(s1.pendientesNetoUsd).toBe(300);
    expect(s1.ignoradosNetoUsd).toBe(-50);
    // Tira de saldos reutilizada del módulo existente: 1000 + 800 - 250 = 1550.
    expect(s1.totalCreditosUsd).toBe(800);
    expect(s1.totalDebitosUsd).toBe(250);
    expect(s1.expectedClosingUsd).toBe(1550);
    expect(s1.tiraSaldosDiferenciaUsd).toBe(0);
    expect(s1.tiraSaldosCuadra).toBe(true);
    // Identidad: diferencia = tira + pendientes neto + ignorados neto.
    expect(s1.verificacionDiferenciaUsd).toBe(0);
    expect(s1.kpis).toEqual({ imported: 4, reconciled: 2, pending: 1, reconciledPct: 50 });
    expect(s1.advertencias.some((a) => /diferencia contra el extracto/i.test(a))).toBe(true);
  });

  it("agrupa por cuenta y totaliza sin incluir extractos en moneda distinta de USD", () => {
    const r = calcularConciliacionBancaria(input());
    expect(r.cuentas.map((c) => c.cuenta.id)).toEqual(["a1", "a2"]);
    expect(r.excluidosNoUsd).toHaveLength(1);
    expect(r.excluidosNoUsd[0]).toMatchObject({
      id: "s4",
      cuentaCode: "1.1.1.3",
      currency: "VES",
      closingBalance: 50000,
    });

    expect(r.totales).toMatchObject({
      extractos: 2,
      movimientos: 6,
      conciliados: 3,
      pendientes: 2,
      ignorados: 1,
      creditosUsd: 1800,
      debitosUsd: 350,
      diferenciaContraExtractoUsd: 150,
      tiraDiferenciaUsd: 0,
      conciliadosPct: 50,
    });
    expect(r.totalesConciliado).toBe(false);
    expect(r.totalesTodoConciliado).toBe(false);

    const grupoA2 = r.cuentas.find((c) => c.cuenta.id === "a2")!;
    const s3 = grupoA2.extractos[0];
    expect(s3.saldoConciliadoUsd).toBe(1000);
    expect(s3.diferenciaContraExtractoUsd).toBe(-100);
    expect(s3.verificacionDiferenciaUsd).toBe(0);
    expect(s3.tiraSaldosCuadra).toBe(true);
    expect(s3.advertencias.some((a) => /diferencia contra el extracto/i.test(a))).toBe(true);
    expect(s3.advertencias.some((a) => /marcado como Conciliado/i.test(a))).toBe(true);

    expect(r.extractosSinPeriodo).toBe(1);
    expect(r.advertencias.some((a) => /sin período válido/i.test(a))).toBe(true);
    expect(r.advertencias.some((a) => /moneda distinta de USD/i.test(a))).toBe(true);
  });

  it("compara contra los mismos meses inmediatamente anteriores y no inventa % con base 0", () => {
    const r = calcularConciliacionBancaria(input());
    expect(r.periodo.anteriorDesdeMes).toBe("2026-02");
    expect(r.anterior).toMatchObject({
      extractos: 1,
      movimientos: 1,
      conciliados: 1,
      pendientes: 0,
      ignorados: 0,
      creditosUsd: 100,
      debitosUsd: 0,
      diferenciaContraExtractoUsd: 0,
    });
    expect(r.variaciones.conciliados).toEqual({ delta: 2, pct: 200 });
    expect(r.variaciones.pendientes).toEqual({ delta: 2, pct: null });
    expect(r.variaciones.creditos).toEqual({ delta: 1700, pct: 1700 });
    expect(r.variaciones.diferenciaContraExtracto.pct).toBeNull();

    const grupoA1 = r.cuentas.find((c) => c.cuenta.id === "a1")!;
    // Febrero no está en el período actual, pero sí en el anterior.
    expect(grupoA1.extractos).toHaveLength(1);
    expect(grupoA1.anterior.conciliados).toBe(1);
    expect(grupoA1.actual.conciliados).toBe(2);
  });

  it("filtra por cuenta (id o código) y marca cuenta inexistente sin calcular", () => {
    const porId = calcularConciliacionBancaria(
      input({ filtros: { ...FILTROS_MARZO, cuenta: "a2" } }),
    );
    expect(porId.cuentas.map((c) => c.cuenta.id)).toEqual(["a2"]);
    expect(porId.totales.movimientos).toBe(2);
    expect(porId.cuentaFiltro).toEqual(CUENTAS[1]);

    const porCodigo = calcularConciliacionBancaria(
      input({ filtros: { ...FILTROS_MARZO, cuenta: "1.1.1.1" } }),
    );
    expect(porCodigo.cuentas.map((c) => c.cuenta.id)).toEqual(["a1"]);
    expect(porCodigo.totales.conciliados).toBe(2);

    const inexistente = calcularConciliacionBancaria(
      input({ filtros: { ...FILTROS_MARZO, cuenta: "no-existe" } }),
    );
    expect(inexistente.cuentaFiltradaNoEncontrada).toBe(true);
    expect(inexistente.sinExtractos).toBe(true);
    expect(inexistente.cuentas).toEqual([]);
    expect(inexistente.advertencias[0]).toContain("no existe o no tiene extractos");
  });

  it("muestra estado vacío honesto cuando no hay extractos en el período", () => {
    const r = calcularConciliacionBancaria(
      input({ filtros: { ...FILTROS_MARZO, desde: "2026-06-01", hasta: "2026-06-30" } }),
    );
    expect(r.sinExtractos).toBe(true);
    expect(r.cuentas).toEqual([]);
    expect(r.totales.movimientos).toBe(0);
  });

  it("usa los meses del extracto para filtrar el período", () => {
    const febrero = calcularConciliacionBancaria(
      input({ filtros: { ...FILTROS_MARZO, desde: "2026-02-01", hasta: "2026-02-28" } }),
    );
    expect(febrero.cuentas.map((c) => c.cuenta.id)).toEqual(["a1"]);
    expect(febrero.cuentas[0].extractos.map((e) => e.id)).toEqual(["s2"]);
    expect(febrero.totales.conciliados).toBe(1);
    expect(febrero.totalesConciliado).toBe(true);
    expect(febrero.totalesTodoConciliado).toBe(true);
    expect(febrero.anterior.movimientos).toBe(0);
  });

  it("expone drill-down al movimiento y al asiento vinculado", () => {
    const r = calcularConciliacionBancaria(input());
    const s1 = r.cuentas.find((c) => c.cuenta.id === "a1")!.extractos[0];
    const l1 = s1.movimientos.find((m) => m.id === "l1")!;
    const l3 = s1.movimientos.find((m) => m.id === "l3")!;
    expect(l1.grupo).toBe("conciliado");
    expect(l1.statusLabel).toBe("Conciliado");
    expect(l1.hrefMovimiento).toBe("/studio/contabilidad?tab=conciliacion&extracto=s1");
    expect(l1.hrefAsiento).toContain("/studio/reportes/asiento/e1?volver=");
    expect(l1.matchedEntryCode).toBe("A-2026-001");
    expect(l3.grupo).toBe("pendiente");
    expect(l3.hrefAsiento).toBeNull();
    const manual = s1.movimientos.find((m) => m.id === "l2")!;
    expect(manual.grupo).toBe("conciliado");
    expect(manual.statusLabel).toBe("Manual");
    expect(manual.hrefAsiento).toBeNull();
  });

  it("avisa movimientos matched sin asiento y cuentas ausentes del plan", () => {
    const sinAsiento = calcularConciliacionBancaria(
      input({
        extractos: [
          extracto({
            id: "sx",
            accountId: "a1",
            periodLabel: "2026-03",
            openingBalance: 0,
            closingBalance: 100,
            lines: [linea("lx", "sx", "2026-03-01", "credit", 100, "matched")],
          }),
        ],
      }),
    );
    expect(
      sinAsiento.advertencias.some((a) => /no tienen asiento vinculado/i.test(a)),
    ).toBe(true);

    const cuentaAusente = calcularConciliacionBancaria(
      input({
        cuentas: [],
        extractos: [
          extracto({
            id: "sy",
            accountId: "zz",
            periodLabel: "2026-03",
            closingBalance: 0,
            lines: [],
          }),
        ],
      }),
    );
    expect(cuentaAusente.cuentas[0].cuenta.name).toBe("Cuenta no encontrada");
    expect(cuentaAusente.advertencias.some((a) => /no están en el plan de cuentas/i.test(a))).toBe(true);
  });

  it("degrada con estado honesto si el módulo de conciliación no está disponible", () => {
    const r = calcularConciliacionBancaria(input({ moduloNoDisponible: true }));
    expect(r.moduloNoDisponible).toBe(true);
    expect(r.sinExtractos).toBe(true);
    expect(r.cuentas).toEqual([]);
    expect(r.totalesConciliado).toBe(false);
    expect(r.totalesTodoConciliado).toBe(false);
    expect(r.advertencias[0]).toContain("no está disponible");
  });

  it("diferencias que se compensan entre extractos no dejan el total conciliado", () => {
    const r = calcularConciliacionBancaria(
      input({
        extractos: [
          extracto({
            id: "sc1",
            accountId: "a1",
            periodLabel: "2026-03",
            openingBalance: 0,
            closingBalance: 1100,
            lines: [
              linea("lc1", "sc1", "2026-03-02", "credit", 1000, "matched", {
                matchedEntryId: "e1",
                matchedEntryCode: "A-2026-001",
              }),
              linea("lc2", "sc1", "2026-03-03", "credit", 100, "pending"),
            ],
          }),
          extracto({
            id: "sc2",
            accountId: "a2",
            periodLabel: "2026-03",
            openingBalance: 0,
            closingBalance: 900,
            lines: [
              linea("lc3", "sc2", "2026-03-04", "credit", 1000, "matched", {
                matchedEntryId: "e2",
                matchedEntryCode: "A-2026-002",
              }),
              linea("lc4", "sc2", "2026-03-05", "debit", 100, "pending"),
            ],
          }),
        ],
      }),
    );
    expect(r.cuentas).toHaveLength(2);
    expect(r.cuentas.map((c) => c.extractos[0].diferenciaContraExtractoUsd)).toEqual([100, -100]);
    expect(r.cuentas.every((c) => c.extractos[0].tiraSaldosCuadra)).toBe(true);
    expect(r.cuentas.every((c) => !c.conciliado)).toBe(true);
    expect(r.totales.diferenciaContraExtractoUsd).toBe(0);
    expect(r.totales.extractos).toBe(2);
    expect(r.totalesConciliado).toBe(false);
    expect(r.totalesTodoConciliado).toBe(false);

    const csv = buildConciliacionCsv(r);
    expect(csv.content).toContain("Estado del período,Con extractos sin conciliar");
    expect(csv.content).toContain(
      "Extractos con diferencia o tira descuadrada,2",
    );
    expect(csv.content).toContain("Sin diferencia contra el extracto,No");

    const pdf = buildConciliacionPdf(r);
    const resumen = pdf.secciones[0];
    expect(resumen.filas.find((f) => f[0] === "Estado del período")?.[1]).toBe(
      "Con extractos sin conciliar",
    );
    expect(resumen.filas.find((f) => f[0] === "Sin diferencia contra el extracto")?.[1]).toBe(
      "No",
    );
  });

  it("un extracto con tira de saldos descuadrada no queda conciliado aunque la diferencia neta sea 0", () => {
    const r = calcularConciliacionBancaria(
      input({
        extractos: [
          extracto({
            id: "st1",
            accountId: "a1",
            periodLabel: "2026-03",
            openingBalance: 1000,
            closingBalance: 1500,
            status: "reconciled",
            lines: [
              linea("lt1", "st1", "2026-03-02", "credit", 500, "matched", {
                matchedEntryId: "e1",
                matchedEntryCode: "A-2026-001",
              }),
              linea("lt2", "st1", "2026-03-03", "credit", 100, "pending"),
            ],
          }),
        ],
      }),
    );
    const grupo = r.cuentas[0];
    const s = grupo.extractos[0];
    expect(s.diferenciaContraExtractoUsd).toBe(0);
    expect(s.tiraSaldosDiferenciaUsd).toBe(-100);
    expect(s.tiraSaldosCuadra).toBe(false);
    expect(s.conciliado).toBe(false);
    expect(s.verificacionDiferenciaUsd).toBe(0);
    expect(s.advertencias.some((a) => /la tira de saldos no cuadra/i.test(a))).toBe(true);
    expect(
      s.advertencias.some((a) =>
        /marcado como Conciliado pero .*mantiene la tira de saldos descuadrada/i.test(a),
      ),
    ).toBe(true);
    expect(grupo.conciliado).toBe(false);
    expect(grupo.todoConciliado).toBe(false);
    expect(r.totalesConciliado).toBe(false);
    expect(r.totalesTodoConciliado).toBe(false);
    expect(buildConciliacionCsv(r).content).toContain(
      "Estado del período,Con extractos sin conciliar",
    );
  });

  it("solo extractos no USD deja totales.extractos en 0 y el CSV/PDF en «no aplica»", () => {
    const r = calcularConciliacionBancaria(
      input({
        extractos: EXTRACTOS.filter((e) => e.id === "s4"),
      }),
    );
    expect(r.sinExtractos).toBe(false);
    expect(r.totales.extractos).toBe(0);
    expect(r.totalesConciliado).toBe(false);
    expect(r.totalesTodoConciliado).toBe(false);
    expect(r.excluidosNoUsd).toHaveLength(1);

    const csv = buildConciliacionCsv(r);
    expect(csv.content).toContain("Estado del período,Sin extractos en USD en el período");
    expect(csv.content).toContain(
      "Sin diferencia contra el extracto,No aplica (sin extractos en USD)",
    );
    expect(csv.content).toContain(
      "Sin movimientos pendientes,No aplica (sin extractos en USD)",
    );
    expect(csv.content).not.toContain("Sin diferencia contra el extracto,No\r\n");
    expect(csv.content).not.toContain("Con diferencia contra el extracto");

    const pdf = buildConciliacionPdf(r);
    const resumen = pdf.secciones[0];
    expect(resumen.filas.find((f) => f[0] === "Estado del período")?.[1]).toBe(
      "Sin extractos en USD en el período",
    );
    expect(resumen.filas.find((f) => f[0] === "Sin diferencia contra el extracto")?.[1]).toBe(
      "No aplica (sin extractos en USD)",
    );
    expect(resumen.filas.find((f) => f[0] === "Sin movimientos pendientes")?.[1]).toBe(
      "No aplica (sin extractos en USD)",
    );
  });

  it("sin extractos en el período el CSV/PDF usan el estado honesto", () => {
    const r = calcularConciliacionBancaria(
      input({
        filtros: { ...FILTROS_MARZO, desde: "2026-06-01", hasta: "2026-06-30" },
      }),
    );
    expect(r.sinExtractos).toBe(true);
    expect(r.totales.extractos).toBe(0);
    const csv = buildConciliacionCsv(r);
    expect(csv.content).toContain("Estado del período,Sin extractos en el período");
    expect(csv.content).toContain(
      "Sin diferencia contra el extracto,No aplica (sin extractos en USD)",
    );
    expect(buildConciliacionPdf(r).secciones[0].filas.find((f) => f[0] === "Estado del período")?.[1]).toBe(
      "Sin extractos en el período",
    );
  });

  it("una cuenta sin extractos actuales no queda marcada como conciliada", () => {
    const r = calcularConciliacionBancaria(
      input({
        extractos: EXTRACTOS.filter((e) => e.id === "s2"),
      }),
    );
    const grupo = r.cuentas[0];
    expect(grupo.cuenta.id).toBe("a1");
    expect(grupo.extractos).toEqual([]);
    expect(grupo.anterior.movimientos).toBe(1);
    expect(grupo.conciliado).toBe(false);
    expect(grupo.todoConciliado).toBe(false);
    expect(r.totales.extractos).toBe(0);
    expect(r.totalesConciliado).toBe(false);
  });

  it("convierte la visualización a VES con tasa explícita sin cambiar la base USD", () => {
    const r = calcularConciliacionBancaria(
      input({
        filtros: { ...FILTROS_MARZO, moneda: "VES", tasa: 36.5 },
      }),
    );
    expect(r.totales.diferenciaContraExtractoUsd).toBe(150);
    const csv = buildConciliacionCsv(r);
    // Valores CSV crudos en la moneda elegida: 150 * 36,5 = 5475.
    expect(csv.content).toContain("5475");
  });
});

describe("SDD-0755 · CSV y PDF del reporte de conciliación", () => {
  it("CSV con marca, filtros, avisos, detalle, enlaces y valores numéricos crudos", () => {
    const r = calcularConciliacionBancaria(input());
    const csv = buildConciliacionCsv(r, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toBe(
      "reporte-conciliacion-bancaria-2026-03-01-a-2026-03-31-2026-03-31.csv",
    );
    expect(csv.content.startsWith("DTD Cargo — Reporte de conciliación bancaria")).toBe(true);
    expect(csv.content).toContain("Período,2026-03-01 a 2026-03-31 (extractos 2026-03 a 2026-03)");
    expect(csv.content).toContain("Período anterior,2026-02 a 2026-02");
    expect(csv.content).toContain("Todas las cuentas con extractos");
    expect(csv.content).toContain("Aviso,");
    expect(csv.content).toContain("diferencia contra el extracto");
    expect(csv.content).toContain("Diferencia contra el extracto (USD),150");
    expect(csv.content).toContain("Tira de saldos: diferencia (USD),0");
    expect(csv.content).toContain(
      "1.1.1.1,Banco Operativo USD,2026-03,Banco sintético,Abierto,USD,1000,800,250,1550,1300,250,1550,0,Sí,0,No,2,1,1,50",
    );
    expect(csv.content).toContain("RESUMEN POR CUENTA");
    expect(csv.content).toContain("DETALLE POR EXTRACTO");
    expect(csv.content).toContain("COMPARATIVO CONTRA EL PERÍODO ANTERIOR");
    expect(csv.content).toContain("MOVIMIENTOS DE LOS EXTRACTOS");
    expect(csv.content).toContain("/studio/contabilidad?tab=conciliacion&extracto=s1");
    expect(csv.content).toContain("/studio/reportes/asiento/e1?volver=");
    expect(csv.content).toContain("EXTRACTOS EXCLUIDOS (MONEDA DISTINTA DE USD");
    expect(csv.content).toContain("50000");
  });

  it("CSV neutraliza fórmulas en descripciones de extractos", () => {
    const r = calcularConciliacionBancaria(
      input({
        extractos: [
          extracto({
            id: "sf",
            accountId: "a1",
            periodLabel: "2026-03",
            openingBalance: 0,
            closingBalance: 10,
            lines: [
              linea("lf", "sf", "2026-03-01", "credit", 10, "matched", {
                description: "=SUM(A1:A2)",
              }),
            ],
          }),
        ],
      }),
    );
    const csv = buildConciliacionCsv(r);
    expect(csv.content).toContain("'=SUM(A1:A2)");
  });

  it("PDF con marca, filtros, avisos, secciones y exclusión por moneda", () => {
    const r = calcularConciliacionBancaria(input());
    const pdf = buildConciliacionPdf(r, "2026-03-31");
    expect(pdf.titulo).toBe(TITULO_CONCILIACION);
    expect(pdf.generadoEl).toBe("2026-03-31");
    expect(pdf.filtros.some((f) => f.label === "Período" && f.value.includes("2026-03-01 a 2026-03-31"))).toBe(true);
    expect(pdf.filtros.some((f) => f.label === "Cuenta" && f.value.includes("Todas las cuentas"))).toBe(true);
    const avisosPdf = pdf.avisos ?? [];
    expect(avisosPdf.some((a) => /diferencia contra el extracto/i.test(a))).toBe(true);
    expect(avisosPdf.some((a) => a.includes("Conciliados = matched + manual") || a.includes("bank_statements"))).toBe(true);
    expect(pdf.secciones.map((s) => s.titulo)).toEqual([
      "Resumen de conciliación",
      "Por cuenta y extracto",
      "Comparativo contra el período anterior",
      "Movimientos de los extractos",
      "Extractos excluidos (moneda distinta de USD)",
    ]);
    const resumen = pdf.secciones[0];
    const filaDiff = resumen.filas.find((f) => f[0] === "Diferencia contra el extracto");
    expect(filaDiff?.[1]).toBe(formatearMontoReporte(150, "USD", null));
    const movimientos = pdf.secciones[3];
    expect(movimientos.filas.some((f) => f[8]?.includes("/studio/reportes/asiento/e1?volver="))).toBe(true);
  });
});
