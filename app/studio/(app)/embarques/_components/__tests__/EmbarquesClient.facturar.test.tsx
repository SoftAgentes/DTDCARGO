/**
 * SDD-0674 · EXC-0674 → SDD-0690 → SDD-0718 — render de «Facturar» en Embarques.
 *  - Solo aparece en un contenedor de la lista y solo si la página pasó `facturacion`.
 *  - SDD-0718: «Facturar» no emite. Abre la previsualización flotante (montos guardados de la
 *    pre-orden, con IVA); «Editar ítems y precios» abre una segunda ventana encima que guarda en la
 *    pre-orden; «Facturar» abre el último sí, y solo «Sí, emitir» emite, con la `write_version` vista.
 *  - Un cliente sin pre-orden abre el editor directo y, al guardar, la crea (§4). Ya no se teclea el
 *    total (0564). «Facturar todo» abre la lista de pendientes con «Revisar» (§5).
 *  - Un cliente ya facturado muestra su factura.
 * Datos inventados.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShipmentListRow } from "@/lib/studio/shipment-queries";
import type {
  ContenedoresDeEmbarques,
  MontoAcumulado,
  MontosDeContenedores,
} from "@/lib/studio/embarques-contenedores";
import type { FacturacionExc0674 } from "@/lib/studio/exc0674";
import { calcInvoiceTotals, type InvoiceLine } from "@/lib/studio/invoice-types";
import type { PreordenParaFacturar } from "../../preorden-actions";

vi.mock("../../../facturacion/catalogo-actions", () => {
  const activos = [
    { id: "00000000-0000-4000-8000-000000000001", code: "DDP", name: "Flete DDP", price: 100, currency: "USD", kind: "Flete", unit: "m³" },
    { id: "00000000-0000-4000-8000-000000000003", code: "VOL", name: "Escalonado", price: 40, currency: "USD", kind: "Flete", unit: "m³",
      tramos: [{ desde: 3, precio: 35 }, { desde: 5, precio: 30 }] },
    { id: "00000000-0000-4000-8000-000000000002", code: "SEG", name: "Seguro", price: 10, currency: "USD", kind: "Servicio", unit: "servicio" },
  ];
  const historico = { id: "00000000-0000-4000-8000-000000000004", code: "HIST", name: "Flete histórico", price: 35, currency: "USD", kind: "Flete", unit: "m³",
    tramos: [{ desde: 3, precio: 35 }] };
  return {
    leerCatalogo: async (_moneda: string, incluirIds: string[] = []) => ({
      ok: true,
      dato: [...activos, ...(incluirIds.includes(historico.id) ? [historico] : [])],
    }),
  };
});

const mocks = vi.hoisted(() => ({
  accion: vi.fn(),
  accionPreordenes: vi.fn(),
  leer: vi.fn(),
  guardar: vi.fn(),
  crear: vi.fn(),
  show: vi.fn(),
}));

vi.mock("../ShipmentDetailDrawer", () => ({ ShipmentDetailDrawer: () => null }));
vi.mock("../../facturar-actions", () => ({
  facturarExc0674Action: (...a: unknown[]) => mocks.accion(...a),
  emitirPreordenesExc0674Action: (...a: unknown[]) => mocks.accionPreordenes(...a),
}));
vi.mock("../../preorden-actions", () => ({
  leerPreordenesExc0674Action: (...a: unknown[]) => mocks.leer(...a),
  guardarPreordenExc0674Action: (...a: unknown[]) => mocks.guardar(...a),
  crearPreordenExc0674Action: (...a: unknown[]) => mocks.crear(...a),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: mocks.show, success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

const { EmbarquesClient } = await import("../EmbarquesClient");

const IVA = { ivaOn: true, ivaRate: 16 };

/** Una pre-orden como la devuelve la lectura: los montos guardados salen de `calcInvoiceTotals`. */
function preorden(
  invoiceId: string,
  invoiceCode: string,
  clientMarkbox: string,
  lines: InvoiceLine[],
  writeVersion = "3",
): PreordenParaFacturar {
  const t = calcInvoiceTotals({ lines, ivaRate: IVA.ivaRate, ivaOn: IVA.ivaOn });
  return {
    invoiceId,
    invoiceCode,
    writeVersion,
    clientMarkbox,
    clientName: clientMarkbox,
    currency: "USD",
    lines,
    base: t.base,
    iva: t.iva,
    total: t.total,
    ivaRate: IVA.ivaRate,
    ivaEdicion: IVA,
    cuadra: true,
  };
}

// 129,53 + 16 % = 150,25: el total de la pre-orden de los datos del 0690.
const PO_I1 = preorden("i1", "F-PO-1", "DTD-1001", [{ desc: "Flete DDP", qty: 1, unitPrice: 129.53 }]);
const PO_I2 = preorden("i2", "F-PO-2", "DTD-1002", [{ desc: "Flete DDP", qty: 2, unitPrice: 8.62 }]);
const LEIDAS: Record<string, PreordenParaFacturar> = { i1: PO_I1, i2: PO_I2 };

function envio(id: string, over: Partial<ShipmentListRow> = {}): ShipmentListRow {
  return {
    id,
    code: `S-${id}`,
    client_name: "Cliente Uno",
    client_markbox: "DTD-1001",
    origin: "Yiwu",
    destination: "La Guaira",
    shipment_service: "puerta_a_puerta_DDP",
    status: "in_transit",
    weight_kg: null,
    volume_m3: 1,
    created_at: "2026-10-02T10:00:00Z",
    ...over,
  };
}

const ENVIOS = [
  envio("a1"),
  envio("a2", { volume_m3: 2 }),
  envio("b1", { client_name: "Cliente Dos", client_markbox: "DTD-1002" }),
  envio("z1", { client_name: "Cliente Tres", client_markbox: "DTD-1003" }),
];

const DATOS: ContenedoresDeEmbarques = {
  contenedores: [
    { id: "c64", ref: "DTD-CONSOL-0002", containerNo: null, numeroDtd: 64, status: "zarpado", naviera: null, eta: null, createdAt: "2026-09-29T00:00:00Z" },
    { id: "c65", ref: "DTD-CONSOL-0003", containerNo: null, numeroDtd: 65, status: "consolidando", naviera: null, eta: null, createdAt: "2026-11-10T00:00:00Z" },
  ],
  porEmbarque: { a1: "c64", a2: "c64", b1: "c64", z1: "c65" },
  cajasPorEmbarque: { a1: 10, a2: 5, b1: 3, z1: 8 },
};

const FACTURACION: FacturacionExc0674 = { estado: "lista", contenedores: ["c64"], facturados: {} };

afterEach(cleanup);
beforeEach(() => {
  mocks.accion.mockReset();
  mocks.accionPreordenes.mockReset();
  mocks.leer.mockReset();
  mocks.guardar.mockReset();
  mocks.crear.mockReset();
  mocks.show.mockReset();
  mocks.accionPreordenes.mockResolvedValue({
    ok: true,
    facturas: [{ clientMarkbox: "DTD-1001", invoiceCode: "F-PO-1", totalUsd: 150.25 }],
  });
  mocks.accion.mockResolvedValue({ ok: true, facturas: [{ clientMarkbox: "DTD-1001", invoiceCode: "F-TEST-1", totalUsd: 1234.56 }] });
  mocks.leer.mockImplementation(async (_c: string, ids: string[]) => ({
    ok: true,
    preordenes: ids.map((id) => LEIDAS[id]),
    ivaNueva: IVA,
  }));
});

// Cliente Uno tiene pre-orden (precio del Excel); Cliente Dos no tiene precio.
const MONTOS_PO: MontosDeContenedores = {
  estado: "lista",
  porEmbarque: { a1: conDocumento("i1", "F-PO-1", 150.25, true) },
};

function region(nombre: string): HTMLElement {
  return screen.getByRole("region", { name: nombre });
}

/** Abre el contenedor si está cerrado (con una búsqueda la vista ya lo abre sola). */
async function abrir(nombre: string) {
  const cabecera = within(region(nombre)).getAllByRole("button")[0];
  if (cabecera.getAttribute("aria-expanded") !== "true") await userEvent.click(cabecera);
  const vista = within(region(nombre)).queryByRole("button", { name: "Facturación" });
  if (vista) await userEvent.click(vista);
}

describe("EmbarquesClient · Facturar (EXC-0674)", () => {
  it("sin la prop (commercial, warehouse, support) no hay «Facturar»", async () => {
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} />);
    await abrir("DDP 64");
    expect(screen.queryByRole("button", { name: "Facturar" })).toBeNull();
    expect(screen.queryByText(/Total con IVA/)).toBeNull();
  });

  it("solo en el contenedor de la lista; no en el 65", async () => {
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} />);
    await abrir("DDP 64");
    expect(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })).toHaveLength(2);
    await abrir("DDP 65");
    expect(within(region("DDP 64")).queryByRole("button", { name: "Facturar" })).toBeNull();
    expect(within(region("DDP 65")).queryByRole("button", { name: "Facturación" })).toBeNull();
    expect(within(region("DDP 65")).queryByRole("button", { name: "Facturar" })).toBeNull();
  });

  it("con no_disponible (sin la 0564) no hay «Facturar»", async () => {
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={{ estado: "no_disponible" }} />,
    );
    await abrir("DDP 64");
    expect(screen.queryByRole("button", { name: "Facturar" })).toBeNull();
  });

  it("sin pre-orden (§4): el editor abre directo, guardar crea la pre-orden y nada se emite antes de «Sí, emitir»", async () => {
    const nueva = preorden("n1", "F-NEW-1", "DTD-1001", [{ desc: "Flete DDP", qty: 3, unitPrice: 100 }], "1");
    mocks.crear.mockResolvedValue({ ok: true, preorden: nueva });
    mocks.accionPreordenes.mockResolvedValue({ ok: true, facturas: [{ clientMarkbox: "DTD-1001", invoiceCode: "F-NEW-1", totalUsd: 348 }] });
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} />);
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).getByTestId("sin-preorden-DTD-1001").textContent).toBe("Sin pre-orden");
    // Ya no se teclea el total (0564).
    expect(within(seccion).queryByLabelText(/Total con IVA de Cliente Uno/)).toBeNull();
    await userEvent.click(within(seccion).getAllByRole("button", { name: "Facturar" })[0]);

    // El editor, sin previsualización debajo: no hay pre-orden que mostrar todavía.
    const dialogos = screen.getAllByRole("dialog");
    expect(dialogos).toHaveLength(1);
    const editor = screen.getByTestId("editor-preorden");
    expect(within(editor).getByRole("heading").textContent).toContain("pre-orden nueva");
    expect(within(editor).getAllByLabelText(/^Concepto línea/)).toHaveLength(1);
    await userEvent.click(within(editor).getByLabelText("Concepto línea 1"));
    await userEvent.click(await screen.findByRole("button", { name: /DDP · Flete DDP/ }));
    await userEvent.clear(within(editor).getByLabelText("Cantidad línea 1"));
    await userEvent.type(within(editor).getByLabelText("Cantidad línea 1"), "3");
    expect(within(editor).getByLabelText("Precio línea 1")).not.toBeDisabled();
    // Total en vivo con el IVA del tenant: 300 + 16 % = 348.
    expect(within(editor).getByTestId("editor-total").textContent).toBe("$348,00");
    await userEvent.click(within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(mocks.crear).toHaveBeenCalledWith("c64", "DTD-1001", "a1", [{ desc: "Flete DDP", qty: 3, unitPrice: 100, itemId: "00000000-0000-4000-8000-000000000001", unit: "m³" }]);

    const previa = screen.getByTestId("previsualizacion");
    expect(screen.queryByTestId("editor-preorden")).toBeNull();
    expect(previa.textContent).toContain("Pre-orden nueva");
    expect(within(previa).getByTestId("preview-total").textContent).toBe("$348,00");
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
    expect(mocks.accion).not.toHaveBeenCalled();

    await userEvent.click(within(previa).getByRole("button", { name: "Facturar" }));
    const ultimo = screen.getByTestId("ultimo-si");
    expect(within(ultimo).getByTestId("monto-grande").textContent).toBe("$348,00");
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
    await userEvent.click(within(ultimo).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["n1"], "Confirmado", { n1: "1" });
    expect(mocks.accion).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.show).toHaveBeenCalledWith(expect.objectContaining({ tone: "success", message: "Factura F-NEW-1 emitida." }));
  });

  it("«Descartar cambios» en el editor de un cliente sin pre-orden cierra sin crear nada", async () => {
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} />);
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(screen.getByLabelText("Concepto línea 1"));
    await userEvent.click(await screen.findByRole("button", { name: /DDP · Flete DDP/ }));
    await userEvent.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.crear).not.toHaveBeenCalled();
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("toma solo los m³ del cliente, recalcula descuentos y conserva la opción manual", async () => {
    const user = userEvent.setup();
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} />);
    await abrir("DDP 64");
    await user.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    const editor = within(screen.getByTestId("editor-preorden"));
    await user.click(editor.getByLabelText("Concepto línea 1"));
    await user.click(await screen.findByRole("button", { name: /DDP · Flete DDP/ }));
    expect(editor.getByTestId("editor-base")).toHaveTextContent("$300,00");
    await user.click(editor.getByRole("button", { name: "Descuento hasta la línea 1" }));
    await user.type(editor.getByLabelText("Valor del descuento 1"), "10");
    expect(editor.getByTestId("editor-total")).toHaveTextContent("$313,20");
    await user.clear(editor.getByLabelText("Cantidad línea 1"));
    await user.type(editor.getByLabelText("Cantidad línea 1"), "2");
    expect(editor.getByTestId("editor-base")).toHaveTextContent("$180,00");
    await user.click(editor.getByRole("button", { name: /Usar 3 m³/ }));
    await user.selectOptions(editor.getByLabelText("Ajuste de grupo 1"), "fijo");
    await user.type(editor.getByLabelText("Valor del descuento 1"), "25");
    expect(editor.getByTestId("editor-base")).toHaveTextContent("$275,00");
    await user.selectOptions(editor.getByLabelText("Ajuste de grupo 1"), "subtotal");
    expect(editor.getByTestId("editor-base")).toHaveTextContent("$300,00");
    expect(mocks.crear).not.toHaveBeenCalled();
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("cambia el tramo de todo el volumen y recalcula el descuento al restaurar la carga", async () => {
    const user = userEvent.setup();
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} />);
    await abrir("DDP 64");
    await user.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    const editor = within(screen.getByTestId("editor-preorden"));
    await user.click(editor.getByLabelText("Concepto línea 1"));
    await user.click(await screen.findByRole("button", { name: /VOL · Escalonado/ }));
    expect(editor.getByTestId("editor-base")).toHaveTextContent("$105,00");
    await user.click(editor.getByRole("button", { name: "Descuento hasta la línea 1" }));
    await user.type(editor.getByLabelText("Valor del descuento 1"), "10");
    expect(editor.getByTestId("editor-total")).toHaveTextContent("$109,62");
    for (const [cantidad, base] of [["2", "$72,00"], ["5", "$135,00"]]) {
      await user.clear(editor.getByLabelText("Cantidad línea 1"));
      await user.type(editor.getByLabelText("Cantidad línea 1"), cantidad);
      expect(editor.getByTestId("editor-base")).toHaveTextContent(base);
    }
    await user.click(editor.getByRole("button", { name: /Usar 3 m³/ }));
    expect(editor.getByTestId("editor-base")).toHaveTextContent("$94,50");
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("el editor no guarda sin una línea con precio y dice por qué", async () => {
    render(<EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} />);
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    const editor = screen.getByTestId("editor-preorden");
    await userEvent.click(within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(editor.textContent).toContain("Agrega al menos una línea con concepto y precio.");
    await userEvent.click(within(editor).getByLabelText("Concepto línea 1"));
    await userEvent.click(await screen.findByRole("button", { name: /DDP · Flete DDP/ }));
    await userEvent.clear(within(editor).getByLabelText("Cantidad línea 1"));
    await userEvent.click(within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(editor.textContent).toContain("El total de las líneas debe ser mayor que 0.");
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it("si la base rechaza la emisión, el error queda en el último sí", async () => {
    mocks.accionPreordenes.mockResolvedValue({ ok: false, error: "Ese cliente ya está facturado en este contenedor (DTD-1001)." });
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(within(await screen.findByTestId("previsualizacion")).getByRole("button", { name: "Facturar" }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(screen.getByTestId("ultimo-si").textContent).toContain("ya está facturado");
  });
  it("un cliente ya facturado muestra su factura y no ofrece «Facturar»", async () => {
    render(
      <EmbarquesClient pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={{
          estado: "lista",
          contenedores: ["c64"],
          facturados: { c64: { "DTD-1001": { invoiceCode: "F-TEST-9", totalUsd: 406, billedMarkbox: "AR" } } },
        }}
      />,
    );
    await abrir("DDP 64");
    expect(region("DDP 64").textContent).toMatch(/Facturada F-TEST-9 · \$406,00 · a AR/);
    // SDD-0690: el código de la factura lleva a Facturación.
    const enlace = within(region("DDP 64")).getByRole("link", { name: "F-TEST-9" });
    expect(enlace.getAttribute("href")).toBe("/studio/facturacion/F-TEST-9");
    expect(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Facturar contenedor/ })).toBeNull();
  });
});

/** Un monto con un documento (factura emitida o pre-orden), en USD. */
function conDocumento(
  invoiceId: string,
  invoiceCode: string,
  totalUsd: number,
  preorden: boolean,
  pagadoUsd = 0,
): MontoAcumulado {
  return {
    facturas: 1,
    totalUsd,
    pagadoUsd,
    otraMoneda: 0,
    borradores: preorden ? 1 : 0,
    sinFacturarUsd: preorden ? totalUsd : 0,
    documentos: [{ invoiceId, invoiceCode, preorden, totalUsd }],
  };
}

describe("EmbarquesClient · Facturar la pre-orden (SDD-0690 → SDD-0718)", () => {
  it("con pre-orden se ve su total con el enlace y «Facturar»; sin precio, «Sin pre-orden»", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={MONTOS_PO}
      />,
    );
    await abrir("DDP 64");
    expect(screen.queryByLabelText(/Total con IVA de Cliente Uno/)).toBeNull();
    expect(screen.queryByLabelText(/Total con IVA de Cliente Dos/)).toBeNull();
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    const enlace = within(seccion).getByRole("link", { name: "$150,25" });
    expect(enlace.getAttribute("href")).toBe("/studio/facturacion/F-PO-1");
    expect(seccion.textContent).toContain("Pre-orden F-PO-1");
    expect(within(seccion).getByTestId("sin-preorden-DTD-1002").textContent).toBe("Sin pre-orden");
    expect(within(seccion).getAllByRole("button", { name: "Facturar" })).toHaveLength(2);
    expect(within(seccion).getByRole("button", { name: "Facturar todo (1 pre-orden)" })).toBeTruthy();
    expect(within(seccion).queryByRole("button", { name: /Facturar contenedor/ })).toBeNull();
    // En pantalla se dice «pre-orden», nunca «borrador».
    expect(region("DDP 64").textContent ?? "").not.toMatch(/borrador/i);
  });

  it("«Facturar» abre la previsualización con IVA; lo que muestra es lo que se emite; solo «Sí, emitir» emite", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={MONTOS_PO}
      />,
    );
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    await userEvent.click(within(seccion).getAllByRole("button", { name: "Facturar" })[0]);
    expect(mocks.leer).toHaveBeenCalledWith("c64", ["i1"]);

    const previa = await screen.findByTestId("previsualizacion");
    expect(previa.getAttribute("role")).toBe("dialog");
    expect(previa.textContent).toContain("PREVISUALIZACIÓN");
    expect(within(previa).getByRole("article", { name: "Nota de entrega" })).toBeTruthy();
    await userEvent.click(within(previa).getByRole("button", { name: "Vista del cliente" }));
    expect(previa.textContent).toContain("Vista previa sin emitir");
    expect(previa.textContent).not.toContain("Pre-orden");
    await userEvent.click(within(previa).getByRole("button", { name: "Volver a revisión" }));
    expect(previa.textContent).toContain("Sí, emitir");
    expect(previa.textContent).toContain("Cliente Uno");
    expect(previa.textContent).toContain("DTD-1001");
    expect(previa.textContent).toContain("DDP 64");
    expect(previa.textContent).toContain("2 envíos · 15 cajas · 3,00 m³");
    const fila = within(within(previa).getByRole("table", { name: "Líneas de la factura" })).getAllByRole("row")[1];
    expect(within(fila).getAllByRole("cell").map((c) => c.textContent)).toEqual(["Flete DDP", "1", "$129,53", "$129,53"]);
    expect(within(previa).getByTestId("preview-base").textContent).toBe("$129,53");
    expect(within(previa).getByTestId("preview-iva").textContent).toBe("$20,72");
    expect(within(previa).getByTestId("preview-total").textContent).toBe("$150,25");
    // Nada de eso emite.
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();

    await userEvent.click(within(previa).getByRole("button", { name: "Facturar" }));
    const ultimo = screen.getByTestId("ultimo-si");
    expect(within(ultimo).getByRole("heading").textContent).toBe("¿Emitir la factura?");
    // Criterio 2: el total del último sí es el mismo de la previsualización, al centavo.
    expect(within(ultimo).getByTestId("monto-grande").textContent).toBe(within(previa).getByTestId("preview-total").textContent);
    expect(ultimo.textContent).toContain("Va al portal del cliente y a la contabilidad");
    expect(ultimo.textContent).toContain("La pre-orden pasa a factura");
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();

    // «Volver» regresa a la previsualización sin emitir.
    await userEvent.click(within(ultimo).getByRole("button", { name: "Volver" }));
    expect(screen.queryByTestId("ultimo-si")).toBeNull();
    expect(screen.getByTestId("previsualizacion")).toBeTruthy();
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();

    await userEvent.click(within(screen.getByTestId("previsualizacion")).getByRole("button", { name: "Facturar" }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["i1"], "Confirmado", { i1: "3" });
    expect(mocks.accion).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.show).toHaveBeenCalledWith(expect.objectContaining({ message: "Factura F-PO-1 emitida." }));
  });

  it("«Cancelar» en la previsualización cierra sin emitir y devuelve el foco a «Facturar»", async () => {
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    const boton = within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0];
    await userEvent.click(boton);
    const previa = await screen.findByTestId("previsualizacion");
    // Foco inicial en «Cancelar»: Enter no emite por accidente.
    expect(document.activeElement).toBe(within(previa).getByRole("button", { name: "Cancelar" }));
    await userEvent.click(within(previa).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(boton);
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("«Facturar todo» (§5): lista con el total de cada uno, «Revisar» y una sola emisión al final", async () => {
    mocks.accionPreordenes.mockResolvedValue({
      ok: true,
      facturas: [
        { clientMarkbox: "DTD-1001", invoiceCode: "F-PO-1", totalUsd: 150.25 },
        { clientMarkbox: "DTD-1002", invoiceCode: "F-PO-2", totalUsd: 20 },
      ],
    });
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={{
          estado: "lista",
          porEmbarque: {
            a1: conDocumento("i1", "F-PO-1", 150.25, true),
            b1: conDocumento("i2", "F-PO-2", 20, true),
          },
        }}
      />,
    );
    await abrir("DDP 64");
    await userEvent.click(screen.getByRole("button", { name: "Facturar todo (2 pre-órdenes)" }));
    expect(mocks.leer).toHaveBeenCalledWith("c64", ["i1", "i2"]);
    const lista = await screen.findByTestId("facturar-todo");
    const tabla = within(lista).getByRole("table", { name: "Clientes pendientes" });
    expect(within(tabla).getByRole("row", { name: /Cliente Uno/ }).textContent).toContain("$150,25");
    // 2 × 8,62 + 16 % = 20,00.
    expect(within(tabla).getByRole("row", { name: /Cliente Dos/ }).textContent).toContain("$20,00");

    // «Revisar» abre la previsualización encima de la lista; «Cancelar» vuelve a la lista.
    await userEvent.click(within(lista).getByRole("button", { name: "Revisar Cliente Dos" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(2);
    expect(within(screen.getByTestId("previsualizacion")).getByTestId("preview-total").textContent).toBe("$20,00");
    await userEvent.click(within(screen.getByTestId("previsualizacion")).getByRole("button", { name: "Cancelar" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    await userEvent.click(within(screen.getByTestId("facturar-todo")).getByRole("button", { name: "Facturar 2 pre-órdenes" }));
    const ultimo = screen.getByTestId("ultimo-si");
    expect(within(ultimo).getByRole("heading").textContent).toBe("¿Emitir las 2 facturas?");
    expect(within(ultimo).getByTestId("monto-total").textContent).toBe("$170,25");
    expect(ultimo.textContent).toContain("Las 2 pre-órdenes pasan a factura");
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
    await userEvent.click(within(ultimo).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledTimes(1);
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["i1", "i2"], "Confirmado", { i1: "3", i2: "3" });
  });

  it("con todos los clientes facturados dice «Facturado» y no ofrece ningún botón", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={{
          estado: "lista",
          contenedores: ["c64"],
          facturados: {
            c64: {
              "DTD-1001": { invoiceCode: "F-1", totalUsd: 10, billedMarkbox: "DTD-1001" },
              "DTD-1002": { invoiceCode: "F-2", totalUsd: 20, billedMarkbox: "DTD-1002" },
            },
          },
        }}
      />,
    );
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).getByTestId("contenedor-facturado").textContent).toBe("Facturado");
    expect(within(seccion).queryAllByRole("button")).toHaveLength(0);
  });

  it("con un filtro que deja fuera el envío de la pre-orden, se ofrece la pre-orden: cubre el contenedor entero", async () => {
    // La pre-orden de Cliente Uno cuelga de a1; la búsqueda deja solo a2 (también de Cliente Uno).
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={MONTOS_PO}
      />,
    );
    await userEvent.type(screen.getByLabelText("Buscar"), "S-a2");
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).queryByTestId("sin-preorden-DTD-1001")).toBeNull();
    expect(within(seccion).getByRole("link", { name: "$150,25" }).getAttribute("href")).toBe("/studio/facturacion/F-PO-1");
    // Cliente Dos quedó fuera del filtro, pero es del contenedor: sigue en «Facturar».
    expect(within(seccion).getByTestId("sin-preorden-DTD-1002")).toBeTruthy();
    await userEvent.click(within(seccion).getByRole("button", { name: "Facturar todo (1 pre-orden)" }));
    await userEvent.click(within(await screen.findByTestId("facturar-todo")).getByRole("button", { name: "Facturar 1 pre-orden" }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["i1"], "Confirmado", { i1: "3" });
    expect(mocks.accion).not.toHaveBeenCalled();
  });

  it("con un filtro puesto, «Facturado» sigue cubriendo el contenedor entero", async () => {
    const facturados = {
      c64: {
        "DTD-1001": { invoiceCode: "F-1", totalUsd: 10, billedMarkbox: "DTD-1001" },
        "DTD-1002": { invoiceCode: "F-2", totalUsd: 20, billedMarkbox: "DTD-1002" },
      },
    };
    const soloUno = { estado: "lista" as const, contenedores: ["c64"], facturados: { c64: { "DTD-1001": facturados.c64["DTD-1001"] } } };
    // Con solo Cliente Uno facturado y el filtro dejando solo a Cliente Uno, NO dice «Facturado».
    const { unmount } = render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={soloUno} />,
    );
    await userEvent.type(screen.getByLabelText("Buscar"), "S-a1");
    await abrir("DDP 64");
    let seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).queryByTestId("contenedor-facturado")).toBeNull();
    expect(within(seccion).getByTestId("sin-preorden-DTD-1002")).toBeTruthy();
    unmount();
    // Con los dos facturados sí, aunque el filtro deje uno.
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={{ estado: "lista", contenedores: ["c64"], facturados }}
      />,
    );
    await userEvent.type(screen.getByLabelText("Buscar"), "S-a1");
    await abrir("DDP 64");
    seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).getByTestId("contenedor-facturado").textContent).toBe("Facturado");
    expect(within(seccion).queryAllByRole("button")).toHaveLength(0);
  });

  it("una pre-orden en $0 no se emite ni se teclea: se corrige en Facturación", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={{ estado: "lista", porEmbarque: { a1: conDocumento("i0", "F-PO-0", 0, true) } }}
      />,
    );
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).queryByLabelText(/Total con IVA de Cliente Uno/)).toBeNull();
    const aviso = within(seccion).getByTestId("preorden-invalida-DTD-1001");
    expect(aviso.textContent).toContain("Pre-orden sin monto válido: corrígela en Facturación.");
    expect(within(aviso).getByRole("link", { name: "Pre-orden F-PO-0" }).getAttribute("href")).toBe(
      "/studio/facturacion/F-PO-0",
    );
    expect(within(aviso).queryByRole("button")).toBeNull();
    expect(within(seccion).queryByRole("button", { name: /Facturar todo/ })).toBeNull();
    // Solo Cliente Dos (sin precio) ofrece «Facturar».
    expect(within(seccion).getAllByRole("button", { name: "Facturar" })).toHaveLength(1);
  });

  it("una pre-orden en otra moneda tampoco va al camino tecleado", async () => {
    const otra: MontoAcumulado = {
      facturas: 1, totalUsd: 0, pagadoUsd: 0, otraMoneda: 1, borradores: 1, sinFacturarUsd: 0,
      documentos: [{ invoiceId: "iv", invoiceCode: "F-PO-VES", preorden: true, totalUsd: null }],
    };
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={{ estado: "lista", porEmbarque: { a1: otra } }}
      />,
    );
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).queryByLabelText(/Total con IVA de Cliente Uno/)).toBeNull();
    expect(within(seccion).getByTestId("preorden-invalida-DTD-1001")).toBeTruthy();
  });

  it("en el detalle, el total en color lleva a la factura si está emitida y a la pre-orden si no", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        montos={{
          estado: "lista",
          porEmbarque: {
            a1: conDocumento("i1", "F-PO-1", 150.25, true),
            b1: conDocumento("i9", "F-EM-9", 80, false, 30),
          },
        }}
      />,
    );
    await abrir("DDP 64");
    const tabla = within(region("DDP 64")).getByRole("table", { name: "Detalle por cliente" });
    const uno = within(tabla).getByRole("link", { name: "$150,25" });
    expect(uno.getAttribute("href")).toBe("/studio/facturacion/F-PO-1");
    expect(uno.getAttribute("title")).toBe("Abrir la pre-orden F-PO-1 en Facturación");
    const dos = within(tabla).getByRole("link", { name: "$80,00" });
    expect(dos.getAttribute("href")).toBe("/studio/facturacion/F-EM-9");
    expect(dos.getAttribute("title")).toBe("Abrir la factura F-EM-9 en Facturación");
  });
});

describe("EmbarquesClient · editar ítems y precios antes de facturar (SDD-0718)", () => {
  async function abrirPrevisualizacion() {
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    return screen.findByTestId("previsualizacion");
  }

  it("el editor es un segundo diálogo encima; Esc cierra solo el de arriba y el foco vuelve a «Editar»", async () => {
    const previa = await abrirPrevisualizacion();
    const editar = within(previa).getByRole("button", { name: "Editar ítems y precios" });
    await userEvent.click(editar);
    const dialogos = screen.getAllByRole("dialog");
    expect(dialogos).toHaveLength(2);
    // El de arriba (el último) es el editor; los dos tienen título.
    expect(dialogos[1]).toBe(screen.getByTestId("editor-preorden"));
    for (const d of dialogos) {
      const titulo = document.getElementById(d.getAttribute("aria-labelledby") ?? "");
      expect(titulo?.textContent).toBeTruthy();
      expect(d.getAttribute("aria-modal")).toBe("true");
    }
    // Foco inicial en el primer concepto.
    expect(document.activeElement).toBe(screen.getByLabelText("Concepto línea 1"));
    expect(screen.getByLabelText("Concepto línea 1")).toHaveTextContent("Flete DDP");

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("editor-preorden")).toBeNull();
    expect(screen.getByTestId("previsualizacion")).toBeTruthy();
    expect(document.activeElement).toBe(editar);
    expect(mocks.guardar).not.toHaveBeenCalled();

    // Un segundo Esc cierra la previsualización.
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("guardar persiste en la pre-orden, resalta lo cambiado y emite con la versión nueva", async () => {
    const editada = preorden(
      "i1",
      "F-PO-1",
      "DTD-1001",
      [
        { desc: "Flete DDP", qty: 1, unitPrice: 129.53 },
        { desc: "Seguro", qty: 1, unitPrice: 10 },
      ],
      "4",
    );
    mocks.guardar.mockResolvedValue({ ok: true, preorden: editada });
    mocks.accionPreordenes.mockResolvedValue({ ok: true, facturas: [{ clientMarkbox: "DTD-1001", invoiceCode: "F-PO-1", totalUsd: 161.85 }] });
    const previa = await abrirPrevisualizacion();
    await userEvent.click(within(previa).getByRole("button", { name: "Editar ítems y precios" }));
    const editor = screen.getByTestId("editor-preorden");
    await userEvent.click(within(editor).getByRole("button", { name: "+ Agregar línea" }));
    await userEvent.click(within(editor).getByLabelText("Concepto línea 2"));
    await userEvent.click(await screen.findByRole("button", { name: /SEG · Seguro/ }));
    expect(within(editor).getByLabelText("Precio línea 2")).not.toBeDisabled();
    // 139,53 + 16 % = 161,85, con la misma función que la emisión.
    expect(within(editor).getByTestId("editor-total").textContent).toBe("$161,85");
    await userEvent.click(within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(mocks.guardar).toHaveBeenCalledWith("c64", "i1", "3", [
      { desc: "Flete DDP", qty: 1, unitPrice: 129.53 },
      { desc: "Seguro", qty: 1, unitPrice: 10, itemId: "00000000-0000-4000-8000-000000000002", unit: "servicio" },
    ]);
    // Guardar no emite.
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();

    expect(screen.queryByTestId("editor-preorden")).toBeNull();
    const despues = screen.getByTestId("previsualizacion");
    expect(within(despues).getByTestId("preview-total").textContent).toBe("$161,85");
    expect(within(despues).getByTestId("nota-cambios").textContent).toContain("lo que cambiaste respecto de la pre-orden");
    const filas = within(within(despues).getByRole("table", { name: "Líneas de la factura" })).getAllByRole("row").slice(1);
    expect(filas.map((f) => f.getAttribute("data-cambiada"))).toEqual([null, "true"]);
    // La fila de la tabla del contenedor también muestra el total guardado.
    expect(within(region("DDP 64")).getAllByRole("link", { name: "$161,85" }).length).toBeGreaterThan(0);

    await userEvent.click(within(despues).getByRole("button", { name: "Facturar" }));
    expect(within(screen.getByTestId("ultimo-si")).getByTestId("monto-grande").textContent).toBe("$161,85");
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["i1"], "Confirmado", { i1: "4" });
  });

  it("si otra persona cambió la pre-orden, el editor avisa del conflicto y la previsualización no cambia", async () => {
    mocks.guardar.mockResolvedValue({
      ok: false,
      error: "La factura cambió mientras trabajabas. Recarga y revisa los datos antes de volver a intentar.",
    });
    const previa = await abrirPrevisualizacion();
    await userEvent.click(within(previa).getByRole("button", { name: "Editar ítems y precios" }));
    const editor = screen.getByTestId("editor-preorden");
    await userEvent.clear(within(editor).getByLabelText("Precio línea 1"));
    await userEvent.type(within(editor).getByLabelText("Precio línea 1"), "200");
    await userEvent.click(within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(mocks.guardar).toHaveBeenCalledWith("c64", "i1", "3", [{ desc: "Flete DDP", qty: 1, unitPrice: 200, precioManual: true }]);
    expect(screen.getByTestId("editor-preorden").textContent).toContain("La factura cambió mientras trabajabas");
    expect(within(screen.getByTestId("previsualizacion")).getByTestId("preview-total").textContent).toBe("$150,25");
    await userEvent.click(within(screen.getByTestId("editor-preorden")).getByRole("button", { name: "Descartar cambios" }));
    expect(within(screen.getByTestId("previsualizacion")).queryByTestId("nota-cambios")).toBeNull();
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("SDD-0727: una pre-orden con ítem histórico desactivado m³ se guarda y se emite", async () => {
    const historico = {
      desc: "Flete histórico", qty: 3, unitPrice: 35,
      itemId: "00000000-0000-4000-8000-000000000004", unit: "m³",
    };
    const poHistorica = preorden("i1", "F-PO-1", "DTD-1001", [historico], "3");
    mocks.leer.mockImplementation(async (_c: string, ids: string[]) => ({
      ok: true,
      preordenes: ids.map((id) => (id === "i1" ? poHistorica : LEIDAS[id])),
      ivaNueva: IVA,
    }));
    const guardada = preorden("i1", "F-PO-1", "DTD-1001", [historico], "4");
    mocks.guardar.mockResolvedValue({ ok: true, preorden: guardada });

    const previa = await abrirPrevisualizacion();
    await userEvent.click(within(previa).getByRole("button", { name: "Editar ítems y precios" }));
    const editor = screen.getByTestId("editor-preorden");
    expect(within(editor).queryByText(/No se pudo comprobar la tarifa/)).toBeNull();
    const guardar = within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" });
    expect(guardar).not.toBeDisabled();
    await userEvent.click(guardar);

    expect(mocks.guardar).toHaveBeenCalledWith("c64", "i1", "3", [historico]);
    const despues = screen.getByTestId("previsualizacion");
    expect(within(despues).getByRole("button", { name: "Facturar" })).not.toBeDisabled();
    await userEvent.click(within(despues).getByRole("button", { name: "Facturar" }));
    const ultimo = screen.getByTestId("ultimo-si");
    expect(within(ultimo).getByRole("button", { name: "Sí, emitir" })).not.toBeDisabled();
    await userEvent.click(within(ultimo).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["i1"], "Confirmado", { i1: "4" });
  });

  it("SDD-0726: permite ajustar el precio del catálogo por carga y lo conserva al cambiar cantidad y reabrir", async () => {
    const ajustada = preorden(
      "i1",
      "F-PO-1",
      "DTD-1001",
      [{
        desc: "Flete DDP",
        qty: 2,
        unitPrice: 120,
        itemId: "00000000-0000-4000-8000-000000000001",
        unit: "m³",
        precioManual: true,
      }],
      "4",
    );
    mocks.guardar.mockResolvedValue({ ok: true, preorden: ajustada });
    const previa = await abrirPrevisualizacion();
    await userEvent.click(within(previa).getByRole("button", { name: "Editar ítems y precios" }));
    const editor = screen.getByTestId("editor-preorden");
    await userEvent.click(within(editor).getByLabelText("Concepto línea 1"));
    await userEvent.click(await screen.findByRole("button", { name: /DDP · Flete DDP/ }));

    const precio = within(editor).getByLabelText("Precio línea 1");
    expect(precio).not.toBeDisabled();
    await userEvent.clear(precio);
    await userEvent.type(precio, "120");
    await userEvent.clear(within(editor).getByLabelText("Cantidad línea 1"));
    await userEvent.type(within(editor).getByLabelText("Cantidad línea 1"), "2");
    expect(precio).toHaveValue("120");
    expect(within(editor).getByText("Precio ajustado")).toBeInTheDocument();
    // 2 × 120 + 16 % = 278,40.
    expect(within(editor).getByTestId("editor-total").textContent).toBe("$278,40");

    await userEvent.click(within(editor).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(mocks.guardar).toHaveBeenCalledWith("c64", "i1", "3", [{
      desc: "Flete DDP",
      qty: 2,
      unitPrice: 120,
      itemId: "00000000-0000-4000-8000-000000000001",
      unit: "m³",
      precioManual: true,
    }]);
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();

    await userEvent.click(
      within(screen.getByTestId("previsualizacion")).getByRole("button", { name: "Editar ítems y precios" }),
    );
    expect(screen.getByLabelText("Precio línea 1")).toHaveValue("120");
  });
});

describe("EmbarquesClient · Facturar tras un conflicto (revisión de la SDD-0718)", () => {
  const CAMBIO = "Una pre-orden cambió mientras la revisabas. No se emitió ninguna factura: vuelve a abrir la previsualización.";
  // Otra persona guardó la pre-orden: versión 4 y otro total (140 + 16 % = 162,40).
  const PO_I1_V4 = preorden("i1", "F-PO-1", "DTD-1001", [{ desc: "Flete DDP", qty: 1, unitPrice: 140 }], "4");

  async function abrirYEmitir() {
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(within(await screen.findByTestId("previsualizacion")).getByRole("button", { name: "Facturar" }));
  }

  it("el último sí muestra cajas y CBM del cliente", async () => {
    await abrirYEmitir();
    expect(screen.getByTestId("ultimo-si").textContent).toContain("2 envíos · 15 cajas · 3,00 m³");
  });

  it("si la emisión choca con un cambio, se relee: el último sí muestra el total nuevo y el siguiente intento lleva la versión nueva", async () => {
    mocks.accionPreordenes.mockResolvedValueOnce({ ok: false, error: CAMBIO });
    await abrirYEmitir();
    mocks.leer.mockImplementation(async () => ({ ok: true, preordenes: [PO_I1_V4], ivaNueva: IVA }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenLastCalledWith("c64", ["i1"], "Confirmado", { i1: "3" });
    const ultimo = screen.getByTestId("ultimo-si");
    expect(ultimo.textContent).toContain("cambió mientras la revisabas");
    expect(await within(ultimo).findByText("$162,40")).toBeTruthy();
    await userEvent.click(within(ultimo).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenLastCalledWith("c64", ["i1"], "Confirmado", { i1: "4" });
  });

  it("tras un conflicto, cerrar y volver a abrir relee la pre-orden y emite con la versión nueva", async () => {
    mocks.accionPreordenes.mockResolvedValueOnce({ ok: false, error: CAMBIO });
    await abrirYEmitir();
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Volver" }));
    await userEvent.click(within(screen.getByTestId("previsualizacion")).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    mocks.leer.mockClear();
    mocks.leer.mockImplementation(async () => ({ ok: true, preordenes: [PO_I1_V4], ivaNueva: IVA }));
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    expect(mocks.leer).toHaveBeenCalledWith("c64", ["i1"]);
    const previa = screen.getByTestId("previsualizacion");
    expect((await within(previa).findByTestId("preview-total")).textContent).toBe("$162,40");
    await userEvent.click(within(previa).getByRole("button", { name: "Facturar" }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenLastCalledWith("c64", ["i1"], "Confirmado", { i1: "4" });
  });

  it("tras un conflicto en el editor, se relee y el siguiente guardado lleva la versión nueva", async () => {
    mocks.guardar.mockResolvedValueOnce({
      ok: false,
      error: "La factura cambió mientras trabajabas. Recarga y revisa los datos antes de volver a intentar.",
    });
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(within(await screen.findByTestId("previsualizacion")).getByRole("button", { name: "Editar ítems y precios" }));
    mocks.leer.mockImplementation(async () => ({ ok: true, preordenes: [PO_I1_V4], ivaNueva: IVA }));
    await userEvent.click(within(screen.getByTestId("editor-preorden")).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(mocks.guardar).toHaveBeenLastCalledWith("c64", "i1", "3", [{ desc: "Flete DDP", qty: 1, unitPrice: 129.53 }]);
    // El editor sigue abierto con el aviso y ya con las líneas de la versión nueva.
    expect(screen.getByTestId("editor-preorden").textContent).toContain("La factura cambió mientras trabajabas");
    expect(within(screen.getByTestId("editor-preorden")).getByTestId("editor-total").textContent).toBe("$162,40");
    mocks.guardar.mockResolvedValueOnce({ ok: true, preorden: PO_I1_V4 });
    await userEvent.click(within(screen.getByTestId("editor-preorden")).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    expect(mocks.guardar).toHaveBeenLastCalledWith("c64", "i1", "4", [{ desc: "Flete DDP", qty: 1, unitPrice: 140 }]);
  });

  it("doble clic en «Sí, emitir» emite una sola vez", async () => {
    mocks.accionPreordenes.mockImplementation(() => new Promise(() => {}));
    await abrirYEmitir();
    await userEvent.dblClick(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledTimes(1);
  });

  it("si la base emitió otro total que el previsualizado, se avisa", async () => {
    mocks.accionPreordenes.mockResolvedValue({ ok: true, facturas: [{ clientMarkbox: "DTD-1001", invoiceCode: "F-PO-1", totalUsd: 151 }] });
    await abrirYEmitir();
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.show).toHaveBeenCalledWith(
      expect.objectContaining({
        tone: "warning",
        message: "La factura F-PO-1 se emitió por $151,00, distinto de lo previsualizado ($150,25). Revísala en Facturación.",
      }),
    );
  });
});

describe("EmbarquesClient · no se emite mientras se relee (ui-check de la SDD-0718)", () => {
  /** Una lectura que se resuelve a mano. */
  function lecturaPendiente() {
    let resolver: (v: unknown) => void = () => {};
    mocks.leer.mockImplementationOnce(() => new Promise((r) => (resolver = r)));
    return (preordenes: PreordenParaFacturar[]) => resolver({ ok: true, preordenes, ivaNueva: IVA });
  }

  it("«Revisar» → «Cancelar» antes de que termine la relectura: «Facturar N pre-órdenes» queda desactivado", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        facturacion={FACTURACION}
        montos={{
          estado: "lista",
          porEmbarque: {
            a1: conDocumento("i1", "F-PO-1", 150.25, true),
            b1: conDocumento("i2", "F-PO-2", 20, true),
          },
        }}
      />,
    );
    await abrir("DDP 64");
    await userEvent.click(screen.getByRole("button", { name: "Facturar todo (2 pre-órdenes)" }));
    const lista = await screen.findByTestId("facturar-todo");
    expect((within(lista).getByRole("button", { name: "Facturar 2 pre-órdenes" }) as HTMLButtonElement).disabled).toBe(false);

    const terminar = lecturaPendiente();
    await userEvent.click(within(lista).getByRole("button", { name: "Revisar Cliente Dos" }));
    await userEvent.click(within(screen.getByTestId("previsualizacion")).getByRole("button", { name: "Cancelar" }));
    // Mientras se relee, el botón no ofrece emitir con un conteo viejo.
    const boton = within(screen.getByTestId("facturar-todo")).getByRole("button", { name: /^Facturar (1 pre-orden|\d+ pre-órdenes)$/ });
    expect((boton as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(boton);
    expect(screen.queryByTestId("ultimo-si")).toBeNull();

    terminar([PO_I2]);
    const listo = await within(screen.getByTestId("facturar-todo")).findByRole("button", { name: "Facturar 2 pre-órdenes" });
    expect((listo as HTMLButtonElement).disabled).toBe(false);
    expect(mocks.accionPreordenes).not.toHaveBeenCalled();
  });

  it("tras un conflicto al emitir, «Sí, emitir» queda desactivado hasta tener la versión nueva", async () => {
    const PO_I1_V4 = preorden("i1", "F-PO-1", "DTD-1001", [{ desc: "Flete DDP", qty: 1, unitPrice: 140 }], "4");
    mocks.accionPreordenes.mockResolvedValueOnce({
      ok: false,
      error: "Una pre-orden cambió mientras la revisabas. No se emitió ninguna factura: vuelve a abrir la previsualización.",
    });
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(within(await screen.findByTestId("previsualizacion")).getByRole("button", { name: "Facturar" }));

    const terminar = lecturaPendiente();
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledTimes(1);
    // Mientras se relee, el botón de emitir sigue ocupado y desactivado.
    const emitir = within(screen.getByTestId("ultimo-si")).getByRole("button", { name: /^(Sí, emitir|Emitiendo…)$/ }) as HTMLButtonElement;
    expect(emitir.disabled).toBe(true);
    // Un segundo clic no sale con la versión vieja.
    await userEvent.click(emitir);
    expect(mocks.accionPreordenes).toHaveBeenCalledTimes(1);

    terminar([PO_I1_V4]);
    await within(screen.getByTestId("ultimo-si")).findByText("$162,40");
    const listo = await within(screen.getByTestId("ultimo-si")).findByRole("button", { name: "Sí, emitir" });
    expect((listo as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(listo);
    expect(mocks.accionPreordenes).toHaveBeenLastCalledWith("c64", ["i1"], "Confirmado", { i1: "4" });
  });

  it("las líneas cambiadas llevan el marcador visible «Cambiada»", async () => {
    const editada = preorden(
      "i1",
      "F-PO-1",
      "DTD-1001",
      [
        { desc: "Flete DDP", qty: 1, unitPrice: 129.53 },
        { desc: "Seguro", qty: 1, unitPrice: 10 },
      ],
      "4",
    );
    mocks.guardar.mockResolvedValue({ ok: true, preorden: editada });
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={MONTOS_PO} />,
    );
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(within(await screen.findByTestId("previsualizacion")).getByRole("button", { name: "Editar ítems y precios" }));
    await userEvent.click(within(screen.getByTestId("editor-preorden")).getByRole("button", { name: "Guardar y volver a la previsualización" }));
    const marcas = within(screen.getByTestId("previsualizacion")).getAllByTestId("marca-cambiada");
    expect(marcas).toHaveLength(1);
    expect(marcas[0].textContent).toBe("Cambiada");
    expect(marcas[0].closest("tr")?.textContent).toContain("Seguro");
  });
});

describe("EmbarquesClient · restos del ui-check de la SDD-0718", () => {
  const PO_I1_V4 = preorden("i1", "F-PO-1", "DTD-1001", [{ desc: "Flete DDP", qty: 1, unitPrice: 140 }], "4");
  const MONTOS_DOS = {
    estado: "lista" as const,
    porEmbarque: {
      a1: conDocumento("i1", "F-PO-1", 150.25, true),
      b1: conDocumento("i2", "F-PO-2", 20, true),
    },
  };
  const GUARDAR = "Guardar y volver a la previsualización";

  /** Una lectura que se resuelve a mano. */
  function lecturaPendiente() {
    let resolver: (v: unknown) => void = () => {};
    mocks.leer.mockImplementationOnce(() => new Promise((r) => (resolver = r)));
    return (preordenes: PreordenParaFacturar[]) => resolver({ ok: true, preordenes, ivaNueva: IVA });
  }

  function renderConMontos(montos?: MontosDeContenedores) {
    render(
      <EmbarquesClient pestanaInicial="all" shipments={ENVIOS} adjuntos={undefined} contenedores={DATOS} facturacion={FACTURACION} montos={montos} />,
    );
  }

  it("las listas largas se desplazan en el cuerpo y las acciones quedan fuera de él, fijas abajo", async () => {
    renderConMontos(MONTOS_DOS);
    await abrir("DDP 64");
    await userEvent.click(screen.getByRole("button", { name: "Facturar todo (2 pre-órdenes)" }));
    const lista = await screen.findByTestId("facturar-todo");
    const cuerpo = within(lista).getByTestId("flotante-cuerpo");
    const acciones = within(lista).getByTestId("flotante-acciones");
    expect(cuerpo.style.overflowY).toBe("auto");
    expect(cuerpo.contains(within(lista).getByRole("table", { name: "Clientes pendientes" }))).toBe(true);
    expect(cuerpo.contains(acciones)).toBe(false);
    expect(acciones.contains(within(lista).getByRole("button", { name: "Facturar 2 pre-órdenes" }))).toBe(true);
    // El panel no se desplaza: lo hace el cuerpo.
    expect(lista.style.overflow).toBe("hidden");
  });

  it("con varias ventanas apiladas solo la de abajo pinta el velo", async () => {
    renderConMontos(MONTOS_DOS);
    await abrir("DDP 64");
    await userEvent.click(screen.getByRole("button", { name: "Facturar todo (2 pre-órdenes)" }));
    const lista = await screen.findByTestId("facturar-todo");
    expect(lista.parentElement?.getAttribute("data-velo")).toBe("true");
    await userEvent.click(within(lista).getByRole("button", { name: "Revisar Cliente Dos" }));
    const previa = await screen.findByTestId("previsualizacion");
    await userEvent.click(within(previa).getByRole("button", { name: "Editar ítems y precios" }));
    const velos = screen.getAllByRole("dialog").map((d) => d.parentElement?.getAttribute("data-velo"));
    expect(velos).toEqual(["true", "false", "false"]);
  });

  it("el editor de un cliente sin pre-orden dice «Leyendo IVA…» y «Guardar» espera hasta tener el IVA", async () => {
    const terminar = lecturaPendiente();
    renderConMontos();
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    const editor = screen.getByTestId("editor-preorden");
    expect(within(editor).getByRole("status").textContent).toContain("Leyendo IVA…");
    expect((within(editor).getByRole("button", { name: GUARDAR }) as HTMLButtonElement).disabled).toBe(true);
    terminar([]);
    await within(editor).findByTestId("editor-total");
    expect(within(editor).queryByRole("status")).toBeNull();
    expect((within(editor).getByRole("button", { name: GUARDAR }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("si la lectura del IVA falla, el editor explica por qué «Guardar» no está disponible", async () => {
    mocks.leer.mockResolvedValueOnce({ ok: false, error: "No se pudo leer el IVA." });
    renderConMontos();
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    const editor = screen.getByTestId("editor-preorden");
    await within(editor).findByText(/«Guardar» no está disponible/);
    expect((within(editor).getByRole("button", { name: GUARDAR }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("«Facturar todo»: si falla la lectura, «Reintentar» vuelve a leer sin cerrar la ventana", async () => {
    mocks.leer.mockResolvedValueOnce({ ok: false, error: "No se pudo leer las pre-órdenes." });
    renderConMontos(MONTOS_DOS);
    await abrir("DDP 64");
    await userEvent.click(screen.getByRole("button", { name: "Facturar todo (2 pre-órdenes)" }));
    const lista = await screen.findByTestId("facturar-todo");
    await within(lista).findByText("No se pudo leer las pre-órdenes.");
    expect((within(lista).getByRole("button", { name: "Facturar 0 pre-órdenes" }) as HTMLButtonElement).disabled).toBe(true);
    expect(mocks.leer).toHaveBeenCalledTimes(1);

    await userEvent.click(within(lista).getByRole("button", { name: "Reintentar" }));
    expect(mocks.leer).toHaveBeenCalledTimes(2);
    // Es la misma ventana, no se cerró ni se reabrió.
    expect(screen.getByTestId("facturar-todo")).toBe(lista);
    const listo = await within(lista).findByRole("button", { name: "Facturar 2 pre-órdenes" });
    expect((listo as HTMLButtonElement).disabled).toBe(false);
    expect(within(lista).queryByRole("button", { name: "Reintentar" })).toBeNull();
    expect(within(lista).queryByText("No se pudo leer las pre-órdenes.")).toBeNull();
  });

  it("tras un conflicto en el editor, «Guardar» queda desactivado mientras se relee", async () => {
    mocks.guardar.mockResolvedValueOnce({
      ok: false,
      error: "La factura cambió mientras trabajabas. Recarga y revisa los datos antes de volver a intentar.",
    });
    renderConMontos(MONTOS_PO);
    await abrir("DDP 64");
    await userEvent.click(within(region("DDP 64")).getAllByRole("button", { name: "Facturar" })[0]);
    await userEvent.click(within(await screen.findByTestId("previsualizacion")).getByRole("button", { name: "Editar ítems y precios" }));
    const terminar = lecturaPendiente();
    await userEvent.click(within(screen.getByTestId("editor-preorden")).getByRole("button", { name: GUARDAR }));
    const editor = screen.getByTestId("editor-preorden");
    expect((within(editor).getByRole("button", { name: GUARDAR }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(editor).getByRole("status").textContent).toContain("Releyendo la pre-orden…");
    expect(mocks.guardar).toHaveBeenCalledTimes(1);

    terminar([PO_I1_V4]);
    await screen.findByText("$162,40", { selector: '[data-testid="editor-total"]' });
    expect((within(screen.getByTestId("editor-preorden")).getByRole("button", { name: GUARDAR }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("si `leer` rechaza la promesa: avisa sin ruido en consola y los botones se reactivan", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.leer.mockRejectedValueOnce(new Error("red caída"));
    renderConMontos(MONTOS_PO);
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    await userEvent.click(within(seccion).getAllByRole("button", { name: "Facturar" })[0]);
    const previa = await screen.findByTestId("previsualizacion");
    await within(previa).findByText(/No se pudo leer/);
    await userEvent.click(within(previa).getByRole("button", { name: "Cancelar" }));
    // El contador de relecturas volvió a 0: «Facturar» no queda apagado.
    for (const b of within(seccion).getAllByRole("button", { name: "Facturar" })) {
      expect((b as HTMLButtonElement).disabled).toBe(false);
    }
    expect((screen.getByRole("button", { name: "Facturar todo (1 pre-orden)" }) as HTMLButtonElement).disabled).toBe(false);
    expect(consola).not.toHaveBeenCalled();
    consola.mockRestore();
  });
});

describe("EmbarquesClient · DTD-0000 no se factura (SDD-0731)", () => {
  const ENVIOS_COMODIN = [
    envio("r1"),
    envio("w1", { client_name: "Sin identificar", client_markbox: "DTD-0000" }),
  ];
  const DATOS_COMODIN: ContenedoresDeEmbarques = {
    contenedores: [
      { id: "c64", ref: "DTD-CONSOL-0002", containerNo: null, numeroDtd: 64, status: "zarpado", naviera: null, eta: null, createdAt: "2026-09-29T00:00:00Z" },
    ],
    porEmbarque: { r1: "c64", w1: "c64" },
    cajasPorEmbarque: { r1: 10, w1: 4 },
  };
  const MONTOS_COMODIN: MontosDeContenedores = {
    estado: "lista",
    porEmbarque: {
      r1: conDocumento("i1", "F-PO-1", 150.25, true),
      w1: conDocumento("i0", "F-PO-0", 50, true),
    },
  };

  it("con DTD-0000 y un cliente real, «Facturar todo» solo lista y emite al real", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS_COMODIN}
        adjuntos={undefined}
        contenedores={DATOS_COMODIN}
        facturacion={FACTURACION}
        montos={MONTOS_COMODIN}
      />,
    );
    await abrir("DDP 64");
    const seccion = within(region("DDP 64")).getByRole("region", { name: "Facturar DDP 64" });
    expect(within(seccion).queryByText("DTD-0000")).toBeNull();
    expect(within(seccion).queryByTestId("sin-preorden-DTD-0000")).toBeNull();
    expect(within(seccion).getByRole("button", { name: "Facturar todo (1 pre-orden)" })).toBeTruthy();

    await userEvent.click(within(seccion).getByRole("button", { name: "Facturar todo (1 pre-orden)" }));
    expect(mocks.leer).toHaveBeenCalledWith("c64", ["i1"]);
    const lista = await screen.findByTestId("facturar-todo");
    const tabla = within(lista).getByRole("table", { name: "Clientes pendientes" });
    expect(within(tabla).queryByText("DTD-0000")).toBeNull();
    expect(within(tabla).getByRole("row", { name: /Cliente Uno/ }).textContent).toContain("$150,25");

    await userEvent.click(within(lista).getByRole("button", { name: "Facturar 1 pre-orden" }));
    await userEvent.click(within(screen.getByTestId("ultimo-si")).getByRole("button", { name: "Sí, emitir" }));
    expect(mocks.accionPreordenes).toHaveBeenCalledTimes(1);
    expect(mocks.accionPreordenes).toHaveBeenCalledWith("c64", ["i1"], "Confirmado", { i1: "3" });
  });

  it("un contenedor donde solo hay DTD-0000 no ofrece «Facturar»", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={[ENVIOS_COMODIN[1]]}
        adjuntos={undefined}
        contenedores={{
          contenedores: DATOS_COMODIN.contenedores,
          porEmbarque: { w1: "c64" },
          cajasPorEmbarque: { w1: 4 },
        }}
        facturacion={FACTURACION}
        montos={{
          estado: "lista",
          porEmbarque: { w1: conDocumento("i0", "F-PO-0", 50, true) },
        }}
      />,
    );
    await abrir("DDP 64");
    expect(within(region("DDP 64")).queryByRole("region", { name: "Facturar DDP 64" })).toBeNull();
    expect(within(region("DDP 64")).queryByRole("button", { name: /Facturar todo/ })).toBeNull();
  });
});
