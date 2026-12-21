// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PurchaseOrder } from "@/lib/studio/purchase-orders/types";
import type { Supplier } from "@/lib/studio/treasury/types";
import { listSuppliers } from "@/lib/studio/treasury/supplier-queries";
import OrdenesCompraPage from "../page";
import { PoDrawer } from "./PoDrawer";

const io = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  refresh: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
  orders: vi.fn(),
  accounts: vi.fn(),
  postingPending: vi.fn(),
  view: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: io.refresh }) }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ rpc: io.rpc, from: io.from }) }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  requireModuleView: async () => "accounting",
  capabilityDenial: async () => null,
  moduleEditDenial: async () => null,
  moduleViewDenial: io.view,
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: io.success, info: io.info }),
}));
vi.mock("@/lib/studio/purchase-orders/queries", () => ({
  listPurchaseOrders: io.orders,
  listPurchaseOrderItems: async () => [],
  purchaseOrderStats: async () => ({
    total: 1, totalCostUsd: 42,
    byStatus: { borrador: 0, confirmada: 0, recibida: 1, facturada: 0, cerrada: 0, cancelada: 0 },
  }),
}));
vi.mock("@/lib/studio/purchase-orders/posting-queries", () => ({ listPurchaseBillPostingStates: io.postingPending }));
vi.mock("@/lib/studio/prealertas/queries", () => ({
  listPrealertas: async () => [],
  listSuppliers: async () => [{
    id: "logistico", name: "Proveedor logístico", client_markbox: "DTD-0001", supplier_seq: 1,
  }],
}));
vi.mock("@/lib/studio/treasury/bill-queries", () => ({ listExpenseAccounts: io.accounts }));
vi.mock("@/lib/studio/treasury/supplier-queries", () => ({ listSuppliers: vi.fn() }));

const po: PurchaseOrder = {
  id: "4ba4a025-f859-4bb0-8d6a-2d877852fb1d",
  tenant_id: "tenant-prueba",
  purchase_order_code: "CA9001",
  client_markbox: "DTD-0001",
  supplier_id: "logistico",
  supplier_name: null,
  sales_order_id: null,
  status: "recibida",
  total_cost_usd: 42,
  bill_id: null,
  notes: null,
  created_at: "2026-12-01T20:00:00Z",
  updated_at: "2026-12-01T20:00:00Z",
  deleted_at: null,
};
const accounts = [{ id: "707210a2-2c98-45ed-9008-9e6ad928ce9a", code: "5.1", name: "Flete" }];
const financialSuppliers = [
  { id: "cf324e87-470e-4333-b054-de34621d5f2b", supplier_code: "PRV-0001", name: "Proveedor sintético" },
  { id: "37abf981-b954-4a1f-8bbd-d1cbbf9c6adf", supplier_code: "PRV-0002", name: "Proveedor sintético" },
];
const billId = "5bbb0b4d-79a4-4a74-968a-5881ee36f606";
const dueDate = "2026-12-15";
const submit = "Recibir y generar cuenta por pagar";

function response(result: "created" | "already_linked" = "created") {
  return { data: { purchase_order_id: po.id, bill_id: billId, bill_code: "CXP-2026-0042", result }, error: null };
}

const posted = { data: { purchase_order_id: po.id, bill_id: billId, outcome: "posted",
  entry_id: "6e89e389-be8d-4b76-a01a-955948d74aff", entry_code: "A-2026-0042" }, error: null };

function openDrawer(order = po) {
  const onClose = vi.fn();
  render(<PoDrawer
    po={order} items={[]} expenseAccounts={accounts} financialSuppliers={financialSuppliers}
    canCreatePayable supplierCnName="Proveedor logístico" onClose={onClose}
  />);
  return onClose;
}

function prepareForm() {
  fireEvent.click(screen.getByRole("button", { name: submit }));
  expect(screen.getByRole("button", { name: submit })).toBeDisabled();
  const supplier = screen.getByLabelText("Proveedor financiero");
  fireEvent.change(supplier, { target: { value: financialSuppliers[1].id } });
  fireEvent.change(screen.getByLabelText(/Vencimiento de la cuenta por pagar/), { target: { value: "15122026" } });
}

beforeEach(() => {
  vi.resetAllMocks();
  io.orders.mockResolvedValue([po]);
  io.view.mockResolvedValue(null);
  io.accounts.mockResolvedValue(accounts);
  io.postingPending.mockResolvedValue({});
  io.rpc.mockResolvedValue(posted);
  vi.mocked(listSuppliers).mockResolvedValue([
    ...financialSuppliers.map((supplier) => ({ ...supplier, deleted_at: null })),
    { id: "archivado", supplier_code: "PRV-0003", name: "Proveedor archivado", deleted_at: "2026-12-11" },
  ] as Supplier[]);
});

afterEach(() => {
  expect(io.from).not.toHaveBeenCalled();
  cleanup();
});

describe("recepción en Compras de Studio", () => {
  it("recorre la página y el cajón reales, y causa al elegir el PRV por código", async () => {
    io.rpc.mockResolvedValueOnce(response());
    const page = await OrdenesCompraPage();
    await act(async () => { render(page); });
    fireEvent.click(screen.getByText(po.purchase_order_code));
    const drawer = screen.getByRole("dialog");
    prepareForm();
    expect(listSuppliers).toHaveBeenCalledTimes(1);
    expect(within(drawer).getByText("Proveedor logístico", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /PRV-0001/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /PRV-0003|Proveedor logístico/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: submit }));

    await waitFor(() => expect(io.success).toHaveBeenCalledWith("Cuenta por pagar CXP-2026-0042 vinculada a CA9001."));
    expect(io.rpc).toHaveBeenNthCalledWith(1, "receive_purchase_order_and_create_bill", {
      p_order_id: po.id, p_supplier_id: financialSuppliers[1].id,
      p_expense_account_id: accounts[0].id, p_due_date: dueDate,
    });
    expect(io.rpc).toHaveBeenNthCalledWith(2, "post_purchase_order_bill", { p_order_id: po.id, p_bill_id: billId });
    expect(io.rpc).toHaveBeenCalledTimes(2);
    expect(io.refresh).toHaveBeenCalledTimes(1);
  });

  it("bloquea el cierre y las demás acciones mientras confirma la recepción", async () => {
    let settle!: (value: ReturnType<typeof response>) => void;
    io.rpc.mockReturnValueOnce(new Promise((resolve) => { settle = resolve; }));
    const close = openDrawer();
    prepareForm();
    fireEvent.click(screen.getByRole("button", { name: submit }));
    await waitFor(() => expect(io.rpc).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Volver" })).toBeDisabled();
    expect(screen.getByLabelText("Proveedor financiero")).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(close).not.toHaveBeenCalled();
    await act(async () => { settle(response("already_linked")); });
    await waitFor(() => expect(io.success).toHaveBeenCalledWith(
      "La compra CA9001 ya tiene la cuenta por pagar CXP-2026-0042 vinculada.",
    ));
  });

  it("avisa que el legado requiere revisión y deja la recepción sin acción", async () => {
    io.rpc.mockResolvedValueOnce({ data: null, error: { code: "23514", message: "PO_BILL_LEGACY_REVIEW" } });
    openDrawer();
    prepareForm();
    fireEvent.click(screen.getByRole("button", { name: submit }));
    const warning = await screen.findByRole("alert");
    expect(warning).toHaveTextContent("Revisión de legado");
    await waitFor(() => expect(warning).toHaveFocus());
    expect(await screen.findByRole("button", { name: submit })).toBeDisabled();
    expect(io.success).not.toHaveBeenCalled();
  });

  it("muestra la revisión de legado al abrir una orden facturada sin vínculo", () => {
    openDrawer({ ...po, status: "facturada", bill_id: null });
    expect(screen.getByText("Revisión de legado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: submit })).not.toBeInTheDocument();
    expect(io.rpc).not.toHaveBeenCalled();
  });

  it("conserva el payload tras un recibo incierto y reconoce el vínculo al reintentar", async () => {
    io.rpc.mockResolvedValueOnce({ data: { bill_code: "CXP-2026-0042" }, error: null });
    io.rpc.mockResolvedValueOnce(response("already_linked"));
    openDrawer();
    prepareForm();
    fireEvent.click(screen.getByRole("button", { name: submit }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Recepción sin confirmar");
    expect(io.rpc).toHaveBeenCalledTimes(1);
    expect(io.success).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Proveedor financiero")).toBeDisabled();
    expect(screen.getByLabelText(/Vencimiento de la cuenta por pagar/)).toHaveValue("15/12/2026");
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar recepción" }));
    await waitFor(() => expect(io.success).toHaveBeenCalledTimes(1));
    expect(io.rpc.mock.calls).toEqual([io.rpc.mock.calls[0], io.rpc.mock.calls[0],
      ["post_purchase_order_bill", { p_order_id: po.id, p_bill_id: billId }]]);
  });

  it("permite omitir el vencimiento, pero bloquea fechas incompletas o imposibles", async () => {
    io.rpc.mockResolvedValueOnce(response());
    openDrawer();
    prepareForm();
    const due = screen.getByRole("textbox", { name: "Vencimiento de la cuenta por pagar (opcional)" });
    const receive = screen.getByRole("button", { name: submit });
    fireEvent.change(due, { target: { value: "15" } });
    expect(receive).toBeDisabled();
    fireEvent.change(due, { target: { value: "31022026" } });
    fireEvent.blur(due);
    expect(receive).toBeDisabled();
    expect(due).toHaveAttribute("aria-invalid", "true");
    expect(io.rpc).not.toHaveBeenCalled();
    fireEvent.change(due, { target: { value: "" } });
    expect(receive).toBeEnabled();
    fireEvent.click(receive);
    await waitFor(() => expect(io.rpc).toHaveBeenCalledWith("receive_purchase_order_and_create_bill", {
      p_order_id: po.id, p_supplier_id: financialSuppliers[1].id,
      p_expense_account_id: accounts[0].id, p_due_date: null,
    }));
  });

  it("distingue la CxP confirmada con causación pendiente y permite reintentar solo el asiento", async () => {
    io.rpc.mockResolvedValueOnce(response()).mockRejectedValueOnce(new Error("conexión cerrada"));
    openDrawer();
    prepareForm();
    fireEvent.click(screen.getByRole("button", { name: submit }));
    await waitFor(() => expect(io.info).toHaveBeenCalledWith(expect.stringContaining("Causación pendiente")));
    expect(io.success).not.toHaveBeenCalled();

    cleanup();
    io.orders.mockResolvedValue([{ ...po, bill_id: billId, status: "facturada" }]);
    io.postingPending.mockResolvedValue({ [billId]: "pending" });
    const page = await OrdenesCompraPage();
    await act(async () => { render(page); });
    fireEvent.click(screen.getByRole("button", { name: /Facturadas/ }));
    fireEvent.click(screen.getByText(po.purchase_order_code));
    expect(screen.getByText("Causación pendiente")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: submit })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar causación" }));
    await waitFor(() => expect(io.success).toHaveBeenCalledWith("Asiento A-2026-0042 confirmado."));
    expect(io.rpc.mock.calls.slice(1)).toEqual(Array.from({ length: 2 }, () => ["post_purchase_order_bill", {
      p_order_id: po.id, p_bill_id: billId,
    }]));

    cleanup();
    io.postingPending.mockResolvedValue({ [billId]: "linked" });
    const refreshed = await OrdenesCompraPage();
    await act(async () => { render(refreshed); });
    fireEvent.click(screen.getByRole("button", { name: /Facturadas/ }));
    fireEvent.click(screen.getByText(po.purchase_order_code));
    expect(screen.getByText("Asiento de causación")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar causación" })).not.toBeInTheDocument();
  });

  it("mantiene visible el detalle cuando el catálogo de Tesorería falla", async () => {
    vi.mocked(listSuppliers).mockRejectedValueOnce(new Error("catálogo interrumpido"));
    const page = await OrdenesCompraPage();
    await act(async () => { render(page); });
    fireEvent.click(screen.getByText(po.purchase_order_code));
    fireEvent.click(screen.getByRole("button", { name: submit }));
    expect(screen.getByText("No pudimos cargar los proveedores financieros. Actualiza la página.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: submit })).toBeDisabled();
    expect(io.rpc).not.toHaveBeenCalled();
  });

  it.each([
    { elegible: true, permiso: true, enlace: true },
    { elegible: false, permiso: true, enlace: false },
    { elegible: true, permiso: false, enlace: false },
  ])("permite seguir solo CxP de origen nuevo con vista de Tesorería (%j)", async ({ elegible, permiso, enlace }) => {
    io.orders.mockResolvedValue([{ ...po, bill_id: billId, bill_origin_ready: elegible, status: "facturada" }]);
    io.view.mockResolvedValue(permiso ? null : "Sin acceso");
    const page = await OrdenesCompraPage();
    await act(async () => { render(page); });
    fireEvent.click(screen.getByRole("button", { name: /Facturadas/ }));
    fireEvent.click(screen.getByText(po.purchase_order_code));
    expect(io.view).toHaveBeenCalledWith(expect.anything(), "treasury");
    const link = screen.queryByRole("link", { name: "Ver pagos previos en Tesorería" });
    if (enlace) expect(link).toHaveAttribute("href", `/studio/tesoreria?tab=previos&cxp=${billId}`);
    else expect(link).not.toBeInTheDocument();
  });

  it("muestra la revisión de un asiento incoherente sin ofrecer causarlo de nuevo", async () => {
    io.orders.mockResolvedValue([{ ...po, bill_id: billId, status: "facturada" }]);
    io.postingPending.mockResolvedValue({ [billId]: "review" });
    const page = await OrdenesCompraPage();
    await act(async () => { render(page); });
    fireEvent.click(screen.getByRole("button", { name: /Facturadas/ }));
    fireEvent.click(screen.getByText(po.purchase_order_code));
    expect(screen.getByText("Requiere revisión")).toBeInTheDocument();
    expect(screen.queryByText("Vinculado")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar causación" })).not.toBeInTheDocument();
  });
});
