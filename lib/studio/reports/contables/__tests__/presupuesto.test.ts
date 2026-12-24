import { describe, expect, it } from "vitest";
import type { CuentaEstado } from "../estados";
import {
  calcularPresupuestoVsReal,
  mesesDelRango,
  parseFiltrosPresupuesto,
  parsearCsvPresupuesto,
  primerDiaDeMes,
  validarCamposPresupuesto,
  type FiltrosPresupuesto,
  type MovimientoPresupuestoRow,
  type PresupuestoLineaInput,
} from "../presupuesto";
import { buildPresupuestoCsv, buildPresupuestoPdf } from "../export";

const CUENTAS: CuentaEstado[] = [
  { id: "i4", code: "4", name: "Ingresos", type: "I", is_postable: false },
  { id: "i41", code: "4.1", name: "Ingresos flete", type: "I", is_postable: true },
  { id: "c5", code: "5", name: "Costo de ventas", type: "CGS", is_postable: false },
  { id: "c51", code: "5.1", name: "Fletes", type: "CGS", is_postable: true },
  { id: "g6", code: "6", name: "Gastos", type: "G", is_postable: false },
  { id: "g61", code: "6.1", name: "Sueldos", type: "G", is_postable: true },
  { id: "g62", code: "6.2", name: "Renta", type: "G", is_postable: true },
  { id: "g63", code: "6.3", name: "Viáticos", type: "G", is_postable: true },
  { id: "a1", code: "1.1", name: "Caja", type: "A", is_postable: true },
];

const MOVIMIENTOS: MovimientoPresupuestoRow[] = [
  { accountId: "i41", date: "2026-01-10", debit: 0, credit: 1000 },
  { accountId: "i41", date: "2026-02-10", debit: 0, credit: 1500 },
  { accountId: "c51", date: "2026-01-11", debit: 300, credit: 0 },
  { accountId: "g61", date: "2026-01-12", debit: 200, credit: 0 },
  { accountId: "g61", date: "2026-02-12", debit: 250, credit: 0 },
  { accountId: "g63", date: "2026-01-15", debit: 50, credit: 0 },
  // Período anterior (diciembre 2025) para el comparativo.
  { accountId: "i41", date: "2025-12-10", debit: 0, credit: 800 },
  { accountId: "g61", date: "2025-12-12", debit: 180, credit: 0 },
];

const LINEAS: PresupuestoLineaInput[] = [
  {
    accountId: "i41",
    periodMonth: "2026-01-01",
    amount: 1200,
    currency: "USD",
    fxRate: null,
    responsible: "Ana Contadora",
    version: "2026-v1",
    updatedAt: "2026-01-02T10:00:00Z",
  },
  {
    accountId: "c51",
    periodMonth: "2026-01-01",
    amount: 300,
    currency: "USD",
    fxRate: null,
    responsible: "Ana Contadora",
    version: "2026-v1",
    updatedAt: "2026-01-02T10:00:00Z",
  },
  {
    accountId: "g61",
    periodMonth: "2026-01-01",
    amount: 250,
    currency: "USD",
    fxRate: null,
    responsible: "Ana Contadora",
    version: "2026-v1",
    updatedAt: "2026-01-02T10:00:00Z",
  },
  {
    accountId: "g61",
    periodMonth: "2026-02-01",
    amount: 200,
    currency: "USD",
    fxRate: null,
    responsible: "Ana Contadora",
    version: "2026-v1",
    updatedAt: "2026-01-02T10:00:00Z",
  },
  {
    accountId: "g62",
    periodMonth: "2026-01-01",
    amount: 100,
    currency: "VES",
    fxRate: 36.5,
    responsible: "Ana Contadora",
    version: "2026-v1",
    updatedAt: "2026-01-02T10:00:00Z",
  },
];

const FILTROS_ENERO: FiltrosPresupuesto = {
  desde: "2026-01-01",
  hasta: "2026-01-31",
  cuenta: null,
  version: null,
  moneda: "USD",
  tasa: null,
};

describe("SDD-0753 · filtros y meses", () => {
  it("parsea filtros válidos y normaliza tasa con coma", () => {
    const { filtros, errores } = parseFiltrosPresupuesto(
      {
        desde: "2026-01-01",
        hasta: "2026-01-31",
        cuenta: " g6 ",
        version: " 2026-v1 ",
        moneda: "ves",
        tasa: "36,5",
      },
      "2026-01-15",
    );
    expect(errores).toEqual([]);
    expect(filtros).toEqual({
      desde: "2026-01-01",
      hasta: "2026-01-31",
      cuenta: "g6",
      version: "2026-v1",
      moneda: "VES",
      tasa: 36.5,
    });
  });

  it("rechaza fechas inválidas, rango invertido, moneda desconocida y tasa faltante", () => {
    const a = parseFiltrosPresupuesto(
      { desde: "2026-02-30", hasta: "2026-01-01", moneda: "EUR", tasa: "1" },
      "2026-01-15",
    );
    expect(a.errores.join(" ")).toMatch(/desde/);
    expect(a.errores.join(" ")).toMatch(/moneda/);
    const b = parseFiltrosPresupuesto(
      { desde: "2026-02-01", hasta: "2026-01-01", moneda: "VES" },
      "2026-01-15",
    );
    expect(b.errores.join(" ")).toMatch(/posterior/);
    expect(b.errores.join(" ")).toMatch(/tasa explícita/);
  });

  it("enumera meses del rango y detecta meses", () => {
    expect(mesesDelRango({ desde: "2026-11-15", hasta: "2027-02-03" })).toEqual([
      "2026-11-01",
      "2026-12-01",
      "2027-01-01",
      "2027-02-01",
    ]);
    expect(primerDiaDeMes("2026-03")).toBe("2026-03-01");
    expect(primerDiaDeMes("2026-03-01")).toBe("2026-03-01");
    expect(primerDiaDeMes("2026-03-15")).toBeNull();
    expect(primerDiaDeMes("2026-13")).toBeNull();
    expect(primerDiaDeMes("2026-03-1")).toBeNull();
  });
});

describe("SDD-0753 · cálculo de presupuesto vs real", () => {
  it("calcula presupuesto, real, variación, % y cumplimiento por cuenta y mes con jerarquía", () => {
    const r = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(r.sinPresupuesto).toBe(false);
    expect(r.versionSeleccionada).toBe("2026-v1");
    expect(r.responsable).toBe("Ana Contadora");
    expect(r.meses).toEqual(["2026-01-01"]);
    expect(r.advertencias).toEqual([]);

    const i41 = r.filas.find((f) => f.accountId === "i41")!;
    expect(i41.esGrupo).toBe(false);
    expect(i41.presupuestoUsd).toBe(1200);
    expect(i41.realUsd).toBe(1000);
    expect(i41.variacion).toEqual({ delta: -200, pct: -16.67 });
    expect(i41.variacionPct).toBe(-16.67);
    expect(i41.cumplimientoPct).toBe(83.33);
    expect(i41.realAnteriorUsd).toBe(800);
    expect(i41.variacionAnterior.pct).toBe(25);
    expect(i41.meses).toHaveLength(1);
    expect(i41.meses[0]).toMatchObject({
      mes: "2026-01-01",
      presupuestoUsd: 1200,
      realUsd: 1000,
      cumplimientoPct: 83.33,
    });

    const c51 = r.filas.find((f) => f.accountId === "c51")!;
    expect(c51.variacion).toEqual({ delta: 0, pct: 0 });
    expect(c51.cumplimientoPct).toBe(100);

    // Cuenta presupuestada sin movimiento real: real 0, cumplimiento 0 %.
    const g62 = r.filas.find((f) => f.accountId === "g62")!;
    expect(g62.presupuestoUsd).toBe(2.74);
    expect(g62.realUsd).toBe(0);
    expect(g62.cumplimientoPct).toBe(0);

    // Cuenta con real sin presupuesto: no se inventa %, se marca sin presupuesto.
    const g63 = r.filas.find((f) => f.accountId === "g63")!;
    expect(g63.sinPresupuesto).toBe(true);
    expect(g63.presupuestoUsd).toBe(0);
    expect(g63.realUsd).toBe(50);
    expect(g63.variacionPct).toBeNull();
    expect(g63.cumplimientoPct).toBeNull();
    expect(r.cuentasConRealSinPresupuesto).toBe(1);

    // Jerarquía: grupos con rollup y hojas con directo.
    const g6 = r.filas.find((f) => f.accountId === "g6")!;
    expect(g6.esGrupo).toBe(true);
    expect(g6.presupuestoUsd).toBe(252.74);
    expect(g6.realUsd).toBe(250);
    expect(g6.nivel).toBe(0);
    expect(r.filas.map((f) => f.code)).toEqual([
      "4",
      "4.1",
      "5",
      "5.1",
      "6",
      "6.1",
      "6.2",
      "6.3",
    ]);

    // Secciones y totales.
    const ingresos = r.secciones.find((s) => s.tipo === "I")!;
    expect(ingresos).toMatchObject({
      presupuestoUsd: 1200,
      realUsd: 1000,
      variacionPct: -16.67,
      cumplimientoPct: 83.33,
      realAnteriorUsd: 800,
    });
    const gastos = r.secciones.find((s) => s.tipo === "G")!;
    expect(gastos.presupuestoUsd).toBe(252.74);
    expect(gastos.realUsd).toBe(250);
    expect(r.totales.presupuestoUsd).toBe(1752.74);
    expect(r.totales.realUsd).toBe(1550);
    expect(r.totales.variacion.delta).toBe(-202.74);
    expect(r.totales.realAnteriorUsd).toBe(980);
  });

  it("muestra estado vacío honesto cuando no hay presupuesto, sin simular cifras", () => {
    const r = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas: [],
      movimientos: MOVIMIENTOS,
    });
    expect(r.sinPresupuesto).toBe(true);
    expect(r.filas).toEqual([]);
    expect(r.totales.presupuestoUsd).toBe(0);
    expect(r.totales.realUsd).toBe(0);
    expect(r.cuentasConRealSinPresupuesto).toBe(4); // i41, c51, g61 y g63 (hojas con real)
    expect(r.advertencias.join(" ")).toMatch(/No hay presupuesto cargado/);
    expect(r.advertencias.join(" ")).toMatch(/No se muestra presupuesto estimado ni derivado/);
  });

  it("marca migración pendiente con estado vacío honesto", () => {
    const r = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas: [],
      movimientos: [],
      migracionPendiente: true,
    });
    expect(r.sinPresupuesto).toBe(true);
    expect(r.migracionPendiente).toBe(true);
    expect(r.advertencias.join(" ")).toMatch(/migración 0605 pendiente/);
  });

  it("excluye líneas sin tasa convertible y avisa en voz alta", () => {
    const lineas: PresupuestoLineaInput[] = [
      ...LINEAS,
      {
        accountId: "g63",
        periodMonth: "2026-01-01",
        amount: 500,
        currency: "VES",
        fxRate: null,
        responsible: "Ana Contadora",
        version: "2026-v1",
      },
    ];
    const r = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas,
      movimientos: MOVIMIENTOS,
    });
    expect(r.sinTasa).toBe(1);
    expect(r.totales.presupuestoUsd).toBe(1752.74);
    expect(r.advertencias.join(" ")).toMatch(/sin moneda\/tasa convertible|no tienen moneda\/tasa convertible/);
    const g63 = r.filas.find((f) => f.accountId === "g63")!;
    expect(g63.sinPresupuesto).toBe(true);
  });

  it("filtra por cuenta incluyendo sus hijas y rechaza una cuenta inexistente", () => {
    const r = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, cuenta: "6" },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(r.filas.map((f) => f.code)).toEqual(["6", "6.1", "6.2", "6.3"]);
    expect(r.totales.presupuestoUsd).toBe(252.74);
    expect(r.totales.realUsd).toBe(250);

    const hoja = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, cuenta: "6.1" },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(hoja.filas.map((f) => f.code)).toEqual(["6.1"]);

    const mala = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, cuenta: "no-existe" },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(mala.cuentaFiltradaNoEncontrada).toBe(true);
    expect(mala.filas).toEqual([]);
    expect(mala.advertencias.join(" ")).toMatch(/no existe o no es una cuenta de resultado/);

    const activo = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, cuenta: "1.1" },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(activo.cuentaFiltradaNoEncontrada).toBe(true);
  });

  it("elige la versión más reciente y respeta la versión filtrada", () => {
    const lineas: PresupuestoLineaInput[] = [
      ...LINEAS,
      {
        accountId: "g61",
        periodMonth: "2026-01-01",
        amount: 300,
        currency: "USD",
        fxRate: null,
        responsible: "Luis Finanzas",
        version: "2026-v2",
        updatedAt: "2026-02-01T10:00:00Z",
      },
    ];
    const reciente = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas,
      movimientos: MOVIMIENTOS,
    });
    expect(reciente.versionSeleccionada).toBe("2026-v2");
    expect(reciente.responsable).toBe("Luis Finanzas");
    expect(reciente.versionesDisponibles.map((v) => v.version)).toEqual(["2026-v2", "2026-v1"]);
    expect(reciente.filas.find((f) => f.accountId === "g61")!.presupuestoUsd).toBe(300);
    // En la versión 2026-v2 no hay presupuesto de ingresos ni costos: aparecen sin presupuesto.
    expect(reciente.filas.find((f) => f.accountId === "i41")!.sinPresupuesto).toBe(true);
    expect(reciente.filas.find((f) => f.accountId === "i41")!.cumplimientoPct).toBeNull();

    const filtrada = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, version: "2026-v1" },
      cuentas: CUENTAS,
      lineas,
      movimientos: MOVIMIENTOS,
    });
    expect(filtrada.versionSeleccionada).toBe("2026-v1");
    expect(filtrada.filas.find((f) => f.accountId === "g61")!.presupuestoUsd).toBe(250);
  });

  it("compara contra el período anterior de igual duración y suma meses", () => {
    const r = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, desde: "2026-01-01", hasta: "2026-02-28" },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(r.meses).toEqual(["2026-01-01", "2026-02-01"]);
    expect(r.rangoAnterior).toEqual({ desde: "2025-11-03", hasta: "2025-12-31" });
    const g61 = r.filas.find((f) => f.accountId === "g61")!;
    expect(g61.presupuestoUsd).toBe(450);
    expect(g61.realUsd).toBe(450);
    expect(g61.meses.map((m) => m.presupuestoUsd)).toEqual([250, 200]);
    expect(g61.meses.map((m) => m.realUsd)).toEqual([200, 250]);
    expect(g61.realAnteriorUsd).toBe(180);
  });

  it("avisa cuando el rango no cubre meses completos", () => {
    const r = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, hasta: "2026-01-15" },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(r.advertencias.join(" ")).toMatch(/no cubre meses completos/);
    const i41 = r.filas.find((f) => f.accountId === "i41")!;
    expect(i41.presupuestoUsd).toBe(1200);
    expect(i41.realUsd).toBe(1000);
  });

  it("convierte a la moneda de visualización con tasa explícita sin perder los USD", () => {
    const r = calcularPresupuestoVsReal({
      filtros: { ...FILTROS_ENERO, moneda: "VES", tasa: 36.5 },
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    expect(r.totales.presupuestoUsd).toBe(1752.74);
    const csv = buildPresupuestoCsv(r, new Date("2026-01-31T12:00:00Z"));
    expect(csv.filename).toBe("reporte-presupuesto-vs-real-2026-01-31.csv");
    expect(csv.content).toContain("DTD Cargo — Presupuesto vs real");
    expect(csv.content).toContain("36.5 VES por 1 USD");
    expect(csv.content).toContain("4.1");
    expect(csv.content).toContain("DETALLE POR CUENTA Y MES");
    // 1200 USD * 36.5 = 43800 en la moneda de visualización.
    expect(csv.content).toContain("43800");
    const pdf = buildPresupuestoPdf(r, "2026-01-31");
    expect(pdf.titulo).toBe("Presupuesto vs real");
    expect(pdf.filtros.some((f) => f.label === "Moneda" && f.value.includes("VES"))).toBe(true);
    expect(pdf.secciones.map((s) => s.titulo)).toContain("Resumen por sección (VES)");
    expect(pdf.secciones.some((s) => s.titulo.startsWith("Detalle por cuenta y mes"))).toBe(true);
    expect(pdf.secciones[1].filas.some((fila) => fila.some((celda) => celda.includes("Bs.")))).toBe(true);
  });

  it("CSV y PDF del estado vacío son honestos y no simulan presupuesto", () => {
    const r = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas: [],
      movimientos: MOVIMIENTOS,
    });
    const csv = buildPresupuestoCsv(r, new Date("2026-01-31T12:00:00Z"));
    expect(csv.content).toContain("No hay presupuesto cargado");
    const pdf = buildPresupuestoPdf(r, "2026-01-31");
    expect(pdf.secciones).toHaveLength(1);
    expect(pdf.secciones[0].titulo).toBe("Sin presupuesto cargado");
    expect(pdf.avisos?.join(" ")).toMatch(/No hay presupuesto cargado/);
  });

  it("CSV usa porcentajes vacíos cuando la base es 0 y PDF muestra «—»", () => {
    const r = calcularPresupuestoVsReal({
      filtros: FILTROS_ENERO,
      cuentas: CUENTAS,
      lineas: LINEAS,
      movimientos: MOVIMIENTOS,
    });
    const g63 = r.filas.find((f) => f.accountId === "g63")!;
    expect(g63.cumplimientoPct).toBeNull();
    const csv = buildPresupuestoCsv(r, new Date("2026-01-31T12:00:00Z"));
    const lineaG63 = csv.content
      .split("\r\n")
      .find((l) => l.startsWith("6.3,"));
    expect(lineaG63).toBeDefined();
    expect(lineaG63).toContain("Sí");
    const pdf = buildPresupuestoPdf(r, "2026-01-31");
    const seccionCuentas = pdf.secciones.find((s) => s.titulo.startsWith("Por cuenta"));
    const filaG63 = seccionCuentas?.filas.find((f) => f[0].includes("6.3"));
    expect(filaG63).toBeDefined();
    expect(filaG63!.some((celda) => celda === "—")).toBe(true);
  });
});

describe("SDD-0753 · validación y CSV de captura", () => {
  const cuentas = CUENTAS.filter((c) => c.type !== "A").map((c) => ({ id: c.id, code: c.code }));

  it("valida una línea y resuelve la cuenta por código", () => {
    const ok = validarCamposPresupuesto(
      {
        cuenta: "6.1",
        mes: "2026-03",
        monto: "1250,50",
        moneda: "USD",
        tasa: "",
        responsable: " Ana ",
        version: " 2026-v1 ",
      },
      cuentas,
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.fila).toMatchObject({
        accountId: "g61",
        cuentaCodigo: "6.1",
        periodMonth: "2026-03-01",
        amount: 1250.5,
        currency: "USD",
        fxRate: null,
        responsible: "Ana",
        version: "2026-v1",
      });
    }
    const ves = validarCamposPresupuesto(
      {
        cuenta: "4.1",
        mes: "2026-03-01",
        monto: "3650",
        moneda: "veS",
        tasa: "36,5",
        responsable: "Ana",
        version: "v1",
      },
      cuentas,
    );
    expect(ves.ok).toBe(true);
    if (ves.ok) expect(ves.fila.fxRate).toBe(36.5);

    expect(
      validarCamposPresupuesto(
        { cuenta: "1.1", mes: "2026-03", monto: "10", moneda: "USD", tasa: "", responsable: "A", version: "v" },
        cuentas,
      ).ok,
    ).toBe(false);
    expect(
      validarCamposPresupuesto(
        { cuenta: "6.1", mes: "2026-03", monto: "-1", moneda: "USD", tasa: "", responsable: "A", version: "v" },
        cuentas,
      ).ok,
    ).toBe(false);
    expect(
      validarCamposPresupuesto(
        { cuenta: "6.1", mes: "2026-03", monto: "10", moneda: "USD", tasa: "36", responsable: "A", version: "v" },
        cuentas,
      ).ok,
    ).toBe(false);
    expect(
      validarCamposPresupuesto(
        { cuenta: "6.1", mes: "2026-03", monto: "10", moneda: "VES", tasa: "", responsable: "A", version: "v" },
        cuentas,
      ).ok,
    ).toBe(false);
    expect(
      validarCamposPresupuesto(
        { cuenta: "6.1", mes: "2026-03", monto: "10", moneda: "USD", tasa: "", responsable: "", version: "v" },
        cuentas,
      ).ok,
    ).toBe(false);
  });

  it("parsea CSV válido con encabezado, comillas y moneda extranjera", () => {
    const texto = [
      "cuenta,mes,monto,moneda,tasa,responsable,version",
      '6.1,2026-01,1200.00,USD,,"Ana, Contadora",2026-v1',
      "4.1,2026-01-01,3650,VES,36.5,Ana,2026-v1",
      "5.1,2026-02,300,USD,,Ana,2026-v1",
    ].join("\r\n");
    const r = parsearCsvPresupuesto(texto, cuentas);
    expect(r.errores).toEqual([]);
    expect(r.filas).toHaveLength(3);
    expect(r.filas[0]).toMatchObject({
      accountId: "g61",
      responsible: "Ana, Contadora",
      periodMonth: "2026-01-01",
    });
    expect(r.filas[1].fxRate).toBe(36.5);
  });

  it("si hay errores en el CSV no devuelve ninguna fila y lista cada línea", () => {
    const encabezado = "cuenta,mes,monto,moneda,tasa,responsable,version";
    const malEncabezado = parsearCsvPresupuesto("cuenta,mes,monto\nx,y,z", cuentas);
    expect(malEncabezado.filas).toEqual([]);
    expect(malEncabezado.errores[0].mensaje).toMatch(/encabezado/);
    expect(parsearCsvPresupuesto("", cuentas).errores.map((e) => e.mensaje).join(" ")).toMatch(/encabezado/);

    const conErrores = parsearCsvPresupuesto(
      [
        encabezado,
        "9.9,2026-01,100,USD,,Ana,v1",
        "6.1,2026-13,100,USD,,Ana,v1",
        "6.1,2026-01,abc,USD,,Ana,v1",
        "6.1,2026-01,100,VES,,Ana,v1",
        "6.1,2026-01,100,USD,36,Ana,v1",
        "6.1,2026-01,100,USD,,Ana,v1",
        "6.1,2026-01,200,USD,,Ana,v1",
      ].join("\n"),
      cuentas,
    );
    expect(conErrores.filas).toEqual([]);
    expect(conErrores.errores).toHaveLength(6);
    expect(conErrores.errores.map((e) => e.linea)).toEqual([2, 3, 4, 5, 6, 8]);
    expect(conErrores.errores.map((e) => e.mensaje).join(" ")).toMatch(/duplicada/);
  });

  it("exige al menos una fila de datos", () => {
    const r = parsearCsvPresupuesto("cuenta,mes,monto,moneda,tasa,responsable,version", cuentas);
    expect(r.filas).toEqual([]);
    expect(r.errores[0].mensaje).toMatch(/no tiene filas/);
  });
});
