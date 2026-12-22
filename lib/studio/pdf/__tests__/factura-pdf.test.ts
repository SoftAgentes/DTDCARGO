/**
 * SDD-0281 · La capa pura de la factura en papel.
 *
 * No se renderiza el PDF acá a propósito: lo que puede mentirle a un cliente
 * son los NÚMEROS y las etiquetas, y eso vive en `construirFilas` /
 * `calcularTotales` / `estadoLabel`. Renderizar sólo probaría que react-pdf
 * sabe dibujar cajas.
 *
 * El caso que más importa es el descuadre: el papel tiene que DENUNCIARLO, no
 * arreglarlo. Un documento que corrige el total en silencio es peor que uno que
 * no cuadra, porque nadie se entera nunca.
 */

import { describe, it, expect } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { calcInvoiceTotals, draftToLines } from "@/lib/studio/invoice-types";
import {
  calcularTotales,
  construirFilas,
  estadoLabel,
  facturaAnulada,
  fechaCorta,
  FacturaDocument,
  lineasDeEmisor,
  montoConMoneda,
  papelEnDolares,
  type FacturaPdfEmisor,
  type FacturaPdfInput,
} from "../factura-pdf";

/**
 * Los textos literales del árbol de elementos del documento. No renderiza el
 * PDF (eso sólo probaría que react-pdf dibuja cajas): recorre lo que el
 * componente DEVUELVE, sin expandir los subcomponentes.
 */
function textos(nodo: ReactNode): string[] {
  if (typeof nodo === "string" || typeof nodo === "number") return [String(nodo)];
  if (Array.isArray(nodo)) return nodo.flatMap(textos);
  if (isValidElement<{ children?: ReactNode }>(nodo)) return textos(nodo.props.children);
  return [];
}

function nodos(nodo: ReactNode): Array<{ type: unknown; props: Record<string, unknown> }> {
  if (Array.isArray(nodo)) return nodo.flatMap(nodos);
  if (!isValidElement<{ children?: ReactNode }>(nodo)) return [];
  return [
    nodo as unknown as { type: unknown; props: Record<string, unknown> },
    ...nodos(nodo.props.children),
  ];
}

function mkFactura(over: Partial<FacturaPdfInput> = {}): FacturaPdfInput {
  return {
    code: "F-2026-0001",
    clientName: "Importadora Ejemplo C.A.",
    clientMarkbox: "DTD-1234",
    shipmentCode: "SHP-2026-0007",
    currency: "USD",
    fxRate: null,
    ivaRate: 0,
    base: 2720,
    ivaAmount: 0,
    total: 2720,
    paid: 0,
    status: "emitida",
    issuedAt: "2026-08-01",
    dueDate: "2026-08-31",
    lines: [{ desc: "Flete LCL 3.400 m³", qty: 3.4, unitPrice: 800 }],
    notes: null,
    ...over,
  };
}

describe("construirFilas", () => {
  it("un descuento de grupo reduce la base sin facturar el subtotal interno", () => {
    const lines = draftToLines([
      { desc: "Despacho", qty: "1", unitPrice: "25", cierre: { tipo: "subtotal" } },
      { desc: "Flete", qty: "3", unitPrice: "40", cierre: { tipo: "porcentaje", valor: 10 } },
    ]);
    expect(construirFilas(lines).map(f => f.amount)).toEqual([25, 120, -12]);
    expect(calcularTotales(mkFactura({ lines, base: 133, total: 133 }))).toMatchObject({
      sumaLineas: 133, balance: 133, descuadre: false,
    });
  });

  it("calcula el monto de cada línea y redondea a centavo", () => {
    const filas = construirFilas([{ desc: "Flete", qty: 3.4, unitPrice: 800 }]);
    expect(filas).toEqual([
      { desc: "Flete", qty: 3.4, unitPrice: 800, amount: 2720 },
    ]);
  });

  it("descarta la línea completamente vacía de un borrador a medio llenar", () => {
    const filas = construirFilas([
      { desc: "Flete", qty: 1, unitPrice: 100 },
      { desc: "  ", qty: 0, unitPrice: 0 },
    ]);
    expect(filas).toHaveLength(1);
  });

  it("PERO imprime la línea con descripción y monto cero (concepto informativo)", () => {
    // Silenciarla cambiaría el documento sin avisar: el operador la escribió
    // porque quería que se leyera.
    const filas = construirFilas([{ desc: "Seguro incluido", qty: 0, unitPrice: 0 }]);
    expect(filas).toEqual([
      { desc: "Seguro incluido", qty: 0, unitPrice: 0, amount: 0 },
    ]);
  });

  it("no explota con basura en los números ni con un `lines` que no es lista", () => {
    const filas = construirFilas([
      { desc: "Raro", qty: NaN, unitPrice: Infinity },
    ]);
    expect(filas).toEqual([{ desc: "Raro", qty: 0, unitPrice: 0, amount: 0 }]);
    expect(construirFilas(null as never)).toEqual([]);
  });
});

describe("calcularTotales", () => {
  it("saca el saldo restando lo abonado del total", () => {
    const t = calcularTotales(mkFactura({ total: 2720, paid: 720 }));
    expect(t.balance).toBe(2000);
  });

  it("SDD-0556 · una anulada no tiene saldo, aunque se le haya abonado una parte", () => {
    // Antes daba 2000 e imprimía «Saldo pendiente» en una factura anulada.
    const t = calcularTotales(mkFactura({ status: "anulada", total: 2720, paid: 720 }));
    expect(t.balance).toBe(0);
    // Lo abonado se sigue imprimiendo.
    expect(t.paid).toBe(720);
    expect(t.total).toBe(2720);
  });

  it("con IVA reporta base, tasa y monto tal como los guardó la factura", () => {
    const t = calcularTotales(
      mkFactura({
        ivaRate: 16,
        base: 2720,
        ivaAmount: 435.2,
        total: 3155.2,
        lines: [{ desc: "Flete", qty: 3.4, unitPrice: 800 }],
      }),
    );
    expect(t.base).toBe(2720);
    expect(t.ivaRate).toBe(16);
    expect(t.ivaAmount).toBe(435.2);
    expect(t.total).toBe(3155.2);
    expect(t.descuadre).toBe(false);
  });

  it("🔴 DENUNCIA el descuadre en vez de corregirlo", () => {
    // Las líneas suman 2000 pero la factura se emitió por 2720. El papel
    // conserva el total emitido —que es el que se cobró— y levanta la bandera.
    const t = calcularTotales(
      mkFactura({ base: 2720, total: 2720, lines: [{ desc: "Flete", qty: 2, unitPrice: 1000 }] }),
    );
    expect(t.sumaLineas).toBe(2000);
    expect(t.base).toBe(2720);
    expect(t.total).toBe(2720);
    expect(t.descuadre).toBe(true);
  });

  it("🔴 suma como el servidor: redondea UNA vez, no por línea", () => {
    // Tres líneas de 33.333. Redondeando por línea daría 33.33×3 = 99.99 y el
    // papel gritaría "descuadre" contra una base de 100.00 perfectamente sana.
    // `calcInvoiceTotals` (el que calculó esa base) suma los productos crudos y
    // redondea al final → 100.00. Este test fija que la fórmula sea la misma.
    const t = calcularTotales(
      mkFactura({
        base: 100,
        total: 100,
        lines: [
          { desc: "a", qty: 1, unitPrice: 33.333 },
          { desc: "b", qty: 1, unitPrice: 33.333 },
          { desc: "c", qty: 1, unitPrice: 33.334 },
        ],
      }),
    );
    expect(t.sumaLineas).toBe(100);
    expect(t.descuadre).toBe(false);
  });

  it("las filas visibles SÍ redondean cada monto (es dinero impreso)", () => {
    const filas = construirFilas([{ desc: "a", qty: 1, unitPrice: 33.333 }]);
    expect(filas[0].amount).toBe(33.33);
  });

  it("una factura sin líneas y sin base no descuadra", () => {
    const t = calcularTotales(mkFactura({ base: 0, total: 0, lines: [] }));
    expect(t.descuadre).toBe(false);
  });
});

describe("contrato con el cálculo real del servidor", () => {
  // Comentar que "se suma igual que calcInvoiceTotals" no vale nada si nadie lo
  // comprueba: el día que cambie el cálculo del servidor, este test es el que
  // avisa. Se comparan las DOS funciones sobre los mismos juegos de líneas, no
  // contra números escritos a mano.
  const CASOS: { nombre: string; lines: { desc: string; qty: number; unitPrice: number }[] }[] = [
    { nombre: "una línea limpia", lines: [{ desc: "a", qty: 3.4, unitPrice: 800 }] },
    {
      nombre: "tercios que no cierran",
      lines: [
        { desc: "a", qty: 1, unitPrice: 33.333 },
        { desc: "b", qty: 1, unitPrice: 33.333 },
        { desc: "c", qty: 1, unitPrice: 33.334 },
      ],
    },
    {
      nombre: "muchas líneas con centavos",
      lines: Array.from({ length: 17 }, (_, i) => ({
        desc: `l${i}`,
        qty: 1 + i * 0.13,
        unitPrice: 19.99 + i * 0.07,
      })),
    },
    { nombre: "cantidades fraccionarias", lines: [{ desc: "a", qty: 0.125, unitPrice: 7.77 }] },
  ];

  it.each(CASOS)("$nombre — la suma del papel = la base del servidor", ({ lines }) => {
    const { base } = calcInvoiceTotals({ lines, ivaRate: 0, ivaOn: false });
    const t = calcularTotales(mkFactura({ base, total: base, lines }));
    expect(t.sumaLineas).toBe(base);
    expect(t.descuadre).toBe(false);
  });
});

describe("FacturaDocument de una anulada (SDD-0556)", () => {
  it("dice que está anulada y no imprime «Saldo pendiente»", () => {
    expect(facturaAnulada({ status: "anulada" })).toBe(true);
    const t = textos(FacturaDocument({ invoice: mkFactura({ status: "anulada", paid: 720 }) }));
    expect(t).toContain("Nota de entrega anulada: no hay saldo por pagar.");
    expect(t).not.toContain("Saldo pendiente");
    // Lo abonado no se esconde: el papel que llega al contador dice qué hacer.
    expect(t.join("")).toContain(
      "Lo abonado (USD 720,00) no se descuenta de tu saldo pendiente: escríbele a tu asesor para aplicarlo a otra nota de entrega o pedir su devolución.",
    );
  });

  it("una anulada sin abono solo dice que no hay saldo", () => {
    const t = textos(FacturaDocument({ invoice: mkFactura({ status: "anulada", paid: 0 }) }));
    expect(t).toContain("Nota de entrega anulada: no hay saldo por pagar.");
    expect(t.join("")).not.toContain("Lo abonado");
  });

  it("una vigente con saldo no lleva el aviso y sí su «Saldo pendiente»", () => {
    expect(facturaAnulada({ status: "emitida" })).toBe(false);
    const t = textos(FacturaDocument({ invoice: mkFactura({ paid: 720 }) }));
    expect(t).not.toContain("Nota de entrega anulada: no hay saldo por pagar.");
    expect(t).toContain("Saldo pendiente");
  });

  it("una anulada no imprime «Datos para el pago»; una vigente sí", () => {
    // Antes el papel de la anulada decía «no hay saldo por pagar» y, abajo,
    // las cuentas para pagarla.
    const emisor: FacturaPdfEmisor = {
      tradeName: "Empresa Sintética",
      legalName: "",
      rif: "",
      email: "",
      phone: "",
      website: "",
      cuentas: [
        { bankName: "Banco Sintético", accountType: "corriente", currency: "USD", accountNumber: "0000-SINTETICA" },
      ],
    };
    const anulada = textos(FacturaDocument({ invoice: mkFactura({ status: "anulada", paid: 720 }), emisor }));
    expect(anulada).not.toContain("Datos para el pago");
    expect(anulada.join(" ")).not.toContain("0000-SINTETICA");
    const vigente = textos(FacturaDocument({ invoice: mkFactura({ paid: 720 }), emisor }));
    expect(vigente).toContain("Datos para el pago");
  });
});

/** Los textos planos de la cabecera del documento. */
function lineasDeCabecera(documento: ReactNode): string[] {
  return textos(documento);
}

describe("SDD-0687 §18 · cifras del papel de la factura", () => {
  it("la tasa aplicada sale con 4 decimales y coma: «36,5000», no «36.5»", () => {
    const lineas = lineasDeCabecera(FacturaDocument({ invoice: mkFactura({ fxRate: 36.5 }) }));
    expect(lineas).toContain("Tasa aplicada: 36,5000");
    expect(lineas.join(" ")).not.toContain("36.5");
  });

  it("sin tasa no imprime el renglón", () => {
    const lineas = lineasDeCabecera(FacturaDocument({ invoice: mkFactura({ fxRate: null }) }));
    expect(lineas.join(" ")).not.toContain("Tasa aplicada");
  });

  it("la cantidad de la línea sale con coma decimal: «3,4», no «3.4»", () => {
    const t = textos(FacturaDocument({ invoice: mkFactura() }));
    expect(t).toContain("3,4");
    expect(t).not.toContain("3.4");
  });

  it("una cantidad de miles agrupa con punto: «1.250»", () => {
    const t = textos(
      FacturaDocument({
        invoice: mkFactura({ lines: [{ desc: "Bultos", qty: 1250, unitPrice: 1 }], base: 1250, total: 1250 }),
      }),
    );
    expect(t).toContain("1.250");
  });
});

describe("estadoLabel", () => {
  it("usa la MISMA etiqueta que el badge de la app", () => {
    expect(estadoLabel("parcial")).toBe("Parcial");
    expect(estadoLabel("pagada")).toBe("Pagada");
    expect(estadoLabel("anulada")).toBe("Anulada");
  });

  it("un status desconocido se imprime crudo en vez de inventar una etiqueta", () => {
    expect(estadoLabel("en_disputa")).toBe("en_disputa");
  });
});

describe("formateo", () => {
  it("montoConMoneda pone el código delante y siempre dos decimales", () => {
    expect(montoConMoneda(2720, "USD")).toBe("USD 2.720,00");
    expect(montoConMoneda(0, "VES")).toBe("VES 0,00");
  });

  it("fechaCorta pasa de ISO a día/mes/año y tolera el hueco", () => {
    expect(fechaCorta("2026-08-23")).toBe("23/08/2026");
    expect(fechaCorta("2026-08-23T14:00:00Z")).toBe("23/08/2026");
    expect(fechaCorta(null)).toBe("—");
  });
});

describe("lineasDeEmisor · la identidad fiscal del emisor (SDD-0297)", () => {
  function mkEmisor(over: Partial<FacturaPdfEmisor> = {}): FacturaPdfEmisor {
    return {
      tradeName: "DTD Cargo",
      legalName: "INVERSIONES DTD SERVICES, C.A",
      rif: "J-50648869-8",
      email: "hola@dtdcargo.com",
      phone: "+58 241 000 0000",
      website: "dtdcargo.com",
      cuentas: [],
      ...over,
    };
  }

  it("junta razón social y RIF en un renglón, como se lee en una factura", () => {
    expect(lineasDeEmisor(mkEmisor())).toEqual([
      "INVERSIONES DTD SERVICES, C.A · RIF J-50648869-8",
    ]);
  });

  it("🔴 sin datos NO imprime nada — jamás inventa un RIF", () => {
    // Una factura con un identificador fiscal equivocado es peor que una sin
    // él: la primera se presenta y rebota, la segunda se sabe incompleta.
    expect(lineasDeEmisor(mkEmisor({ legalName: "", rif: "" }))).toEqual([]);
    expect(lineasDeEmisor(mkEmisor({ legalName: "   ", rif: "  " }))).toEqual([]);
    expect(lineasDeEmisor(undefined)).toEqual([]);
  });

  it("con uno solo de los dos, imprime ese y no deja el separador colgando", () => {
    expect(lineasDeEmisor(mkEmisor({ rif: "" }))).toEqual([
      "INVERSIONES DTD SERVICES, C.A",
    ]);
    expect(lineasDeEmisor(mkEmisor({ legalName: "" }))).toEqual(["RIF J-50648869-8"]);
  });

  it("el nombre COMERCIAL no reemplaza a la razón social", () => {
    // El membrete ya dice "DTD CARGO". Repetirlo abajo no agrega nada fiscal:
    // lo que el contador necesita es la razón social registrada.
    const solo = lineasDeEmisor(mkEmisor({ legalName: "", rif: "" }));
    expect(solo.join("")).not.toContain("DTD Cargo");
  });

  it("SDD-0556 · acepta sólo razón social y RIF (lo que trae el estado de cuenta)", () => {
    expect(lineasDeEmisor({ legalName: "Razón Sintética, C.A.", rif: "J-00000000-1" })).toEqual([
      "Razón Sintética, C.A. · RIF J-00000000-1",
    ]);
  });
});

describe("SDD-0728 · nota de entrega", () => {
  it("muestra el logo oficial arriba y no imprime RIF, razón social ni datos fiscales del cliente", () => {
    const emisor: FacturaPdfEmisor = {
      tradeName: "DTD Cargo",
      legalName: "INVERSIONES DTD SERVICES, C.A",
      rif: "J-50648869-8",
      email: "hola@dtdcargo.com",
      phone: "",
      website: "",
      cuentas: [],
    };
    const doc = FacturaDocument({
      invoice: mkFactura({
        clientRif: "J-99999999-9",
        clientDocKind: "empresa",
        clientFiscalAddress: "Av. Fiscal 123",
      }),
      emisor,
    });
    const todos = textos(doc).join(" ");
    expect(todos).toContain("Nota de entrega");
    expect(todos).not.toContain("Factura");
    expect(todos).not.toContain("INVERSIONES DTD SERVICES");
    expect(todos).not.toContain("J-50648869-8");
    expect(todos).not.toContain("J-99999999-9");
    expect(todos).not.toContain("Av. Fiscal 123");
    const img = nodos(doc).find((n) =>
      String(n.type).includes("Image") || "src" in n.props,
    );
    expect(String(img?.props.src)).toContain("dtdcargo-isologo-primary.png");
  });

  it("conserva inmutable el código histórico F-AAAA-NNNN (no lo reenumera a NT)", () => {
    const t = textos(FacturaDocument({ invoice: mkFactura({ code: "F-2026-0016" }) }));
    expect(t).toContain("F-2026-0016");
    expect(t.join(" ")).not.toContain("NT-0016");
  });

  it("muestra el código nuevo NT tal cual y no confunde dos años con el mismo número", () => {
    const nuevo = textos(FacturaDocument({ invoice: mkFactura({ code: "NT-0017" }) }));
    expect(nuevo).toContain("NT-0017");
    const a = textos(FacturaDocument({ invoice: mkFactura({ code: "F-2025-0007" }) }));
    const b = textos(FacturaDocument({ invoice: mkFactura({ code: "F-2026-0007" }) }));
    expect(a).toContain("F-2025-0007");
    expect(b).toContain("F-2026-0007");
    expect(a.join(" ")).not.toContain("F-2026-0007");
  });

  it("muestra el Shipping Mark de la caja, el que debería usar y el historial sin repetir la caja", () => {
    const t = textos(
      FacturaDocument({
        invoice: mkFactura({
          clientMarkbox: "DTD-8221",
          clientMarkboxActual: "DTD-9001",
          clientMarkboxHistorial: ["DTD-8221", "DTD-9001", "DTD-8000"],
        }),
      }),
    );
    expect(t).toContain("DTD-8221");
    expect(t).toContain("Debería usar: DTD-9001");
    expect(t).toContain("Historial: DTD-9001 · DTD-8000");
    expect(t.join(" ")).not.toContain("Historial: DTD-8221");
  });
});

describe("SDD-0687 §24 · el papel de una factura VES, en dólares con la tasa", () => {
  // 3.650 Bs a 36,5 = USD 100; IVA 16 % = 584 Bs = USD 16; total 4.234 Bs =
  // USD 116; abonado 2.117 Bs = USD 58; saldo 2.117 Bs = USD 58.
  const ves = mkFactura({
    currency: "VES",
    fxRate: 36.5,
    fxRateSource: "bcv",
    // La fecha de la tasa (0495) es otra que la de emisión (2026-08-01).
    fxRateValidOn: "2026-07-31",
    ivaRate: 16,
    base: 3650,
    ivaAmount: 584,
    total: 4234,
    paid: 2117,
    lines: [{ desc: "Flete LCL", qty: 1, unitPrice: 3650 }],
  });

  it("cada monto sale en USD con la tasa de la factura, nunca en bolívares", () => {
    const t = textos(FacturaDocument({ invoice: ves }));
    expect(t).toContain("USD 100,00"); // precio, monto de la línea y base
    expect(t).toContain("USD 16,00"); // IVA
    expect(t).toContain("USD 116,00"); // total
    expect(t.join("")).toContain("-USD 58,00"); // abonado
    expect(t).toContain("USD 58,00"); // saldo
    for (const bs of ["VES 3.650,00", "VES 4.234,00", "VES 584,00", "VES 2.117,00"]) {
      expect(t).not.toContain(bs);
    }
    expect(t.join(" ")).not.toContain("USD 4.234,00");
  });

  it("lleva la línea de referencia con el total en Bs, la tasa con su unidad, la fuente y la fecha DE LA TASA", () => {
    const t = textos(FacturaDocument({ invoice: ves }));
    expect(t).toContain("Referencia: total Bs. 4.234,00 a tasa 36,5000 Bs./USD (BCV, 31/07/2026)");
    // Nunca la fecha de emisión en su lugar.
    expect(t.join(" ")).not.toContain("(BCV, 01/08/2026)");
  });

  it("sin fecha de la tasa guardada, la referencia la omite (no pone la de emisión)", () => {
    const t = textos(FacturaDocument({ invoice: { ...ves, fxRateValidOn: null } }));
    expect(t).toContain("Referencia: total Bs. 4.234,00 a tasa 36,5000 Bs./USD (BCV)");
  });

  it("el pie dice que los montos están en USD con la tasa de la factura y la regla del redondeo", () => {
    const pie = textos(FacturaDocument({ invoice: ves })).join("");
    expect(pie).toContain(
      "Los montos se expresan en USD, convertidos con la tasa de esta nota de entrega (emitida en VES). Las cifras en USD se redondean por renglón; prevalece el total.",
    );
    expect(pie).not.toContain("Los montos se expresan en VES.");
  });

  it("redondeo por renglón: tres líneas de 10 Bs a 36,5 suman USD 0,81 y la base sale USD 0,82; el pie lo explica", () => {
    const tres = mkFactura({
      currency: "VES",
      fxRate: 36.5,
      base: 30,
      total: 30,
      lines: [
        { desc: "A", qty: 1, unitPrice: 10 },
        { desc: "B", qty: 1, unitPrice: 10 },
        { desc: "C", qty: 1, unitPrice: 10 },
      ],
    });
    const t = textos(FacturaDocument({ invoice: tres }));
    // 10 / 36,5 = 0,2739… → 0,27 por línea; 30 / 36,5 = 0,8219… → 0,82.
    expect(t.filter((x) => x === "USD 0,27")).toHaveLength(6); // precio y monto de 3 líneas
    expect(t.filter((x) => x === "USD 0,82").length).toBeGreaterThanOrEqual(2); // subtotal y total
    expect(t.join("")).toContain("Las cifras en USD se redondean por renglón; prevalece el total.");
    // No es un descuadre: en bolívares las líneas sí suman la base.
    expect(t.join(" ")).not.toContain("Nota de control");
  });

  it("cantidad × precio no se recalcula en USD: el monto de la línea se convierte desde Bs", () => {
    // 3 × 10 Bs = 30 Bs → USD 0,82, aunque el precio sale USD 0,27 y 3 × 0,27 = 0,81.
    const f = mkFactura({ currency: "VES", fxRate: 36.5, base: 30, total: 30, lines: [{ desc: "X", qty: 3, unitPrice: 10 }] });
    const t = textos(FacturaDocument({ invoice: f }));
    expect(t).toContain("USD 0,27");
    expect(t).toContain("USD 0,82");
    expect(t).not.toContain("USD 0,81");
  });

  it("CNY: montos en USD con su tasa y referencia en yuanes con ¥/USD", () => {
    const cny = mkFactura({
      currency: "CNY",
      fxRate: 7.2,
      fxRateSource: "manual",
      fxRateValidOn: "2026-08-02",
      base: 720,
      total: 720,
      paid: 0,
      lines: [{ desc: "Flete", qty: 1, unitPrice: 720 }],
    });
    const t = textos(FacturaDocument({ invoice: cny }));
    expect(t).toContain("USD 100,00");
    expect(t).not.toContain("CNY 720,00");
    expect(t).toContain("Referencia: total ¥720,00 a tasa 7,2000 ¥/USD (manual, 02/08/2026)");
    expect(t.join("")).toContain("convertidos con la tasa de esta nota de entrega (emitida en CNY)");
  });

  it("anulada en VES: lo abonado sale en USD con la tasa, no en Bs", () => {
    const t = textos(FacturaDocument({ invoice: { ...ves, status: "anulada" } }));
    expect(t.join("")).toContain("Lo abonado (USD 58,00) no se descuenta de tu saldo pendiente");
    expect(t).not.toContain("Saldo pendiente");
  });

  it("descuadre en VES que en USD da lo mismo: la nota lo dice en Bs, con la diferencia", () => {
    // Líneas 3.650,10 Bs y base 3.650,00 Bs: en USD las dos dan 100,00.
    const d = mkFactura({
      currency: "VES",
      fxRate: 36.5,
      base: 3650,
      total: 3650,
      lines: [{ desc: "Flete", qty: 1, unitPrice: 3650.1 }],
    });
    const t = textos(FacturaDocument({ invoice: d }));
    expect(t).toContain(
      "Nota de control: la suma de las líneas (Bs. 3.650,10) no coincide con la base de la nota de entrega (Bs. 3.650,00); diferencia Bs. 0,10. Prevalece el total emitido.",
    );
    expect(t.join(" ")).not.toMatch(/\(USD 100,00\) no coincide/);
  });

  it("descuadre en USD: la nota conserva su texto en USD", () => {
    const d = mkFactura({ base: 2720, total: 2720, lines: [{ desc: "Flete", qty: 1, unitPrice: 2700 }] });
    const t = textos(FacturaDocument({ invoice: d }));
    expect(t).toContain(
      "Nota de control: la suma de las líneas (USD 2.700,00) no coincide con la base de la nota de entrega. Prevalece el total emitido.",
    );
  });

  it("no cambia lo guardado: los totales del cálculo siguen en la moneda de la factura", () => {
    const t = calcularTotales(ves);
    expect(t.total).toBe(4234);
    expect(t.balance).toBe(2117);
    expect(t.descuadre).toBe(false);
  });

  it("sin tasa: cada monto en Bs con «Sin tasa», nunca en USD ni con $", () => {
    const sin = mkFactura({ currency: "VES", fxRate: null, base: 5220, total: 5220, paid: 0, lines: [{ desc: "Flete", qty: 1, unitPrice: 5220 }] });
    const t = textos(FacturaDocument({ invoice: sin }));
    expect(t).toContain("Bs. 5.220,00 · Sin tasa");
    expect(t).toContain("Referencia: total Bs. 5.220,00 · Sin tasa");
    expect(t.join(" ")).not.toMatch(/USD 5\.220|\$5\.220/);
    expect(t.join("")).toContain(
      "Nota de entrega emitida en VES sin tasa de cambio registrada: los montos se expresan en VES.",
    );
  });

  it("USDT va en USD 1:1, sin línea de referencia", () => {
    const usdt = mkFactura({ currency: "USDT", base: 80, total: 80, lines: [{ desc: "Flete", qty: 1, unitPrice: 80 }] });
    const t = textos(FacturaDocument({ invoice: usdt }));
    expect(t).toContain("USD 80,00");
    expect(t.join(" ")).not.toContain("USDT 80,00");
    expect(t.some((x) => x.startsWith("Referencia:"))).toBe(false);
    expect(t.join("")).toContain("Los montos se expresan en USD (nota de entrega emitida en USDT, 1:1).");
  });

  it("USD queda igual que antes y sin línea de referencia", () => {
    const t = textos(FacturaDocument({ invoice: mkFactura() }));
    expect(t).toContain("USD 2.720,00");
    expect(t.some((x) => x.startsWith("Referencia:"))).toBe(false);
    expect(t.join("")).toContain("Los montos se expresan en USD.");
  });

  it("papelEnDolares: la referencia omite fuente y fecha si no se conocen", () => {
    const p = papelEnDolares({ currency: "VES", fxRate: 36.5, fxRateSource: null, fxRateValidOn: null, total: 3650 });
    expect(p.referencia).toBe("Referencia: total Bs. 3.650,00 a tasa 36,5000 Bs./USD");
    expect(p.monto(3650)).toBe("USD 100,00");
  });
});
