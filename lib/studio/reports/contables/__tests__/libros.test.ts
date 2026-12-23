import { describe, expect, it } from "vitest";
import type { Account, AcctType } from "@/lib/studio/account-types";
import { normalSide } from "@/lib/studio/account-types";
import { computeBalances } from "@/lib/studio/account-queries";
import { balanceDeComprobacion } from "@/lib/studio/accounting/libro-control";
import {
  calcularLibroDiario,
  calcularLibroMayor,
  DIARIO_LINEAS_PANTALLA_MAX,
  hrefPdfDiario,
  hrefPdfLibroMayor,
  parseFiltrosDiario,
  parseFiltrosLibroMayor,
  queryFiltrosDiario,
  queryFiltrosLibroMayor,
  textoTruncadoDiario,
  type AsientoLibro,
  type CuentaLibro,
  type FiltrosDiario,
  type FiltrosLibroMayor,
  type LineaMayorCruda,
} from "../libros";
import {
  buildLibroDiarioCsv,
  buildLibroDiarioPdf,
  buildLibroMayorCsv,
  buildLibroMayorPdf,
} from "../export";
import { round2, sumarDias } from "../types";

function cuenta(
  id: string,
  code: string,
  name: string,
  type: AcctType,
  is_postable = true,
): CuentaLibro {
  return { id, code, name, type, is_postable };
}

/** Diseño distinto al helper de estados: el motor de libros usa CuentaLibro. */
const CUENTAS: CuentaLibro[] = [
  cuenta("a1", "1", "Activo", "A", false),
  cuenta("a111", "1.1.1", "Caja", "A"),
  cuenta("a112", "1.1.2", "Clientes", "A"),
  cuenta("a12", "1.2", "Activo fijo", "A"),
  cuenta("p211", "2.1.1", "Proveedores", "P"),
  cuenta("i45", "4.5", "Ventas", "I", false),
  cuenta("i451", "4.5.1", "Ventas locales", "I"),
  cuenta("g61", "6.1", "Sueldos", "G"),
];

type Linea = [accountId: string, debit: number, credit: number];

function asiento(
  id: string,
  fecha: string,
  lineas: Linea[],
  over: Partial<AsientoLibro> = {},
): AsientoLibro {
  return {
    id,
    entry_code: `A-2026-${id}`,
    entry_date: fecha,
    memo: `Asiento ${id}`,
    source: "manual",
    status: "asentado",
    deleted_at: null,
    lines: lineas.map(([account_id, debit, credit], i) => ({
      id: `${id}-l${i}`,
      account_id,
      debit,
      credit,
      line_memo: `Línea ${i} de ${id}`,
    })),
    origenes: [],
    ...over,
  };
}

const ASIENTOS: AsientoLibro[] = [
  asiento("e0", "2026-02-20", [
    ["a111", 500, 0],
    ["i451", 0, 500],
  ]),
  asiento(
    "e1",
    "2026-03-05",
    [
      ["a112", 1000, 0],
      ["i451", 0, 1000],
    ],
    {
      source: "invoice",
      memo: "Factura F-100",
      origenes: [{ label: "Nota de entrega F-100", href: "/studio/facturacion/F-100" }],
    },
  ),
  asiento("e2", "2026-03-10", [
    ["a111", 600, 0],
    ["a112", 0, 600],
  ], { source: "receipt", memo: "Cobro R-100" }),
  asiento("e3", "2026-03-15", [
    ["g61", 200, 0],
    ["p211", 0, 200],
  ], { source: "supplier_bill", memo: "CxP B-100" }),
  asiento("e-borrador", "2026-03-16", [
    ["a111", 999, 0],
    ["i451", 0, 999],
  ], { status: "borrador" }),
  asiento("e-anulado", "2026-03-17", [
    ["a111", 888, 0],
    ["i451", 0, 888],
  ], { status: "anulado" }),
  asiento("e-borrado", "2026-03-18", [
    ["a111", 777, 0],
    ["i451", 0, 777],
  ], { deleted_at: "2026-03-19T00:00:00Z" }),
  asiento("e4", "2026-04-01", [
    ["a111", 50, 0],
    ["i451", 0, 50],
  ]),
];

function lineasMayorDe(asientos: readonly AsientoLibro[]): LineaMayorCruda[] {
  return asientos.flatMap((a) =>
    a.lines.map((l) => ({
      lineId: l.id,
      entryId: a.id,
      entryCode: a.entry_code,
      entryDate: a.entry_date,
      source: a.source,
      memo: a.memo,
      lineMemo: l.line_memo,
      accountId: l.account_id,
      debit: l.debit,
      credit: l.credit,
      estado: a.status,
      deletedAt: a.deleted_at ?? null,
      origenes: a.origenes ?? [],
    })),
  );
}

const FILTROS_MAYOR: FiltrosLibroMayor = {
  cuentaId: "a111",
  desde: "2026-03-01",
  hasta: "2026-03-31",
  moneda: "USD",
  tasa: null,
};

const FILTROS_DIARIO: FiltrosDiario = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cuenta: null,
  origen: null,
  moneda: "USD",
  tasa: null,
};

function postingsHasta(corte: string) {
  return ASIENTOS.filter(
    (a) => a.status === "asentado" && a.deleted_at == null && a.entry_date <= corte,
  ).flatMap((a) =>
    a.lines.map((l) => ({
      account_id: l.account_id,
      debit: l.debit,
      credit: l.credit,
    })),
  );
}

// ── Filtros y URLs ─────────────────────────────────────────────

describe("SDD-0750 · filtros de libros contables", () => {
  it("valida cuenta, rango y moneda del libro mayor", () => {
    const ok = parseFiltrosLibroMayor(
      {
        cuenta: " a111 ",
        desde: "2026-03-01",
        hasta: "2026-03-31",
        moneda: "VES",
        tasa: "36,5",
      },
      "2026-03-20",
    );
    expect(ok.errores).toEqual([]);
    expect(ok.filtros).toEqual({
      cuentaId: "a111",
      desde: "2026-03-01",
      hasta: "2026-03-31",
      moneda: "VES",
      tasa: 36.5,
    });

    const sinCuenta = parseFiltrosLibroMayor({}, "2026-03-20");
    expect(sinCuenta.errores).toEqual([]);
    expect(sinCuenta.filtros).toMatchObject({
      cuentaId: null,
      desde: "2026-03-01",
      hasta: "2026-03-20",
      moneda: "USD",
      tasa: null,
    });

    const malo = parseFiltrosLibroMayor(
      { desde: "2026-03-31", hasta: "2026-03-01", moneda: "CNY", tasa: "0" },
      "2026-03-20",
    );
    expect(malo.errores).toContain("La fecha «desde» no puede ser posterior a la fecha «hasta».");
    expect(malo.errores.some((e) => /tasa explícita mayor que 0/.test(e))).toBe(true);

    const fechaMala = parseFiltrosLibroMayor({ desde: "2026-02-31" }, "2026-03-20");
    expect(fechaMala.errores.some((e) => /no es una fecha válida/.test(e))).toBe(true);
  });

  it("valida rango, cuenta y origen del libro diario", () => {
    const ok = parseFiltrosDiario(
      {
        desde: "2026-03-01",
        hasta: "2026-03-31",
        cuenta: " i45 ",
        origen: " invoice ",
        moneda: "USD",
      },
      "2026-03-20",
    );
    expect(ok.errores).toEqual([]);
    expect(ok.filtros).toEqual({
      desde: "2026-03-01",
      hasta: "2026-03-31",
      cuenta: "i45",
      origen: "invoice",
      moneda: "USD",
      tasa: null,
    });

    const malo = parseFiltrosDiario({ hasta: "2026-13-01" }, "2026-03-20");
    expect(malo.errores.some((e) => /no es una fecha válida/.test(e))).toBe(true);
  });

  it("arma URLs reproducibles con los filtros aplicados", () => {
    expect(queryFiltrosLibroMayor({ ...FILTROS_MAYOR, moneda: "VES", tasa: 40 })).toBe(
      "cuenta=a111&desde=2026-03-01&hasta=2026-03-31&moneda=VES&tasa=40",
    );
    expect(hrefPdfLibroMayor(FILTROS_MAYOR)).toBe(
      "/studio/reportes/libro-mayor/pdf?cuenta=a111&desde=2026-03-01&hasta=2026-03-31",
    );
    expect(
      queryFiltrosDiario({ ...FILTROS_DIARIO, cuenta: "i45", origen: "invoice" }),
    ).toBe("desde=2026-03-01&hasta=2026-03-31&cuenta=i45&origen=invoice");
    expect(hrefPdfDiario({ ...FILTROS_DIARIO, origen: "manual" })).toBe(
      "/studio/reportes/libro-diario/pdf?desde=2026-03-01&hasta=2026-03-31&origen=manual",
    );
  });
});

// ── Libro mayor ────────────────────────────────────────────────

describe("SDD-0750 · libro mayor por cuenta", () => {
  it("calcula saldo inicial, movimientos con saldo corrido y saldo final de una cuenta deudora", () => {
    const r = calcularLibroMayor({
      filtros: FILTROS_MAYOR,
      cuenta: CUENTAS.find((c) => c.id === "a111")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    expect(r.cuenta).toMatchObject({ id: "a111", code: "1.1.1", name: "Caja", lado: "debit" });
    expect(r.incluyeSubcuentas).toBe(false);
    expect(r.saldoInicialUsd).toBe(500);
    expect(r.totalDebeUsd).toBe(600);
    expect(r.totalHaberUsd).toBe(0);
    expect(r.saldoFinalUsd).toBe(1100);
    expect(r.saldoInicialUsd + r.totalDebeUsd - r.totalHaberUsd).toBe(r.saldoFinalUsd);
    expect(r.movimientos).toHaveLength(1);
    expect(r.movimientos[0]).toMatchObject({
      entryId: "e2",
      entryDate: "2026-03-10",
      debit: 600,
      credit: 0,
      saldoCorrienteUsd: 1100,
      origenLabel: "Cobro",
    });
    expect(r.sinMovimiento).toBe(false);
  });

  it("usa el signo natural de una cuenta acreedora y excluye borradores, anulados y borrados", () => {
    const r = calcularLibroMayor({
      filtros: { ...FILTROS_MAYOR, cuentaId: "i451" },
      cuenta: CUENTAS.find((c) => c.id === "i451")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    expect(r.cuenta.lado).toBe("credit");
    expect(r.saldoInicialUsd).toBe(500);
    expect(r.totalDebeUsd).toBe(0);
    expect(r.totalHaberUsd).toBe(1000);
    expect(r.saldoFinalUsd).toBe(1500);
    expect(r.movimientos).toHaveLength(1);
    expect(r.movimientos[0]).toMatchObject({
      entryId: "e1",
      entryCode: "A-2026-e1",
      credit: 1000,
      saldoCorrienteUsd: 1500,
      origenLabel: "Factura",
      origenes: [{ label: "Nota de entrega F-100", href: "/studio/facturacion/F-100" }],
    });
    // El asiento de abril (e4) queda fuera del rango; los no vivos no suman.
    expect(r.movimientos.some((m) => m.entryId === "e4")).toBe(false);
    expect(r.movimientos.some((m) => /e-(borrador|anulado|borrado)/.test(m.entryId))).toBe(false);
  });

  it("incluye subcuentas por prefijo de código en la cuenta padre", () => {
    const r = calcularLibroMayor({
      filtros: { ...FILTROS_MAYOR, cuentaId: "i45" },
      cuenta: CUENTAS.find((c) => c.id === "i45")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    expect(r.incluyeSubcuentas).toBe(true);
    expect(r.cuentasIncluidas.map((c) => c.code)).toEqual(["4.5", "4.5.1"]);
    expect(r.saldoInicialUsd).toBe(500);
    expect(r.totalHaberUsd).toBe(1000);
    expect(r.saldoFinalUsd).toBe(1500);
    expect(r.movimientos[0].cuentaCode).toBe("4.5.1");
  });

  it("estado vacío honesto: sin movimientos en el rango conserva el saldo inicial", () => {
    const conSaldo = calcularLibroMayor({
      filtros: { ...FILTROS_MAYOR, desde: "2026-03-01", hasta: "2026-03-04" },
      cuenta: CUENTAS.find((c) => c.id === "a111")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    expect(conSaldo.movimientos).toEqual([]);
    expect(conSaldo.sinMovimiento).toBe(true);
    expect(conSaldo.saldoInicialUsd).toBe(500);
    expect(conSaldo.saldoFinalUsd).toBe(500);

    const sinNada = calcularLibroMayor({
      filtros: { ...FILTROS_MAYOR, cuentaId: "a12" },
      cuenta: CUENTAS.find((c) => c.id === "a12")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    expect(sinNada.sinMovimiento).toBe(true);
    expect(sinNada.saldoInicialUsd).toBe(0);
    expect(sinNada.saldoFinalUsd).toBe(0);
  });

  it("avisa cuando faltan tablas documentales y conserva los montos", () => {
    const r = calcularLibroMayor({
      filtros: FILTROS_MAYOR,
      cuenta: CUENTAS.find((c) => c.id === "a111")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
      enlacesOrigenDisponibles: false,
    });
    expect(r.saldoFinalUsd).toBe(1100);
    expect(r.enlacesOrigenDisponibles).toBe(false);
    expect(r.advertencias.some((a) => /tablas de origen documental/.test(a))).toBe(true);
  });
});

// ── Libro diario ───────────────────────────────────────────────

describe("SDD-0750 · libro diario / lista de transacciones", () => {
  it("lista asientos vivos del rango con líneas ordenadas y totales que cuadran", () => {
    const r = calcularLibroDiario({
      filtros: FILTROS_DIARIO,
      cuentas: CUENTAS,
      asientos: ASIENTOS,
    });
    expect(r.totalAsientos).toBe(3);
    expect(r.totalLineas).toBe(6);
    expect(r.totalDebeUsd).toBe(1800);
    expect(r.totalHaberUsd).toBe(1800);
    expect(r.diferenciaUsd).toBe(0);
    expect(r.cuadra).toBe(true);
    expect(r.asientos.map((a) => a.entryId)).toEqual(["e1", "e2", "e3"]);
    expect(r.lineas.map((l) => `${l.entryId}:${l.cuentaCode}:${l.debit}:${l.credit}`)).toEqual([
      "e1:1.1.2:1000:0",
      "e1:4.5.1:0:1000",
      "e2:1.1.1:600:0",
      "e2:1.1.2:0:600",
      "e3:6.1:200:0",
      "e3:2.1.1:0:200",
    ]);
    expect(r.lineas.some((l) => /e-(borrador|anulado|borrado)|e0|e4/.test(l.entryId))).toBe(false);
    expect(r.lineas[0].origenLabel).toBe("Factura");
    expect(r.lineas[0].origenes).toEqual([
      { label: "Nota de entrega F-100", href: "/studio/facturacion/F-100" },
    ]);
  });

  it("filtra por cuenta (incluye subcuentas) sin presentar la diferencia como descuadre", () => {
    const directa = calcularLibroDiario({
      filtros: { ...FILTROS_DIARIO, cuenta: "a111" },
      cuentas: CUENTAS,
      asientos: ASIENTOS,
    });
    expect(directa.lineas).toHaveLength(1);
    expect(directa.totalDebeUsd).toBe(600);
    expect(directa.totalHaberUsd).toBe(0);
    expect(directa.cuadra).toBe(false);
    expect(directa.filtroCuenta).toMatchObject({ code: "1.1.1", name: "Caja" });
    expect(directa.advertencias.some((a) => /no cuadra/i.test(a))).toBe(false);

    const padre = calcularLibroDiario({
      filtros: { ...FILTROS_DIARIO, cuenta: "i45" },
      cuentas: CUENTAS,
      asientos: ASIENTOS,
    });
    expect(padre.lineas.map((l) => l.cuentaCode)).toEqual(["4.5.1"]);
    expect(padre.totalHaberUsd).toBe(1000);
  });

  it("filtra por origen/tipo de documento y avisa si la cuenta no existe", () => {
    const factura = calcularLibroDiario({
      filtros: { ...FILTROS_DIARIO, origen: "invoice" },
      cuentas: CUENTAS,
      asientos: ASIENTOS,
    });
    expect(factura.totalAsientos).toBe(1);
    expect(factura.totalDebeUsd).toBe(1000);
    expect(factura.totalHaberUsd).toBe(1000);
    expect(factura.lineas.every((l) => l.source === "invoice")).toBe(true);

    const inexistente = calcularLibroDiario({
      filtros: { ...FILTROS_DIARIO, cuenta: "no-existe" },
      cuentas: CUENTAS,
      asientos: ASIENTOS,
    });
    expect(inexistente.totalLineas).toBe(0);
    expect(inexistente.cuentaFiltradaNoEncontrada).toBe(true);
    expect(inexistente.advertencias.some((a) => /no existe en el plan/.test(a))).toBe(true);
  });

  it("sin filtro de cuenta avisa si el diario no cuadra", () => {
    const descuadrado = asiento("e-roto", "2026-03-20", [
      ["a111", 100, 0],
      ["i451", 0, 90],
    ]);
    const r = calcularLibroDiario({
      filtros: FILTROS_DIARIO,
      cuentas: CUENTAS,
      asientos: [...ASIENTOS, descuadrado],
    });
    expect(r.cuadra).toBe(false);
    expect(r.diferenciaUsd).toBe(10);
    expect(r.advertencias.some((a) => /no cuadra/.test(a))).toBe(true);
  });

  it("el aviso de tope declara cuántas líneas se muestran y cuántas hay", () => {
    expect(textoTruncadoDiario(120, DIARIO_LINEAS_PANTALLA_MAX)).toBeNull();
    const aviso = textoTruncadoDiario(1200, DIARIO_LINEAS_PANTALLA_MAX);
    expect(aviso).toBeTruthy();
    expect(aviso).toMatch(/Mostrando/);
    expect(aviso).toMatch(/500/);
    expect(aviso).toMatch(/1[.,]200/);
    expect(aviso).toMatch(/todas las líneas/);
  });
});

// ── Conciliación con balance de comprobación y mayores ─────────

describe("SDD-0750 · conciliación diario ↔ mayor ↔ balance de comprobación", () => {
  const cuentasAccount: Account[] = CUENTAS.map((c) => ({
    ...c,
    tenant_id: "t-sintetico",
    parent_id: null,
    qbo_type: null,
    subtype: null,
    is_postable: c.is_postable ?? true,
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  }));

  it("las sumas del diario coinciden con los movimientos de los mayores y con la comprobación del mismo rango", () => {
    const diario = calcularLibroDiario({
      filtros: FILTROS_DIARIO,
      cuentas: CUENTAS,
      asientos: ASIENTOS,
    });
    const diaAntes = sumarDias(FILTROS_DIARIO.desde, -1);
    const compHasta = balanceDeComprobacion(
      cuentasAccount,
      computeBalances(cuentasAccount, postingsHasta(FILTROS_DIARIO.hasta)),
      FILTROS_DIARIO.hasta,
    );
    const compAntes = balanceDeComprobacion(
      cuentasAccount,
      computeBalances(cuentasAccount, postingsHasta(diaAntes)),
      diaAntes,
    );

    expect(compHasta.cuadra).toBe(true);
    expect(round2(compHasta.totalDebe - compAntes.totalDebe)).toBe(diario.totalDebeUsd);
    expect(round2(compHasta.totalHaber - compAntes.totalHaber)).toBe(diario.totalHaberUsd);
    expect(diario.totalDebeUsd).toBe(diario.totalHaberUsd);

    const hojas = cuentasAccount.filter(
      (c) =>
        (c.is_postable || c.code === "4.5" || c.code === "1") &&
        CUENTAS.some((x) => x.id === c.id),
    );
    // Mayores de las cuentas con movimientos directos (hojas).
    const conMovimiento = [...new Set(ASIENTOS.flatMap((a) => a.lines.map((l) => l.account_id)))];
    let sumaDebeMayores = 0;
    let sumaHaberMayores = 0;
    for (const id of conMovimiento) {
      const cta = CUENTAS.find((c) => c.id === id)!;
      const mayor = calcularLibroMayor({
        filtros: { ...FILTROS_MAYOR, cuentaId: id },
        cuenta: cta,
        cuentas: CUENTAS.filter((c) => c.id === cta.id),
        lineas: lineasMayorDe(ASIENTOS),
      });
      sumaDebeMayores = round2(sumaDebeMayores + mayor.totalDebeUsd);
      sumaHaberMayores = round2(sumaHaberMayores + mayor.totalHaberUsd);
      // Invariante: saldo inicial + movimientos del rango = saldo final.
      const signo = normalSide(cta.type) === "debit" ? 1 : -1;
      expect(
        round2(mayor.saldoInicialUsd + signo * (mayor.totalDebeUsd - mayor.totalHaberUsd)),
      ).toBe(mayor.saldoFinalUsd);

      const fila = compHasta.filas.find((f) => f.accountId === id);
      const neto = fila ? round2(fila.debe - fila.haber) : 0;
      expect(mayor.saldoFinalUsd).toBe(round2(signo * neto));
    }
    expect(sumaDebeMayores).toBe(diario.totalDebeUsd);
    expect(sumaHaberMayores).toBe(diario.totalHaberUsd);
    expect(hojas.length).toBeGreaterThan(0);
  });

  it("el mayor de una cuenta padre incluye subcuentas y cierra contra la comprobación", () => {
    const padre = CUENTAS.find((c) => c.id === "i45")!;
    const mayorPadre = calcularLibroMayor({
      filtros: { ...FILTROS_MAYOR, cuentaId: "i45" },
      cuenta: padre,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    const compHasta = balanceDeComprobacion(
      cuentasAccount,
      computeBalances(cuentasAccount, postingsHasta(FILTROS_DIARIO.hasta)),
      FILTROS_DIARIO.hasta,
    );
    // La cuenta padre 4.5 no tiene fila directa; su saldo con hijas es la suma
    // de las filas directas de 4.5.1 (y cualquier otra subcuenta).
    const saldoHijas = compHasta.filas
      .filter((f) => f.code.startsWith("4.5."))
      .reduce((s, f) => round2(s + (f.debe - f.haber)), 0);
    expect(mayorPadre.saldoFinalUsd).toBe(round2(-saldoHijas));
  });
});

// ── CSV y PDF ──────────────────────────────────────────────────

describe("SDD-0750 · CSV y PDF de libros con marca y filtros", () => {
  const mayor = calcularLibroMayor({
    filtros: FILTROS_MAYOR,
    cuenta: CUENTAS.find((c) => c.id === "a111")!,
    cuentas: CUENTAS,
    lineas: lineasMayorDe(ASIENTOS),
  });
  const diario = calcularLibroDiario({
    filtros: FILTROS_DIARIO,
    cuentas: CUENTAS,
    asientos: ASIENTOS,
  });

  it("CSV del libro mayor lleva marca, filtros, resumen, movimientos y saldo corrido", () => {
    const csv = buildLibroMayorCsv(mayor, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toBe("reporte-libro-mayor-1-1-1-2026-03-01-a-2026-03-31-2026-03-31.csv");
    expect(csv.content).toContain("DTD Cargo — Libro mayor por cuenta");
    expect(csv.content).toContain("Cuenta,1.1.1 · Caja");
    expect(csv.content).toContain("Período,2026-03-01 a 2026-03-31");
    expect(csv.content).toContain("RESUMEN DEL LIBRO MAYOR");
    expect(csv.content).toContain("MOVIMIENTOS DEL PERÍODO");
    expect(csv.content).toContain("A-2026-e2");
    expect(csv.content).toContain("1100");
  });

  it("CSV del libro mayor convierte a la moneda elegida con tasa explícita", () => {
    const enVes = calcularLibroMayor({
      filtros: { ...FILTROS_MAYOR, moneda: "VES", tasa: 40 },
      cuenta: CUENTAS.find((c) => c.id === "a111")!,
      cuentas: CUENTAS,
      lineas: lineasMayorDe(ASIENTOS),
    });
    const csv = buildLibroMayorCsv(enVes, new Date("2026-03-31T12:00:00Z"));
    expect(csv.content).toContain("Moneda,VES (Bs.)");
    expect(csv.content).toContain("Tasa explícita,40 VES por 1 USD");
    expect(csv.content).toContain("Debe (VES)");
    expect(csv.content).toContain("20000");
  });

  it("PDF del libro mayor usa el contrato ReporteContablePdfInput con resumen y movimientos", () => {
    const pdf = buildLibroMayorPdf(mayor, "2026-03-31");
    expect(pdf.titulo).toBe("Libro mayor por cuenta");
    expect(pdf.generadoEl).toBe("2026-03-31");
    expect(pdf.filtros.some((f) => f.label === "Cuenta" && f.value === "1.1.1 · Caja")).toBe(true);
    expect(pdf.secciones.map((s) => s.titulo)).toEqual([
      "Resumen del libro mayor",
      "Movimientos del libro mayor",
    ]);
    expect(pdf.secciones[1].filas[0]).toEqual([
      "2026-03-10",
      "A-2026-e2",
      "1.1.1",
      "Línea 0 de e2",
      "$600,00",
      "$0,00",
      "$1.100,00",
    ]);
    expect(pdf.secciones[1].totales?.at(-1)).toBe("$1.100,00");
  });

  it("CSV del libro diario lleva marca, filtros, totales, enlace al CSV completo y todas las líneas", () => {
    const csv = buildLibroDiarioCsv(diario, new Date("2026-03-31T12:00:00Z"));
    expect(csv.filename).toBe("reporte-libro-diario-2026-03-01-a-2026-03-31-2026-03-31.csv");
    expect(csv.content).toContain("DTD Cargo — Libro diario / lista de transacciones");
    expect(csv.content).toContain("TOTALES DEL LIBRO DIARIO");
    expect(csv.content).toContain("Cuadre,Cuadra");
    expect(csv.content).toContain(
      "/api/studio/contabilidad/export?tipo=diario&desde=2026-03-01&hasta=2026-03-31",
    );
    expect(csv.content).toContain("A-2026-e3");
    expect(csv.content).toContain("ASIENTOS DEL PERÍODO");
  });

  it("CSV del diario no trunca: exporta todas las líneas aunque superen el tope de pantalla", () => {
    const muchos: AsientoLibro[] = [];
    for (let i = 0; i < 260; i += 1) {
      const id = `m${String(i).padStart(3, "0")}`;
      muchos.push(
        asiento(id, "2026-03-10", [
          ["a111", 1, 0],
          ["i451", 0, 1],
        ]),
      );
    }
    const r = calcularLibroDiario({
      filtros: FILTROS_DIARIO,
      cuentas: CUENTAS,
      asientos: muchos,
    });
    expect(r.totalLineas).toBe(520);
    expect(r.totalLineas).toBeGreaterThan(DIARIO_LINEAS_PANTALLA_MAX);
    const csv = buildLibroDiarioCsv(r, new Date("2026-03-31T12:00:00Z"));
    expect(csv.content).toContain("A-2026-m259");
    expect(csv.content).toContain("Línea 1 de m259");
    expect(csv.content).toContain("Líneas,520");
  });

  it("PDF del libro diario incluye totales, enlace al CSV completo y la nota de filtros", () => {
    const pdf = buildLibroDiarioPdf(diario, "2026-03-31");
    expect(pdf.titulo).toBe("Libro diario / lista de transacciones");
    expect(pdf.filtros.some((f) => f.label === "Diario CSV completo (Contabilidad)")).toBe(true);
    expect(pdf.avisos?.some((a) => /permiso de Contabilidad/.test(a))).toBe(true);
    expect(pdf.secciones.map((s) => s.titulo)).toEqual([
      "Totales del libro diario",
      "Asientos del período",
    ]);
    expect(pdf.secciones[1].filas).toHaveLength(6);
    expect(pdf.secciones[1].totales?.slice(-2)).toEqual(["$1.800,00", "$1.800,00"]);
  });
});
