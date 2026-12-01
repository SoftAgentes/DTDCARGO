import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

/**
 * ⏱️ I/O-BOUND: recorre `app/`, `lib/` y `components/` enteros (como
 * `fechas-contract.test.ts`).
 */
vi.setConfig({ testTimeout: 120_000 });

/**
 * Contrato de salida de cifras (SDD-0687, §6 y fila 4 de §5).
 *
 * Toda cifra que se muestra sale del formateador único (`lib/shared/cifras.ts`,
 * con su fachada `lib/money.ts`): `$1.234,50`. Fuera de ahí quedan prohibidos:
 *   - `enUS`: el literal `"en-US"` (`toLocaleString("en-US")`,
 *     `Intl.NumberFormat("en-US")`, un `locale: "en-US"` pasado a un
 *     formateador). Las fechas (`Intl.DateTimeFormat`, `toLocaleDateString`,
 *     `toLocaleTimeString`) no cuentan: las rige la SDD-0660.
 *   - `dolar`: `$${` en una plantilla, el `$` escrito a mano delante de una
 *     cifra interpolada (`$${n.toFixed(2)}`).
 *
 * Lo que falta está CONGELADO en `PENDIENTES`, con su cuenta exacta:
 *   - un archivo nuevo con alguna de las dos → rojo;
 *   - un archivo de la lista que SUMA ocurrencias → rojo;
 *   - un archivo que bajó (cuenta menor) y sigue con la cuenta vieja → rojo:
 *     bájale la cuenta o bórralo de la lista, así la lista nunca miente.
 *
 * Las pruebas (`*.test.*`, `*.spec.*`, `__tests__/`) no se recorren.
 */

type Cuenta = { enUS: number; dolar: number };

/** Lista congelada al 2026-12-01 (cierre de la fase 4). Solo puede bajar. */
const PENDIENTES: Record<string, Cuenta> = {
  // ── Fase 5: lo que sale del sistema (impresos, PDF, correos, WhatsApp, avisos) ──
  // Libros y comprobantes impresos para el contador: decisión 4 de §9.
  "app/studio/(app)/fiscal/_components/FiscalClient.tsx": { enUS: 1, dolar: 0 },
  "app/studio/(app)/fiscal/_components/WithholdingsView.tsx": { enUS: 1, dolar: 0 },
  "lib/studio/pdf/factura-pdf.tsx": { enUS: 1, dolar: 0 },
  "lib/studio/pdf/pdf-doc.tsx": { enUS: 1, dolar: 0 },
  "lib/studio/pdf/recibo-pdf.tsx": { enUS: 1, dolar: 0 },
  "lib/studio/receipts/receipt-template.ts": { enUS: 1, dolar: 0 },
  // Texto de WhatsApp del estimado (ya usa `fmtAmount`; el `$` se pone a mano).
  "lib/studio/quote-types.ts": { enUS: 0, dolar: 5 },
  // Correos y avisos.
  "lib/studio/estimado-lead-notify.ts": { enUS: 0, dolar: 3 },
  "lib/portal/referral-invite.ts": { enUS: 0, dolar: 2 },
  "lib/news/ceo-brief.ts": { enUS: 0, dolar: 2 },
  "lib/studio/agents/runtime/errors.ts": { enUS: 0, dolar: 2 },
  // Textos que se guardan en la base (notas y bitácora): cambiarlos no
  // reescribe los ya guardados; se decide con el resto de la fase 5.
  "app/studio/(app)/cn/actions.ts": { enUS: 0, dolar: 1 },
  "app/studio/(app)/cotizador/actions.ts": { enUS: 0, dolar: 1 },
  "lib/studio/destination-change.ts": { enUS: 0, dolar: 1 },

  // ── Fase 6: Portal, móvil, enlace de proveedores y web pública ──
  // Decisión 10 de §9: el enlace de proveedores usa el idioma del proveedor a propósito.
  "app/p/[token]/provider-format.ts": { enUS: 1, dolar: 0 },
  "app/p/[token]/PackingListFormSection.tsx": { enUS: 4, dolar: 0 },
  "app/portal/(app)/compras/[code]/page.tsx": { enUS: 2, dolar: 0 },
  "app/portal/(app)/compras/[code]/_components/PackingListDelProveedor.tsx": { enUS: 2, dolar: 0 },
  "app/portal/(app)/envios/[code]/_components/PortalShipmentDetailNorte.tsx": { enUS: 1, dolar: 0 },
  "app/portal/(app)/facturas/[code]/aceptar/page.tsx": { enUS: 1, dolar: 0 },
  "app/portal/(app)/facturas/[code]/_components/PendingInvoiceGate.tsx": { enUS: 1, dolar: 0 },
  "app/portal/_components/ReferralShareActions.tsx": { enUS: 0, dolar: 1 },
  "app/m/erp/_components/MobileErpClient.tsx": { enUS: 0, dolar: 1 },
  "lib/calculadora.ts": { enUS: 0, dolar: 3 },
  "lib/public/cotizador-flete.ts": { enUS: 1, dolar: 1 },
  "components/CalculadoraForm.tsx": { enUS: 1, dolar: 5 },
  "components/FclCalculator.tsx": { enUS: 1, dolar: 1 },
  "components/TarifasTabs.tsx": { enUS: 1, dolar: 0 },
  // Importador de documentos: formatea según el idioma de la persona (es, zh, en).
  "components/document-import/DocumentCalculator.tsx": { enUS: 3, dolar: 0 },
  "components/document-import/DocumentEditor.tsx": { enUS: 4, dolar: 0 },
};

/** El formateador único y su fachada: ahí vive el formato, no se recorren. */
const FORMATEADORES = ["lib/shared/cifras.ts", "lib/money.ts"];

/**
 * Lectores de archivos de terceros (§6, riesgo R6): leen el formato del BCV,
 * del extracto del socio o del documento importado. No muestran cifras y no
 * se tocan; quedan fuera del recorrido.
 */
const LECTORES_AJENOS = [
  "lib/studio/fx/bcv-parser.ts",
  "lib/studio/partner-finance/statement-parser.ts",
  "lib/studio/document-import/extract.ts",
];

const RAICES = ["app", "lib", "components"];

const EN_US = /["'`]en-US["'`]/g;
const FECHA_EN_US =
  /(?:Intl\.DateTimeFormat|toLocaleDateString|toLocaleTimeString)\(\s*["'`]en-US["'`]/g;
const DOLAR = /\$\$\{/g;

/**
 * Quita comentarios. El de línea solo si `//` no va detrás de `:` (una URL
 * `https://` no es comentario).
 */
function sinComentarios(texto: string): string {
  return texto.replace(/(^|[^:\\])\/\/.*$/gm, "$1").replace(/\/\*[\s\S]*?\*\//g, "");
}

function contar(texto: string): Cuenta {
  const codigo = sinComentarios(texto).replace(FECHA_EN_US, "");
  return {
    enUS: codigo.match(EN_US)?.length ?? 0,
    dolar: codigo.match(DOLAR)?.length ?? 0,
  };
}

function fuentes(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === "__tests__") continue;
      fuentes(rel, acc);
    } else if (/\.(tsx?|jsx?|mjs|cjs)$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) {
      acc.push(rel);
    }
  }
  return acc;
}

const FUERA = new Set([...FORMATEADORES, ...LECTORES_AJENOS]);

describe("contrato de salida de cifras · SDD-0687", () => {
  it("el patrón reconoce las formas de formatear a mano (y no otras)", () => {
    expect(contar('n.toLocaleString("en-US", { maximumFractionDigits: 2 })')).toEqual({ enUS: 1, dolar: 0 });
    expect(contar("new Intl.NumberFormat('en-US').format(n)")).toEqual({ enUS: 1, dolar: 0 });
    expect(contar('n.toLocaleString(\n  "en-US",\n  {},\n)')).toEqual({ enUS: 1, dolar: 0 });
    expect(contar('formatCbm(v, { locale: "en-US" })')).toEqual({ enUS: 1, dolar: 0 });
    expect(contar('n.toLocaleString(es ? "es-VE" : "en-US")')).toEqual({ enUS: 1, dolar: 0 });
    expect(contar("const s = `$${n.toFixed(2)}`;")).toEqual({ enUS: 0, dolar: 1 });
    expect(contar("const s = `US$${total}`;")).toEqual({ enUS: 0, dolar: 1 });
    // Lo que no cuenta: fechas, comentarios, el formateador y una URL.
    expect(contar('new Intl.DateTimeFormat("en-US", { timeZone })')).toEqual({ enUS: 0, dolar: 0 });
    expect(contar('d.toLocaleDateString("en-US")')).toEqual({ enUS: 0, dolar: 0 });
    expect(contar('// n.toLocaleString("en-US")\n/* `$${n}` */')).toEqual({ enUS: 0, dolar: 0 });
    expect(contar("const s = fmtUsd(n); const t = `${fmtUsd(n)}/CBM`;")).toEqual({ enUS: 0, dolar: 0 });
    expect(contar('const u = "https://x.test"; const v = `$${n}`;')).toEqual({ enUS: 0, dolar: 1 });
  });

  it("las excepciones fijas existen (la lista no se pudre)", () => {
    for (const archivo of [...FUERA]) {
      expect(existsSync(join(process.cwd(), archivo)), archivo).toBe(true);
    }
  });

  it("ninguna cifra en en-US ni `$` a mano fuera de la lista congelada, y la lista solo baja", () => {
    const encontrados = new Map<string, Cuenta>();
    for (const raiz of RAICES) {
      for (const archivo of fuentes(raiz)) {
        if (FUERA.has(archivo)) continue;
        const cuenta = contar(readFileSync(join(process.cwd(), archivo), "utf8"));
        if (cuenta.enUS || cuenta.dolar) encontrados.set(archivo, cuenta);
      }
    }

    const nuevos: string[] = [];
    const crecieron: string[] = [];
    for (const [archivo, cuenta] of encontrados) {
      const permitido = PENDIENTES[archivo];
      if (!permitido) {
        nuevos.push(
          `${archivo} ${JSON.stringify(cuenta)} → usa fmtUsd, fmtMonto o fmtNumero (lib/shared/cifras.ts)`,
        );
      } else if (cuenta.enUS > permitido.enUS || cuenta.dolar > permitido.dolar) {
        crecieron.push(`${archivo}: ${JSON.stringify(cuenta)} > ${JSON.stringify(permitido)}`);
      }
    }
    const desactualizados = Object.entries(PENDIENTES)
      .filter(([archivo, permitido]) => {
        const real = encontrados.get(archivo) ?? { enUS: 0, dolar: 0 };
        return real.enUS < permitido.enUS || real.dolar < permitido.dolar;
      })
      .map(([archivo]) => `${archivo}: ya bajó; actualiza o borra su línea en PENDIENTES`);

    expect({ nuevos, crecieron, desactualizados }).toEqual({
      nuevos: [],
      crecieron: [],
      desactualizados: [],
    });
  });

  it("la cuenta congelada es la que dice la spec (§16): 30 archivos, 29 en-US y 29 `$${`", () => {
    const valores = Object.values(PENDIENTES);
    expect({
      archivos: valores.length,
      enUS: valores.reduce((s, c) => s + c.enUS, 0),
      dolar: valores.reduce((s, c) => s + c.dolar, 0),
    }).toEqual({ archivos: 30, enUS: 29, dolar: 29 });
  });
});
