// @vitest-environment node
/**
 * SDD-0281 · Los CSV del carril comercial.
 *
 * Lo que se prueba es que el archivo diga lo MISMO que la pantalla: etiquetas
 * en español (no enums de Postgres), el saldo y el vencimiento derivados con
 * los mismos helpers que pinta la UI, y el BOM que evita que Excel en Windows
 * destroce los acentos de los nombres de cliente.
 */

import { describe, it, expect, vi } from "vitest";
import { execFileSync } from "node:child_process";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tasaPersistible } from "@/lib/shared/fx";
import { listInvoices } from "@/lib/studio/invoice-queries";
import { buildCsv, csvCell } from "../csv";
import {
  ESTIMADOS_CSV_HEADERS,
  FACTURAS_CSV_HEADERS,
  buildEstimadosCsv,
  buildFacturasCsv,
  estimadosCsvFilename,
  facturasCsvFilename,
} from "../comercial-csv";
import type { Invoice } from "@/lib/studio/invoice-types";
import type { Quote } from "@/lib/studio/quote-types";

const BOM = "﻿";

function mkQuote(over: Partial<Quote> = {}): Quote {
  return {
    id: "q1",
    tenant_id: "t1",
    quote_code: "EST-2026-0001",
    client_markbox: "DTD-1234",
    client_name: "Importadora Ñandú, C.A.",
    service: "consolidado_lcl",
    origin: "Yiwu",
    destination: "Puerto Cabello",
    cbm: 3.4,
    weight_kg: 820,
    boxes: 12,
    packaging: "ninguno",
    rate_per_cbm: 800,
    flat_rate: null,
    rate_used_id: null,
    subtotal_usd: 2720,
    packaging_cost: 0,
    total_usd: 2720,
    status: "sent",
    valid_until: "2026-09-01",
    sent_at: null,
    accepted_at: null,
    converted_to_shipment_id: null,
    sales_order_id: null,
    notes: null,
    prospect_name: null,
    prospect_email: null,
    prospect_whatsapp: null,
    nota: null,
    source: "studio",
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
    deleted_at: null,
    ...over,
  } as Quote;
}

function mkInvoice(over: Partial<Invoice> = {}): Invoice {
  return {
    id: "i1",
    tenant_id: "t1",
    invoice_code: "F-2026-0001",
    client_markbox: "DTD-1234",
    client_name: "Importadora Ñandú, C.A.",
    shipment_id: null,
    shipment_code: "SHP-2026-0007",
    currency: "USD",
    fx_rate: null,
    iva_rate: 0,
    iva_mode: null,
    base_amount: 2720,
    iva_amount: 0,
    total_amount: 2720,
    status: "emitida",
    issued_at: "2026-08-01",
    due_date: "2026-08-31",
    paid_amount: 0,
    last_payment_at: null,
    lines: [{ desc: "Flete", qty: 3.4, unitPrice: 800 }],
    notes: null,
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
    deleted_at: null,
    ...over,
  } as Invoice;
}

/**
 * Parte el CSV en filas y celdas, respetando comillas (RFC 4180).
 *
 * ⚠️ Un `split(",")` a secas NO sirve y no es un detalle del test: los nombres
 * de cliente reales llevan coma ("Importadora Ñandú, C.A."), la celda sale
 * entrecomillada, y el split parte la fila de más y corre todas las columnas.
 * El primer intento de este archivo hacía justamente eso y daba cinco fallos
 * que parecían del código y eran del test.
 */
function filas(csv: string): string[][] {
  const out: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let enComillas = false;

  const texto = csv.startsWith(BOM) ? csv.slice(1) : csv;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          celda += '"';
          i++;
        } else enComillas = false;
      } else celda += c;
      continue;
    }
    if (c === '"') enComillas = true;
    else if (c === ",") {
      fila.push(celda);
      celda = "";
    } else if (c === "\r" && texto[i + 1] === "\n") {
      fila.push(celda);
      out.push(fila);
      fila = [];
      celda = "";
      i++;
    } else celda += c;
  }
  fila.push(celda);
  out.push(fila);
  return out;
}

describe("primitiva csv", () => {
  it("entrecomilla sólo cuando hace falta y duplica las comillas internas", () => {
    expect(csvCell("simple")).toBe("simple");
    expect(csvCell("con, coma")).toBe('"con, coma"');
    expect(csvCell('dice "hola"')).toBe('"dice ""hola"""');
    expect(csvCell("salto\nlínea")).toBe('"salto\nlínea"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(0)).toBe("0");
  });

  it("el documento arranca con BOM y separa filas con CRLF", () => {
    const csv = buildCsv(["a", "b"], [["1", "2"]]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toBe(`${BOM}a,b\r\n1,2`);
  });
});

describe("buildEstimadosCsv", () => {
  it("respeta las cabeceras del contrato y una fila por estimado", () => {
    const csv = buildEstimadosCsv([mkQuote(), mkQuote({ quote_code: "EST-2026-0002" })]);
    const f = filas(csv);
    expect(f[0].join(",")).toBe(ESTIMADOS_CSV_HEADERS.join(","));
    expect(f).toHaveLength(3);
  });

  it("traduce estado y servicio a lo que el usuario lee en pantalla", () => {
    const csv = buildEstimadosCsv([mkQuote({ status: "accepted" })]);
    expect(csv).not.toContain("accepted");
    expect(csv).not.toContain("consolidado_lcl");
    expect(csv).toContain("Aceptada");
  });

  it("el nombre con ñ viaja intacto y detrás del BOM", () => {
    const csv = buildEstimadosCsv([mkQuote()]);
    expect(csv.startsWith(BOM)).toBe(true);
    // El nombre lleva coma, así que además tiene que salir entrecomillado.
    expect(csv).toContain('"Importadora Ñandú, C.A."');
  });

  it("distingue el null del cero: sin tarifa fija la celda va vacía", () => {
    const f = filas(buildEstimadosCsv([mkQuote({ flat_rate: null, packaging_cost: 0 })]));
    const i = ESTIMADOS_CSV_HEADERS.indexOf("tarifa_fija");
    const j = ESTIMADOS_CSV_HEADERS.indexOf("costo_embalaje_usd");
    expect(f[1][i]).toBe("");
    expect(f[1][j]).toBe("0.00");
  });

  it("dice SI/NO en vez de escupir el uuid del embarque", () => {
    const i = ESTIMADOS_CSV_HEADERS.indexOf("convertido_a_embarque");
    const conv = filas(buildEstimadosCsv([mkQuote({ converted_to_shipment_id: "uuid-1" })]));
    const sin = filas(buildEstimadosCsv([mkQuote()]));
    expect(conv[1][i]).toBe("Sí");
    expect(sin[1][i]).toBe("No");
    expect(conv.join("")).not.toContain("uuid-1");
  });

  it("marca de dónde salió el estimado (calculadora web vs Studio)", () => {
    const i = ESTIMADOS_CSV_HEADERS.indexOf("origen_del_estimado");
    expect(filas(buildEstimadosCsv([mkQuote({ source: "web" })]))[1][i]).toBe(
      "Calculadora web",
    );
    expect(filas(buildEstimadosCsv([mkQuote()]))[1][i]).toBe("Studio");
  });

  it("sin estimados deja el archivo con sólo la cabecera (no vacío)", () => {
    expect(buildEstimadosCsv([])).toBe(BOM + ESTIMADOS_CSV_HEADERS.join(","));
  });
});

describe("buildFacturasCsv", () => {
  it("respeta las cabeceras del contrato", () => {
    const f = filas(buildFacturasCsv([mkInvoice()]));
    expect(f[0].join(",")).toBe(FACTURAS_CSV_HEADERS.join(","));
  });

  it("calcula el saldo, no lo lee de una columna que no existe", () => {
    const i = FACTURAS_CSV_HEADERS.indexOf("saldo");
    const f = filas(buildFacturasCsv([mkInvoice({ total_amount: 2720, paid_amount: 720 })]));
    expect(f[1][i]).toBe("2000.00");
  });

  it("🔴 los montos van SIN separador de miles, para que Excel los sume", () => {
    // `fmtAmount` daría "2,720.00" y Excel lee esa celda como TEXTO: la columna
    // deja de poderse sumar, que es para lo que alguien baja este archivo.
    // (Y de paso la coma obligaría a entrecomillar cada monto.)
    const csv = buildFacturasCsv([mkInvoice({ total_amount: 2720 })]);
    expect(csv).toContain("2720.00");
    expect(csv).not.toContain("2,720.00");
  });

  it("🔴 `vencida` es columna aparte y NO pisa el estado real", () => {
    // La DB guarda `emitida`; el vencimiento se deriva de la fecha. Aplastarlos
    // en una celda perdería el estado con el que la factura vive en el sistema.
    const iEstado = FACTURAS_CSV_HEADERS.indexOf("estado");
    const iVenc = FACTURAS_CSV_HEADERS.indexOf("vencida");
    const f = filas(
      buildFacturasCsv([mkInvoice({ status: "emitida", due_date: "2020-01-01" })]),
    );
    expect(f[1][iEstado]).toBe("Emitida");
    expect(f[1][iVenc]).toBe("Sí");
  });

  it("una factura pagada nunca sale como vencida aunque la fecha pasó", () => {
    const iVenc = FACTURAS_CSV_HEADERS.indexOf("vencida");
    const f = filas(
      buildFacturasCsv([
        mkInvoice({ status: "pagada", due_date: "2020-01-01", paid_amount: 2720 }),
      ]),
    );
    expect(f[1][iVenc]).toBe("No");
  });

  it("no escupe enums crudos de Postgres", () => {
    const csv = buildFacturasCsv([mkInvoice({ status: "anulada" })]);
    expect(csv).toContain("Anulada");
    expect(csv).not.toContain("anulada,");
  });
});

describe("nombres de archivo", () => {
  it("llevan la fecha para que dos descargas no se pisen", () => {
    expect(estimadosCsvFilename("2026-08-23")).toBe("estimados-2026-08-23.csv");
    expect(facturasCsvFilename("2026-08-23")).toBe("facturas-2026-08-23.csv");
  });
});


/** Lector independiente: CSV real, incluidos comas, comillas y saltos en campos. */
function leerCsv(csv: string): string[][] {
  return JSON.parse(execFileSync("python", ["-c",
    "import csv,io,json,sys; print(json.dumps(list(csv.reader(io.StringIO(sys.stdin.read().lstrip('\\ufeff'))))))",
  ], { input: csv, encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } }));
}

/** Comparación decimal exacta; no convierte el CSV a double para ocultar pérdida. */
function unidades8(literal: string): bigint {
  const [entero, fraccion = ""] = literal.split(".");
  expect(fraccion.length).toBeLessThanOrEqual(8);
  return BigInt(entero) * 100_000_000n + BigInt(fraccion.padEnd(8, "0"));
}

describe("SDD-0687 · tasa de factura en archivo máquina", () => {
  it("no depende de formateadores de locale: controles negativos activos", () => {
    const prohibido = () => { throw new Error("Locale prohibido en serialización"); };
    const intl = vi.spyOn(Intl, "NumberFormat").mockImplementation(prohibido);
    const numero = vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(prohibido);
    try {
      expect(() => new Intl.NumberFormat("es-VE")).toThrow("Locale prohibido");
      expect(() => (12.34567891).toLocaleString()).toThrow("Locale prohibido");
      expect(filas(buildFacturasCsv([mkInvoice({ fx_rate: 12.34567891 })]))[1][7]).toBe("12.34567891");
    } finally {
      intl.mockRestore(); numero.mockRestore();
    }
  });
  it.each([
    [0.00000001, "0.00000001"], [0.004, "0.004"],
    [12.34567891, "12.34567891"], [1.2345678, "1.2345678"],
    [0.0000001, "0.0000001"], [0.01, "0.01"], [12.5, "12.50"],
    [1234.5, "1234.50"], [1, "1.00"], [999999999999, "999999999999.00"],
    [999999999999.99, "999999999999.99"],
    [123456789.12345678, "123456789.12345678"],
    [0, "0.00"], [-0, "0.00"], [null, ""],
  ] as const)("exporta %s como %s sin cambiar otras columnas", (rate, literal) => {
    const original = mkInvoice({ fx_rate: rate, currency: "VES", status: "borrador", due_date: null,
      client_name: 'Cliente ficticio, "prueba"\nsegunda línea', client_markbox: "00123",
      base_amount: 1234.56, iva_amount: 197.53, total_amount: 1432.09, paid_amount: 12.34 });
    const copia = structuredClone(original);
    const csv = buildFacturasCsv([original, mkInvoice({ invoice_code: "F-2", fx_rate: null })]);
    const rows = leerCsv(csv);
    const referencia = leerCsv(buildFacturasCsv([{ ...original, fx_rate: null },
      mkInvoice({ invoice_code: "F-2", fx_rate: null })]));
    expect(rows).toHaveLength(3);
    expect(rows.every(row => row.length === 18)).toBe(true);
    expect(rows[0]).toEqual([...FACTURAS_CSV_HEADERS]);
    expect(rows[1][7]).toBe(literal);
    expect(rows[1]).toEqual(["F-2026-0001", "Borrador", "No", original.client_name,
      "00123", "SHP-2026-0007", "VES", literal, "1234.56", "0", "197.53",
      "1432.09", "12.34", "1419.75", "2026-08-01", "", "", "2026-08-01"]);
    referencia[1][7] = literal;
    expect(rows).toEqual(referencia);
    expect(rows[1][3]).toBe(original.client_name);
    expect(rows[1][4]).toBe("00123");
    expect(rows[1].slice(8, 14)).toEqual(["1234.56", "0", "197.53", "1432.09", "12.34", "1419.75"]);
    expect(original).toEqual(copia);
    if (rate !== null) {
      expect(literal).toMatch(/^\d+\.\d{2,8}$/);
      expect(literal).not.toMatch(/[,eE\s]/);
      expect(Number(literal)).toBe(rate === 0 ? 0 : rate);
      const decimalRecibido = rate < 0.000001 ? rate.toFixed(8) : String(rate);
      expect(unidades8(literal)).toBe(unidades8(decimalRecibido));

    }
  });

  it("detecta los dos regresores: dinero a dos decimales y localización humana", () => {
    const rates = [0.00000001, 0.004, 12.34567891, 1234.5];
    const rows = leerCsv(buildFacturasCsv(rates.map(fx_rate => mkInvoice({ fx_rate }))));
    rates.forEach((rate, index) => {
      const celda = rows[index + 1][7];
      expect(Number(celda)).toBe(rate);
      expect(celda).not.toBe(rate.toLocaleString("es-VE"));
      if (rate !== 1234.5) expect(Number(rate.toFixed(2))).not.toBe(rate);
    });
  });

  it("expone el límite number anterior al export, sin inventar dígitos perdidos", () => {
    const enDb = "999999999999.12345678";
    const recibido = Number(enDb);
    expect(String(recibido)).toBe("999999999999.1234");
    const celda = leerCsv(buildFacturasCsv([mkInvoice({ fx_rate: recibido })]))[1][7];
    expect(celda).toBe("999999999999.1234");
    expect(Number(celda)).toBe(recibido);
    expect(celda).not.toBe(enDb);
  });
});


describe("Facturación: consulta compartida por F18 y export", () => {
  it("conserva en el CSV la tasa persistible recibida por listInvoices", async () => {
    const tasas = ["0.00000001", "0.004", "12.34567891", "1234.50"];
    const data = tasas.map((fx_rate, n) => ({ ...mkInvoice({ invoice_code: `F-${n}` }), fx_rate }));
    const query = {
      select: () => query, is: () => query, order: () => query, limit: () => query,
      then: (resolve: (r: { data: typeof data; error: null }) => unknown) => resolve({ data, error: null }),
    };
    // Doble limitado a lectura; no contiene insert/update/rpc ni credenciales.
    const cliente = { from: () => query } as unknown as SupabaseClient;
    const dto = await listInvoices(cliente);
    const rows = leerCsv(buildFacturasCsv(dto));
    expect(dto).toHaveLength(4);
    dto.forEach((invoice, n) => {
      expect(invoice.fx_rate).toBe(tasaPersistible(tasas[n]));
      expect(Number(rows[n + 1][7])).toBe(invoice.fx_rate);
      expect(rows[n + 1][7]).toBe(["0.00000001", "0.004", "12.34567891", "1234.50"][n]);
    });
  });
});


describe("serialización CSV: identidad con contrato aprobado", () => {
  it.each([
    undefined, null, 0, -0, NaN, Infinity, -Infinity,
    1e-8, 0.004, 12.34567891, 123456789.12345678, 999999999999.99,
    0.000000005, -0.000000005, 0.000000001, -0.000000001,
    9.999999995, -9.999999995, 1.234567894, 1.234567895, 1.234567896, -1.234567895,
  ])("%s conserva la celda y las otras 17 columnas", rate => {
    const aprobado = new Intl.NumberFormat("en-US", {
      useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 8,
    });
    const esperado = rate == null ? "" : aprobado.format(Number.isFinite(rate) && rate !== 0 ? rate : 0);
    const invoice = mkInvoice({ fx_rate: rate, due_date: null });
    const row = leerCsv(buildFacturasCsv([invoice]))[1];
    expect(row[7]).toBe(esperado);
    expect(row[7]).not.toMatch(/[,eE]/);
    const resto = leerCsv(buildFacturasCsv([{ ...invoice, fx_rate: null }]))[1];
    resto[7] = esperado;
    expect(row).toEqual(resto);
  });
});
