/**
 * SDD-0556 · El comprobante imprimible de una factura anulada.
 *
 * Antes, una anulada con abono parcial salía con el pill «Vencida» o
 * «Pendiente» y su «Saldo pendiente» resaltado: el papel le decía al cliente
 * que debía una factura que ya no existe. Ahora el pill dice «Anulada», no hay
 * saldo y una nota dice qué pasa con lo pagado, con la misma indicación que el
 * resto del portal (`indicacionPagosEnAnuladas`).
 *
 * Se renderiza la página real con sus consultas simuladas. Las funciones puras
 * (`buildComprobante`, `estadoDelComprobante`) ya tienen su prueba; ésta fija
 * que la página las use y pinte lo que dicen.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { indicacionPagosEnAnuladas } from "@/lib/portal/saldo-de-cuenta";

const CLIENTE = {
  id: "c1",
  markbox: "DTD-8001",
  name: "Cliente Prueba",
  email: null,
  phone: null,
  address: null,
};

const h = vi.hoisted(() => ({ factura: null as unknown }));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getMyInvoice: async () => h.factura,
  getPortalClient: async () => CLIENTE,
}));
vi.mock("@/lib/studio/aliados/brand-resolve", async () => {
  const { DTD_BRAND } = await import("@/lib/shared/brand-context");
  return { resolveBrandForPortal: async () => DTD_BRAND };
});
// El logo no es lo que se prueba (y `next/image` no aporta nada en jsdom).
vi.mock("@/components/BrandMark", () => ({ BrandMark: () => <span>DTD Cargo</span> }));

import PortalComprobantePage from "./page";

/** Detalle de factura como lo devuelve `getMyInvoice`. */
function detalle(over: Record<string, unknown> = {}) {
  return {
    id: "inv-1",
    tenantId: "t1",
    clientRif: null,
    clientDocKind: null,
    code: "F-2026-0010",
    clientName: "Cliente Prueba",
    status: "emitida",
    currency: "USD",
    fxRate: null,
    ivaRate: 0,
    base: 1000,
    ivaAmount: 0,
    total: 1000,
    paid: 300,
    issuedAt: "2026-09-01",
    // Lejos en el futuro: el pill de una viva con saldo es «Pendiente».
    dueDate: "2099-12-31",
    lines: [{ desc: "Flete LCL", qty: 1, unitPrice: 1000 }],
    notes: null,
    shipmentId: null,
    shipmentCode: null,
    createdAt: "2026-09-01T00:00:00Z",
    ...over,
  };
}

const NOTA_ANULADA =
  "Esta factura está anulada: lo que pagaste en ella no se descuenta de tu saldo pendiente. " +
  `${indicacionPagosEnAnuladas({ singular: true, inicioDeFrase: true })}.`;

async function abrir(code = "F-2026-0010") {
  const ui = await PortalComprobantePage({ params: Promise.resolve({ code }) });
  render(ui);
}

afterEach(() => {
  cleanup();
  h.factura = null;
});

describe("/portal/facturas/[code]/comprobante de una anulada (SDD-0556)", () => {
  it("una anulada con abono: pill «Anulada», la nota de lo pagado y ningún saldo pendiente", async () => {
    h.factura = detalle({ status: "anulada" });
    await abrir();
    expect(screen.getByText("Anulada")).toBeInTheDocument();
    expect(screen.queryByText("Pendiente")).toBeNull();
    expect(screen.queryByText("Vencida")).toBeNull();
    expect(screen.getByText(NOTA_ANULADA)).toBeInTheDocument();
    expect(screen.queryByText("Saldo pendiente")).toBeNull();
    expect(screen.queryByText("USD 700,00")).toBeNull();
    // Lo pagado se sigue viendo.
    expect(screen.getByText("Pagado").parentElement).toHaveTextContent("USD 300,00");
  });

  it("una anulada sin pagos no lleva la nota", async () => {
    h.factura = detalle({ status: "anulada", paid: 0 });
    await abrir();
    expect(screen.getByText("Anulada")).toBeInTheDocument();
    expect(screen.queryByText(/lo que pagaste en ella/)).toBeNull();
    expect(screen.queryByText("Saldo pendiente")).toBeNull();
  });

  it("una viva con saldo sigue con «Pendiente» y su saldo, sin la nota de anulada", async () => {
    h.factura = detalle();
    await abrir();
    expect(screen.getByText("Pendiente")).toBeInTheDocument();
    expect(screen.getByText("Saldo pendiente").parentElement).toHaveTextContent("USD 700,00");
    expect(screen.queryByText(/lo que pagaste en ella/)).toBeNull();
    expect(screen.queryByText("Anulada")).toBeNull();
  });

  it("SDD-0745 · D7: el pie navy usa wine-on-dark y las etiquetas el gris AA", async () => {
    h.factura = detalle();
    const ui = await PortalComprobantePage({ params: Promise.resolve({ code: "F-2026-0010" }) });
    const { container } = render(ui);
    const slogan = screen.getByText("Con Confianza, de China a tu puerta.");
    expect(slogan.style.color).toBe("var(--doc-wine-on-dark)");
    const etiqueta = screen.getByText("Emisor");
    expect(etiqueta.style.color).toBe("var(--doc-ink-mute)");
    const hoja = container.querySelector("#portal-comprobante") as HTMLElement;
    expect(hoja).not.toBeNull();
    const paleta = (hoja.parentElement as HTMLElement).style;
    expect(paleta.getPropertyValue("--doc-ink-mute").trim()).toBe("#6B6B6B");
    expect(paleta.getPropertyValue("--doc-warning").trim()).toBe("#7A5A1F");
    expect(paleta.getPropertyValue("--doc-wine-on-dark").trim()).toBe("#D59FA7");
  });

  it("sin factura visible responde 404", async () => {
    await expect(abrir("F-NO-EXISTE")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("/portal/facturas/[code]/comprobante · rótulo de la tasa (SDD-0687 §19)", () => {
  it.each([
    ["bcv", "VES · Tasa (BCV) 36,5000"],
    ["manual", "VES · Tasa (manual) 36,5000"],
    [null, "VES · Tasa aplicada 36,5000"],
  ])("con fuente %s la moneda dice «%s»", async (fuente, texto) => {
    h.factura = detalle({ currency: "VES", fxRate: 36.5, fxRateSource: fuente });
    await abrir();
    expect(screen.getByText(texto)).toBeInTheDocument();
    if (fuente !== "bcv") expect(screen.queryByText(/BCV/)).toBeNull();
  });
});

describe("/portal/facturas/[code]/comprobante · en dólares, con la tasa (SDD-0687 §24)", () => {
  it("una factura VES con tasa: montos en USD y una línea de referencia con el total en Bs y la tasa", async () => {
    // 3.650 Bs a 36,5 = USD 100; pagado 1.825 Bs = USD 50; saldo USD 50.
    h.factura = detalle({
      currency: "VES",
      fxRate: 36.5,
      fxRateSource: "bcv",
      fxRateValidOn: "2026-08-31",
      base: 3650,
      total: 3650,
      paid: 1825,
      lines: [{ desc: "Flete LCL", qty: 1, unitPrice: 3650 }],
    });
    await abrir();
    expect(screen.getAllByText("USD 100,00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("USD 50,00")).toHaveLength(2);
    expect(screen.queryByText("VES 3.650,00")).toBeNull();
    expect(screen.queryByText("USD 3.650,00")).toBeNull();
    expect(
      screen.getByText("Referencia: total Bs. 3.650,00 a tasa 36,5000 Bs./USD (BCV, 31/08/2026)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Los montos se expresan en USD, convertidos con la tasa de esta factura (emitida en VES). Las cifras en USD se redondean por renglón; prevalece el total.",
      ),
    ).toBeInTheDocument();
  });

  it("sin fecha de la tasa guardada, la referencia la omite", async () => {
    h.factura = detalle({ currency: "VES", fxRate: 36.5, fxRateSource: "bcv", fxRateValidOn: null, base: 3650, total: 3650, paid: 0, lines: [] });
    await abrir();
    expect(screen.getByText("Referencia: total Bs. 3.650,00 a tasa 36,5000 Bs./USD (BCV)")).toBeInTheDocument();
  });

  it("sin tasa: cada monto en Bs con «Sin tasa», nunca en USD ni con $", async () => {
    h.factura = detalle({ currency: "VES", fxRate: null, base: 3650, total: 3650, paid: 0, lines: [] });
    await abrir();
    expect(screen.getAllByText("Bs. 3.650,00 · Sin tasa").length).toBeGreaterThan(0);
    expect(screen.getByText("Referencia: total Bs. 3.650,00 · Sin tasa")).toBeInTheDocument();
    expect(screen.queryByText(/USD 3\.650/)).toBeNull();
    expect(screen.queryByText(/\$3\.650/)).toBeNull();
  });

  it("una factura USD no lleva línea de referencia y su pie dice USD", async () => {
    h.factura = detalle();
    await abrir();
    expect(screen.queryByText(/^Referencia:/)).toBeNull();
    expect(screen.getByText("Los montos se expresan en USD.")).toBeInTheDocument();
  });
});
