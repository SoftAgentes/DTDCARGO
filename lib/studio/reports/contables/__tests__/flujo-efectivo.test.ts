import { describe, expect, it } from "vitest";
import type { AcctType } from "@/lib/studio/account-types";
import {
  calcularFlujoCajaDirecto,
  type AsientoFlujo,
  type CuentaFlujo,
  type FiltrosFlujo,
} from "../flujo";
import {
  calcularEstadoFlujosEfectivo,
  clasificarCuentaContraparte,
  hrefPdfEstadoFlujos,
  NOTA_BASE_ESTADO_FLUJOS,
  queryEstadoFlujos,
  SECCION_ETIQUETA,
  TITULO_ESTADO_FLUJOS,
  type CuentaClasificable,
} from "../flujo-efectivo";
import { buildEstadoFlujosCsv, buildEstadoFlujosPdf } from "../export";

function cuenta(
  id: string,
  code: string,
  name: string,
  type: AcctType,
  over: Partial<CuentaClasificable> = {},
): CuentaClasificable {
  return {
    id,
    code,
    name,
    type,
    qbo_type: null,
    subtype: null,
    is_postable: true,
    ...over,
  };
}

const CUENTAS: CuentaClasificable[] = [
  cuenta("a1111", "1.1.1.1", "Caja chica", "A", { subtype: "banco_caja" }),
  cuenta("a1112", "1.1.1.2", "Banco cuenta corriente", "A", {
    qbo_type: "Bank",
    subtype: "banco_caja",
  }),
  cuenta("a1113", "1.1.1.3", "Banco USD (USDT)", "A", { subtype: "banco_caja" }),
  cuenta("a112", "1.1.2", "Cuentas por cobrar clientes", "A", {
    qbo_type: "Accounts receivable (A/R)",
    subtype: "cuentas_cobrar",
  }),
  cuenta("a121", "1.2.1", "Flota - vehículos / camiones", "A", {
    qbo_type: "Fixed Assets",
    subtype: "activo_fijo",
  }),
  cuenta("a19", "1.9", "Activo sin regla", "A"),
  cuenta("p211", "2.1.1", "Cuentas por pagar proveedores", "P", {
    qbo_type: "Accounts payable (A/P)",
    subtype: "cuentas_pagar",
  }),
  cuenta("p222", "2.2.2", "Préstamos bancarios largo plazo", "P", {
    qbo_type: "Long Term Liabilities",
    subtype: "pasivo_largo",
  }),
  cuenta("pt32", "3.2", "Aportes del propietario", "PT", {
    qbo_type: "Equity",
    subtype: "aportes",
  }),
  cuenta("i45", "4.5", "Otros ingresos por servicios", "I", {
    qbo_type: "Income",
    subtype: "otros_ingresos",
  }),
  cuenta("g61", "6.1", "Combustible y lubricantes de flota propia", "G", {
    qbo_type: "Expenses",
  }),
  cuenta("g610", "6.10", "Comisiones bancarias y de procesador", "G", {
    qbo_type: "Expenses",
    subtype: "comisiones_banco",
  }),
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
  // Saldos iniciales antes del período anterior (2026-02-19 a 2026-02-28).
  asiento("e0", "2026-01-15", [
    ["a1112", 1000, 0],
    ["i45", 0, 1000],
  ]),
  asiento("e0b", "2026-01-20", [
    ["a1111", 400, 0],
    ["i45", 0, 400],
  ]),
  // Período anterior: operación 300 − 100; inversión −50; financiamiento +200;
  // transferencia 80 neteada (sin sección).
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
    "2026-02-21",
    [
      ["g61", 100, 0],
      ["a1112", 0, 100],
    ],
    { source: "expense", contraparte: "Proveedor Previo" },
  ),
  asiento("ep3", "2026-02-22", [
    ["a121", 50, 0],
    ["a1112", 0, 50],
  ]),
  asiento("ep4", "2026-02-23", [
    ["a1112", 200, 0],
    ["p222", 0, 200],
  ]),
  asiento("ep5", "2026-02-24", [
    ["a1111", 80, 0],
    ["a1112", 0, 80],
  ]),
  // Período actual: 2026-03-01 a 2026-03-10.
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
      origenes: [{ label: "Orden de pago OP-100", href: "/studio/tesoreria?tab=orders&orden=OP-100" }],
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
    ["g610", 5, 0],
    ["a1112", 0, 5],
  ]),
  asiento("e5", "2026-03-08", [
    ["a1111", 100, 0],
    ["i45", 0, 100],
  ]),
  // Inversión: compra de activo fijo.
  asiento("e6", "2026-03-09", [
    ["a121", 300, 0],
    ["a1112", 0, 300],
  ]),
  // Financiamiento: préstamo, aporte y retiro del propietario.
  asiento("e7", "2026-03-09", [
    ["a1112", 400, 0],
    ["p222", 0, 400],
  ]),
  asiento("e8", "2026-03-09", [
    ["a1112", 150, 0],
    ["pt32", 0, 150],
  ]),
  asiento("e9", "2026-03-09", [
    ["pt32", 60, 0],
    ["a1112", 0, 60],
  ]),
  // Transferencia entre cuentas propias: neteada y fuera de las secciones.
  asiento("e10", "2026-03-09", [
    ["a1112", 300, 0],
    ["a1111", 0, 300],
  ]),
  // Transferencia con comisión: solo la comisión es salida de operación.
  asiento("e11", "2026-03-09", [
    ["a1112", 100, 0],
    ["g610", 5, 0],
    ["a1111", 0, 105],
  ]),
  // Efectivo fuera de banco (USDT): entra porque usa una cuenta de efectivo.
  asiento("e12", "2026-03-09", [
    ["a1113", 70, 0],
    ["i45", 0, 70],
  ]),
  // No clasificada 1: cuenta de activo sin regla de sección.
  asiento("e13", "2026-03-10", [
    ["a1111", 25, 0],
    ["a19", 0, 25],
  ]),
  // No clasificada 2: cuenta contraparte ausente del plan.
  asiento("e14", "2026-03-10", [
    ["a1111", 12, 0],
    ["ghost", 0, 12],
  ]),
  // Asiento mixto: 80 operación + 20 financiamiento repartidos en proporción.
  asiento("e15", "2026-03-10", [
    ["a1112", 100, 0],
    ["i45", 0, 80],
    ["p222", 0, 20],
  ]),
  // Excluidos: borrador, anulado, borrado y futuro.
  asiento("e-borrador", "2026-03-09", [["a1112", 999, 0], ["i45", 0, 999]], {
    estado: "borrador",
  }),
  asiento("e-anulado", "2026-03-09", [["a1112", 888, 0], ["i45", 0, 888]], {
    estado: "anulado",
  }),
  asiento("e-borrado", "2026-03-09", [["a1112", 777, 0], ["i45", 0, 777]], {
    deletedAt: "2026-03-09T12:00:00Z",
  }),
  asiento("e-futuro", "2026-03-11", [["a1112", 60, 0], ["i45", 0, 60]]),
];

const FILTROS: FiltrosFlujo = {
  desde: "2026-03-01",
  hasta: "2026-03-10",
  cuenta: null,
  moneda: "USD",
  tasa: null,
};

const SALDOS_BALANCE = { alDiaAnteriorUsd: 1750, alHastaUsd: 2487 };

function calcular(
  over: Partial<Parameters<typeof calcularEstadoFlujosEfectivo>[0]> = {},
) {
  return calcularEstadoFlujosEfectivo({
    filtros: FILTROS,
    cuentas: CUENTAS,
    asientos: ASIENTOS,
    saldosBalance: SALDOS_BALANCE,
    ...over,
  });
}

describe("SDD-0752 · clasificación de cuentas contraparte", () => {
  it("clasifica operación, inversión, financiamiento y no clasificada con regla documentada", () => {
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "i45"))).toMatchObject({
      seccion: "operacion",
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "g610"))).toMatchObject({
      seccion: "operacion",
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "a112"))).toMatchObject({
      seccion: "operacion",
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "p211"))).toMatchObject({
      seccion: "operacion",
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "a121"))).toMatchObject({
      seccion: "inversion",
      regla: expect.stringMatching(/activo fijo/i),
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "p222"))).toMatchObject({
      seccion: "financiamiento",
      regla: expect.stringMatching(/pasivo no corriente/i),
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "pt32"))).toMatchObject({
      seccion: "financiamiento",
      regla: expect.stringMatching(/Patrimonio/i),
    });
    expect(clasificarCuentaContraparte(CUENTAS.find((c) => c.id === "a19"))).toMatchObject({
      seccion: "no_clasificada",
      regla: expect.stringMatching(/sin regla/i),
    });
    expect(clasificarCuentaContraparte(null)).toEqual({
      seccion: "no_clasificada",
      regla: "sin cuenta contraparte",
    });
    // Reglas por señal alternativa: subtipo, qbo_type y prefijo de código.
    expect(
      clasificarCuentaContraparte(
        cuenta("x1", "9.9", "Activo fijo por subtipo", "A", { subtype: "activo_fijo" }),
      ).seccion,
    ).toBe("inversion");
    expect(
      clasificarCuentaContraparte(
        cuenta("x2", "9.9", "Préstamo por qbo", "P", { qbo_type: "Long Term Liabilities" }),
      ).seccion,
    ).toBe("financiamiento");
    expect(
      clasificarCuentaContraparte(cuenta("x3", "2.2.9", "Préstamo por código", "P")).seccion,
    ).toBe("financiamiento");
    expect(
      clasificarCuentaContraparte(cuenta("x4", "2.9", "Pasivo sin regla", "P")).seccion,
    ).toBe("no_clasificada");
  });

  it("genera query y enlace PDF propios del reporte de 3 secciones", () => {
    const f: FiltrosFlujo = {
      desde: "2026-03-01",
      hasta: "2026-03-10",
      cuenta: "a1111",
      moneda: "VES",
      tasa: 40,
    };
    expect(queryEstadoFlujos(f)).toBe(
      "desde=2026-03-01&hasta=2026-03-10&cuenta=a1111&moneda=VES&tasa=40",
    );
    expect(hrefPdfEstadoFlujos(f)).toBe(
      "/studio/reportes/estado-flujos-efectivo/pdf?desde=2026-03-01&hasta=2026-03-10&cuenta=a1111&moneda=VES&tasa=40",
    );
  });
});

describe("SDD-0752 · estado de flujos de efectivo de 3 secciones", () => {
  it("clasifica operación, inversión y financiamiento y conserva la base del flujo directo", () => {
    const r = calcular();
    const directo = calcularFlujoCajaDirecto({
      filtros: FILTROS,
      cuentas: CUENTAS as CuentaFlujo[],
      asientos: ASIENTOS,
      saldosBalance: SALDOS_BALANCE,
    });

    expect(r.titulo).toBe(TITULO_ESTADO_FLUJOS);
    expect(r.titulo).toBe("Estado de flujos de efectivo (3 secciones)");
    expect(r.titulo).not.toBe(directo.titulo);
    expect(r.rango).toEqual({ desde: "2026-03-01", hasta: "2026-03-10" });
    expect(r.rangoAnterior).toEqual({ desde: "2026-02-19", hasta: "2026-02-28" });

    expect(r.saldoInicialUsd).toBe(1750);
    expect(r.saldoFinalUsd).toBe(2487);
    expect(r.cambioNetoUsd).toBe(737);
    expect(r.entradasUsd).toBe(directo.entradasUsd);
    expect(r.salidasUsd).toBe(directo.salidasUsd);
    expect(r.verificacion.cuadra).toBe(true);

    const porSeccion = Object.fromEntries(r.secciones.map((s) => [s.seccion, s]));
    expect(porSeccion.operacion).toMatchObject({
      etiqueta: SECCION_ETIQUETA.operacion,
      netoUsd: 490,
      entradasUsd: 750,
      salidasUsd: 260,
    });
    expect(porSeccion.inversion).toMatchObject({
      etiqueta: SECCION_ETIQUETA.inversion,
      netoUsd: -300,
      entradasUsd: 0,
      salidasUsd: 300,
    });
    expect(porSeccion.financiamiento).toMatchObject({
      etiqueta: SECCION_ETIQUETA.financiamiento,
      netoUsd: 510,
      entradasUsd: 570,
      salidasUsd: 60,
    });
    expect(porSeccion.no_clasificada).toMatchObject({
      etiqueta: SECCION_ETIQUETA.no_clasificada,
      netoUsd: 37,
      entradasUsd: 37,
      salidasUsd: 0,
    });
    expect(r.operacionUsd).toBe(490);
    expect(r.inversionUsd).toBe(-300);
    expect(r.financiamientoUsd).toBe(510);
    expect(r.noClasificadasUsd).toBe(37);
    expect(r.sumaTresSeccionesUsd).toBe(700);

    // Las filas de cada sección suman exactamente su total.
    for (const s of r.secciones) {
      expect(s.filas.reduce((acc, f) => acc + Math.round(f.entradasUsd * 100), 0)).toBe(
        Math.round(s.entradasUsd * 100),
      );
      expect(s.filas.reduce((acc, f) => acc + Math.round(f.salidasUsd * 100), 0)).toBe(
        Math.round(s.salidasUsd * 100),
      );
    }

    // El asiento mixto se reparte 80 operación / 20 financiamiento.
    const mixto = r.movimientos.find((m) => m.entryId === "e15")!;
    expect(mixto.esMixta).toBe(true);
    expect(mixto.seccionPrincipal).toBe("operacion");
    expect(mixto.asignaciones.map((a) => [a.seccion, a.netoUsd])).toEqual([
      ["operacion", 80],
      ["financiamiento", 20],
    ]);

    // Efectivo fuera de banco (USDT) incluido como operación al usar cuenta de efectivo.
    const usdt = r.movimientos.find((m) => m.entryId === "e12")!;
    expect(usdt).toMatchObject({
      cuentaCode: "1.1.1.3",
      seccionPrincipal: "operacion",
      entradaUsd: 70,
    });
  });

  it("suma de las tres secciones = cambio neto cuando todo está clasificado", () => {
    // Mismo escenario sin los dos asientos no clasificados (e13 y e14).
    const asientos = ASIENTOS.filter((a) => a.id !== "e13" && a.id !== "e14");
    const r = calcularEstadoFlujosEfectivo({
      filtros: FILTROS,
      cuentas: CUENTAS,
      asientos,
      saldosBalance: { alDiaAnteriorUsd: 1750, alHastaUsd: 2487 - 37 },
    });
    expect(r.cuadre.clasificacionCompleta).toBe(true);
    expect(r.cuadre.partidasNoClasificadasUsd).toBe(0);
    expect(r.sumaTresSeccionesUsd).toBe(700);
    expect(r.cambioNetoUsd).toBe(700);
    expect(r.cuadre.diferenciaClasificacionUsd).toBe(0);
    expect(r.cuadre.diferenciaTresSeccionesCambioNetoUsd).toBe(0);
    expect(r.cuadre.sumaTresSeccionesIgualCambioNeto).toBe(true);
    expect(r.cuadre.cuadra).toBe(true);
    expect(r.conciliacion).toMatchObject({
      cambioNetoBalanceUsd: 700,
      cambioNetoFlujoUsd: 700,
      sumaTresSeccionesUsd: 700,
      diferenciaUsd: 0,
      diferenciaTresSeccionesBalanceUsd: 0,
      conciliado: true,
      conciliadoTresSecciones: true,
    });
    expect(r.advertencias.some((a) => /no coincide/i.test(a))).toBe(false);
  });

  it("muestra las partidas no clasificadas en su sección y avisa la diferencia en voz alta", () => {
    const r = calcular();
    const noClas = r.secciones.find((s) => s.seccion === "no_clasificada")!;
    expect(noClas.filas).toHaveLength(2);
    expect(noClas.filas.map((f) => [f.name, f.regla])).toEqual([
      ["Activo sin regla", "cuenta de activo sin regla de sección"],
      ["Cuenta desconocida (ghost)", "cuenta contraparte no encontrada en el plan"],
    ]);
    expect(noClas.filas.reduce((s, f) => s + f.netoUsd, 0)).toBe(37);

    expect(r.cuadre.clasificacionCompleta).toBe(false);
    expect(r.cuadre.partidasNoClasificadasUsd).toBe(37);
    expect(r.cuadre.sumaTresSeccionesUsd).toBe(700);
    expect(r.cuadre.cambioNetoUsd).toBe(737);
    expect(r.cuadre.diferenciaTresSeccionesCambioNetoUsd).toBe(-37);
    expect(r.cuadre.diferenciaClasificacionUsd).toBe(0);
    expect(r.cuadre.sumaTresSeccionesIgualCambioNeto).toBe(false);
    expect(r.cuadre.cuadra).toBe(true);

    const avisoNoClas = r.advertencias.find((a) => /partidas no clasificadas/i.test(a));
    expect(avisoNoClas).toBeDefined();
    expect(avisoNoClas).toMatch(/2 movimiento/i);
    expect(avisoNoClas).toMatch(/37[,.]00/);
    const avisoDif = r.advertencias.find((a) => /suma de las tres secciones/i.test(a));
    expect(avisoDif).toBeDefined();
    expect(avisoDif).toMatch(/37[,.]00/);
    // La conciliación del cambio neto contra el Balance sí cuadra; la de tres
    // secciones queda en no por las partidas no clasificadas, visible.
    expect(r.conciliacion).toMatchObject({
      cambioNetoFlujoUsd: 737,
      cambioNetoBalanceUsd: 737,
      sumaTresSeccionesUsd: 700,
      partidasNoClasificadasUsd: 37,
      transferenciasNetasUsd: 0,
      diferenciaUsd: 0,
      diferenciaTresSeccionesBalanceUsd: -37,
      conciliado: true,
      conciliadoTresSecciones: false,
    });
    expect(r.advertencias.some((a) => /diferencia de saldos de efectivo del Balance/i.test(a))).toBe(
      true,
    );
  });

  it("netear transferencias entre cuentas propias y comisiones como en el flujo directo", () => {
    const r = calcular();
    const transferencia = r.movimientos.filter((m) => m.entryId === "e10");
    expect(transferencia).toHaveLength(2);
    expect(
      transferencia.every((m) => m.seccionPrincipal === "transferencia"),
    ).toBe(true);
    expect(
      transferencia.find((m) => m.cuentaCode === "1.1.1.2"),
    ).toMatchObject({ transferenciaEntradaUsd: 300, entradaUsd: 0 });
    expect(
      transferencia.find((m) => m.cuentaCode === "1.1.1.1"),
    ).toMatchObject({ transferenciaSalidaUsd: 300, salidaUsd: 0 });

    // Transferencia con comisión: el banco recibe 100 de transferencia y la
    // caja paga 100 de transferencia + 5 de comisión (operación).
    const mixta = r.movimientos.filter((m) => m.entryId === "e11");
    const banco = mixta.find((m) => m.cuentaCode === "1.1.1.2")!;
    const caja = mixta.find((m) => m.cuentaCode === "1.1.1.1")!;
    expect(banco.seccionPrincipal).toBe("transferencia");
    expect(banco.transferenciaEntradaUsd).toBe(100);
    expect(caja.seccionPrincipal).toBe("operacion");
    expect(caja).toMatchObject({
      salidaUsd: 5,
      transferenciaSalidaUsd: 100,
    });
    expect(r.operacionUsd).toBe(490);
    expect(r.cuadre.transferenciasNetasUsd).toBe(0);
    expect(r.conciliacion?.transferenciasNetasUsd).toBe(0);
  });

  it("con filtro de una cuenta mantiene transferencias netas fuera de secciones y cuadra el cambio neto", () => {
    const r = calcular({
      filtros: { ...FILTROS, cuenta: "1.1.1.1" },
      saldosBalance: { alDiaAnteriorUsd: 480, alHastaUsd: 162 },
    });
    const porSeccion = Object.fromEntries(r.secciones.map((s) => [s.seccion, s]));
    expect(r.cuentaFiltro).toMatchObject({ code: "1.1.1.1", name: "Caja chica" });
    expect(porSeccion.operacion.netoUsd).toBe(45);
    expect(porSeccion.no_clasificada.netoUsd).toBe(37);
    expect(r.sumaTresSeccionesUsd).toBe(45);
    expect(r.cambioNetoUsd).toBe(-318);
    expect(r.cuadre.transferenciasNetasUsd).toBe(-400);
    expect(r.cuadre.diferenciaTresSeccionesCambioNetoUsd).toBe(363);
    expect(r.cuadre.sumaTresSeccionesIgualCambioNeto).toBe(false);
    expect(r.cuadre.cuadra).toBe(true);
    expect(r.advertencias.some((a) => /transferencias entre cuentas propias/i.test(a))).toBe(true);
    expect(r.conciliacion).toMatchObject({
      cambioNetoBalanceUsd: -318,
      cambioNetoFlujoUsd: -318,
      conciliado: true,
      conciliadoTresSecciones: false,
    });
  });

  it("concilia contra el Balance y muestra la diferencia en voz alta si no cuadra", () => {
    const roto = calcular({ saldosBalance: { alDiaAnteriorUsd: 1750, alHastaUsd: 2499.34 } });
    expect(roto.conciliacion).toMatchObject({
      cambioNetoBalanceUsd: 749.34,
      cambioNetoFlujoUsd: 737,
      diferenciaUsd: -12.34,
      conciliado: false,
    });
    const aviso = roto.advertencias.find((a) => /no concilia/i.test(a));
    expect(aviso).toBeDefined();
    expect(aviso).toMatch(/12[,.]34/);
  });

  it("compara contra el período anterior por sección y en el total", () => {
    const r = calcular();
    const porSeccion = Object.fromEntries(r.secciones.map((s) => [s.seccion, s]));
    expect(porSeccion.operacion.anterior).toEqual({
      entradasUsd: 300,
      salidasUsd: 100,
      netoUsd: 200,
    });
    expect(porSeccion.inversion.anterior).toEqual({
      entradasUsd: 0,
      salidasUsd: 50,
      netoUsd: -50,
    });
    expect(porSeccion.financiamiento.anterior).toEqual({
      entradasUsd: 200,
      salidasUsd: 0,
      netoUsd: 200,
    });
    expect(porSeccion.no_clasificada.anterior).toEqual({
      entradasUsd: 0,
      salidasUsd: 0,
      netoUsd: 0,
    });
    expect(r.anterior).toEqual({
      entradasUsd: 500,
      salidasUsd: 150,
      transferenciasNetasUsd: 0,
      cambioNetoUsd: 350,
      operacionUsd: 200,
      inversionUsd: -50,
      financiamientoUsd: 200,
      noClasificadasUsd: 0,
      sumaTresSeccionesUsd: 350,
    });
    expect(porSeccion.operacion.variaciones.neto).toEqual({ delta: 290, pct: 145 });
    expect(r.variaciones.cambioNeto).toEqual({ delta: 387, pct: 110.57 });
  });

  it("cuenta filtrada inexistente o no efectiva se informa y no calcula", () => {
    for (const cuentaFiltro of ["no-existe", "a112", "p222"]) {
      const r = calcular({
        filtros: { ...FILTROS, cuenta: cuentaFiltro },
        saldosBalance: null,
      });
      expect(r.cuentaFiltradaNoEncontrada).toBe(true);
      expect(r.conciliacion).toBeNull();
      expect(r.movimientos).toEqual([]);
      expect(r.advertencias.some((a) => /no existe.*cuenta de efectivo/i.test(a))).toBe(true);
    }
  });

  it("degrada solo los enlaces documentales con aviso cuando la bandera está en false", () => {
    const r = calcular({ enlacesOrigenDisponibles: false });
    expect(r.enlacesOrigenDisponibles).toBe(false);
    expect(r.advertencias.some((a) => /tablas de origen documental/.test(a))).toBe(true);
    expect(r.saldoFinalUsd).toBe(2487);
  });

  it("marca los enlaces de asiento y documento origen de cada movimiento", () => {
    const r = calcular();
    const recibo = r.movimientos.find((m) => m.entryId === "e1")!;
    expect(recibo.origenes).toEqual([
      { label: "Recibo de cobro R-100", href: "/studio/cobranzas/recibo/R-100" },
    ]);
    expect(recibo.contraparte).toBe("Cliente X");
    const pago = r.movimientos.find((m) => m.entryId === "e2")!;
    expect(pago.origenes[0].label).toBe("Orden de pago OP-100");
    const gasto = r.movimientos.find((m) => m.entryId === "e3")!;
    expect(gasto.origenes[0].label).toBe("Gasto EXP-100");
  });
});

describe("SDD-0752 · CSV y PDF con marca del estado de flujos de efectivo", () => {
  it("CSV lleva marca, título honesto, secciones, partidas no clasificadas, conciliación, comparativo y enlaces", () => {
    const r = calcular();
    const csv = buildEstadoFlujosCsv(r, new Date("2026-03-15T12:00:00Z"));
    expect(csv.filename).toBe(
      "reporte-estado-flujos-efectivo-2026-03-01-a-2026-03-10-2026-03-15.csv",
    );
    expect(csv.content).toContain("DTD Cargo — Estado de flujos de efectivo (3 secciones)");
    expect(csv.content).toContain("Período,2026-03-01 a 2026-03-10");
    expect(csv.content).toContain("Período anterior,2026-02-19 a 2026-02-28");
    expect(csv.content).toContain("Moneda,USD ($)");
    expect(csv.content).toContain("Actividades de operación");
    expect(csv.content).toContain("SECCIÓN · ACTIVIDADES DE INVERSIÓN");
    expect(csv.content).toContain("SECCIÓN · ACTIVIDADES DE FINANCIAMIENTO");
    expect(csv.content).toContain("PARTIDAS NO CLASIFICADAS (VISIBLES, NO DESCARTADAS)");
    expect(csv.content).toContain("Cuenta desconocida (ghost)");
    expect(csv.content).toContain("cuenta de activo sin regla de sección");
    expect(csv.content).toContain("Suma de las tres secciones,700");
    expect(csv.content).toContain("Cambio neto de efectivo,737");
    expect(csv.content).toContain("Diferencia suma de las tres secciones − cambio neto de efectivo,,,-37");
    expect(csv.content).toContain("Suma de las tres secciones = cambio neto de efectivo,No");
    expect(csv.content).toContain("COMPARATIVO CONTRA EL PERÍODO ANTERIOR");
    expect(csv.content).toContain("CONCILIACIÓN CONTRA EL BALANCE");
    expect(csv.content).toContain("Diferencia suma de las tres secciones − Balance,-37");
    expect(csv.content).toContain("Conciliado (suma de las tres secciones),No");
    expect(csv.content).toContain("MOVIMIENTOS DE EFECTIVO");
    expect(csv.content).toContain("/studio/reportes/asiento/e1");
    expect(csv.content).toContain("/studio/cobranzas/recibo/R-100");
    expect(csv.content).toContain("Cliente X");
    expect(csv.content).toContain("Aviso,");
    expect(csv.content).toContain(NOTA_BASE_ESTADO_FLUJOS);
    expect(csv.content).not.toContain("Statement of Cash Flows");
  });

  it("CSV convierte a VES con tasa explícita y conserva los filtros", () => {
    const r = calcular({ filtros: { ...FILTROS, moneda: "VES", tasa: 40 } });
    const csv = buildEstadoFlujosCsv(r, new Date("2026-03-15T12:00:00Z"));
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,40 VES por 1 USD");
    expect(csv.content).toContain("Suma de las tres secciones,28000");
    // SDD-0757: las asignaciones de sección se convierten a la moneda elegida
    // (80 y 20 USD pasan a 3200 y 800 VES), no imprimen el neto USD crudo.
    expect(csv.content).toContain("operacion: 4.5 3200; financiamiento: 2.2.2 800");
    expect(csv.content).not.toContain("operacion: 4.5 80; financiamiento: 2.2.2 20");
  });

  it("PDF usa el contrato ReporteContablePdfInput con título honesto, secciones, cuadre, conciliación y avisos", () => {
    const r = calcular();
    const pdf = buildEstadoFlujosPdf(r, "2026-03-15");
    expect(pdf.titulo).toBe("Estado de flujos de efectivo (3 secciones)");
    expect(pdf.generadoEl).toBe("2026-03-15");
    expect(pdf.filtros).toContainEqual({ label: "Período", value: "2026-03-01 a 2026-03-10" });
    expect(pdf.filtros).toContainEqual({ label: "Período anterior", value: "2026-02-19 a 2026-02-28" });
    expect(pdf.filtros).toContainEqual({ label: "Cuenta", value: "Todas las cuentas de efectivo" });
    expect(pdf.secciones.map((s) => s.titulo)).toEqual([
      "Estado de flujos de efectivo · 3 secciones",
      "Cuadre de las tres secciones",
      "Actividades de operación",
      "Actividades de inversión",
      "Actividades de financiamiento",
      "Partidas no clasificadas",
      "Comparativo contra el período anterior",
      "Conciliación contra el Balance",
      "Por cuenta de efectivo",
      "Movimientos de efectivo",
    ]);
    expect(pdf.secciones[0].filas).toContainEqual([
      "Actividades de operación",
      "$750,00",
      "$260,00",
      "$490,00",
    ]);
    expect(pdf.secciones[1].filas).toContainEqual(["Suma de las tres secciones", "$700,00"]);
    expect(pdf.secciones[1].filas).toContainEqual(["Cambio neto de efectivo", "$737,00"]);
    expect(pdf.secciones[5].filas.some((f) => f.includes("Cuenta desconocida (ghost)"))).toBe(true);
    expect(pdf.secciones[7].filas).toContainEqual(["Conciliado (suma de las tres secciones)", "No"]);
    expect(pdf.secciones[9].filas.some((f) => f.includes("A-2026-e1"))).toBe(true);
    expect(pdf.secciones[9].filas.some((f) => f.includes("Recibo de cobro R-100"))).toBe(true);
    expect(pdf.titulo).not.toMatch(/Statement of Cash Flows/i);
    expect(pdf.avisos).toContain(NOTA_BASE_ESTADO_FLUJOS);
    expect(pdf.avisos?.some((a) => /partidas no clasificadas/i.test(a))).toBe(true);
  });
});
