// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as cobranzas from "@/app/studio/(app)/cobranzas/actions";
import * as facturacion from "@/app/studio/(app)/facturacion/actions";
import type { IntentoCobro } from "../cobro-manual-sesion";

const io = vi.hoisted(() => ({
  client: vi.fn(), edit: vi.fn(), view: vi.fn(), access: vi.fn(), post: vi.fn(), revalidate: vi.fn(),
}));
vi.mock("@/lib/db/server", () => ({ createClient: io.client }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => { throw new Error("Sin cliente administrador"); } }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditGate: io.edit, moduleViewDenial: io.view, getStudioAccess: io.access,
}));
vi.mock("@/lib/studio/collections-actions", () => ({
  postCollectionReceiptEntry: io.post,
  registerCollectionFor: () => { throw new Error("El escritor nominal no pertenece al candidato"); },
}));
vi.mock("next/cache", () => ({ revalidatePath: io.revalidate }));

const identidad = { actor: "actor-ficticio", tenant: "tenant-ficticio" };
const factura = { id: "7cda3b13-60f5-4a0f-ac61-acde7871b56c", codigo: "F-2026-0001" };
const intento: IntentoCobro = Object.freeze({
  clave: Object.freeze({ version: 1, id: "11111111-1111-4111-8111-111111111111" }),
  factura: Object.freeze(factura),
  datos: Object.freeze({
    monto: "10.25", unidad: "USD", cuenta: "14561642-c023-4cce-bc24-2392f6949f06",
    fecha: "2026-10-20", metodo: "transferencia", referencia: "PRUEBA", notas: null,
    pagador: "tercero", nombre: "Pagador sintético", relacion: "otro", licitud: true,
  }),
});
const base = {
  request_id: intento.clave.id, invoice_id: factura.id, invoice_code: factura.codigo,
  receipt_id: "5f455a16-ff69-4bfd-904c-52f8cd2af1a8", receipt_code: "R-2026-0001", receipt_state: "active",
};
const creado = {
  ...base, replayed: false, tenant_id: identidad.tenant, cash_account_id: intento.datos.cuenta,
  received_at: intento.datos.fecha, amount: 410, currency: "VES", fx_rate: 40, fully_paid: true, paid_amount: 410,
};
const aplicacion = [
  { modulo: "collections", registrar: cobranzas.registerCollection, lectura: cobranzas.getManualCollectionReceipt, saldo: cobranzas.getManualCollectionBalance },
  { modulo: "invoices", registrar: facturacion.registerPayment, lectura: facturacion.getManualCollectionReceipt, saldo: facturacion.getManualCollectionBalance },
];

function fixture() {
  const rpc = vi.fn();
  const respuesta = {
    id: factura.id, invoice_code: factura.codigo, currency: "VES",
    total_amount: 1000, paid_amount: 410, fx_rate: 40,
  };
  const consulta = {
    select: vi.fn(() => consulta), eq: vi.fn(() => consulta), is: vi.fn(() => consulta),
    maybeSingle: vi.fn(async () => ({ data: respuesta, error: null })),
  };
  const cliente = { from: vi.fn(() => consulta), rpc };
  io.client.mockResolvedValue(cliente);
  return { cliente, rpc, consulta };
}

beforeEach(() => {
  vi.resetAllMocks();
  io.edit.mockResolvedValue({ ok: true, userId: identidad.actor, tenantId: identidad.tenant });
  io.view.mockResolvedValue(null);
  io.access.mockResolvedValue({ userId: identidad.actor, tenantId: identidad.tenant });
});

describe.each(aplicacion)("Acción real de cobro · $modulo", ({ modulo, registrar, lectura, saldo }) => {
  it("conserva los bytes de la fecha capturada y postea el importe contable solo para el alta", async () => {
    const { cliente, rpc, consulta } = fixture();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T03:59:59.999Z"));
    io.edit.mockImplementationOnce(async () => {
      vi.setSystemTime(new Date("2026-10-21T04:00:00Z"));
      return { ok: true, userId: identidad.actor, tenantId: identidad.tenant };
    });
    rpc.mockResolvedValueOnce({ data: creado }).mockResolvedValueOnce({ data: { ...creado, replayed: true } });
    try {
      expect(await registrar(identidad, intento)).toEqual({ ...base, replayed: false });
      expect(await registrar(identidad, intento)).toEqual({ ...base, replayed: true });
    } finally {
      vi.useRealTimers();
    }
    expect(io.edit).toHaveBeenCalledWith(cliente, modulo);
    expect(consulta.eq).toHaveBeenCalledWith("tenant_id", identidad.tenant);
    expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[1]);
    expect(rpc).toHaveBeenCalledWith("registrar_cobro_manual_idempotente", expect.objectContaining({
      p_module: modulo, p_request_id: intento.clave.id, p_amount: 10.25, p_amount_unit: "USD",
      p_received_at: "2026-10-20", p_payer_name: "Pagador sintético", p_licit_declared: true,
    }));
    expect(io.post).toHaveBeenCalledExactlyOnceWith(cliente, {
      tenantId: identidad.tenant, receiptId: base.receipt_id, receiptCode: base.receipt_code,
      cashAccountId: intento.datos.cuenta, amount: 410, currency: "VES", fxRate: 40, entryDate: "2026-10-20",
    });
    expect(io.revalidate).toHaveBeenCalledWith("/studio/cobranzas");
    expect(io.revalidate).toHaveBeenCalledWith("/studio/facturacion/F-2026-0001");
  });

  it.each(["", null, "2026-02-30"])("rechaza la fecha inválida %j sin sustituirla ni llegar a SQL", async (fecha) => {
    const { cliente, rpc } = fixture();
    const alterado = { ...intento, datos: { ...intento.datos, fecha } } as IntentoCobro;
    expect(await registrar(identidad, alterado)).toMatchObject({ resultado: "rechazo" });
    expect(cliente.from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("aplica los guards y comprueba que la identidad sigue siendo la misma antes del dominio", async () => {
    const { cliente, rpc } = fixture();
    io.edit.mockResolvedValueOnce({ ok: false, denied: "Denegado" });
    io.view.mockResolvedValueOnce("Denegado");
    expect(await registrar(identidad, {} as IntentoCobro)).toEqual({ resultado: "rechazo", mensaje: "Denegado", error: "Denegado" });
    expect(await lectura(identidad, intento.clave, factura)).toBeNull();
    expect(await registrar({ ...identidad, actor: "otra-sesion" }, intento)).toEqual({ resultado: "incierto" });
    expect(io.view).toHaveBeenCalledWith(cliente, modulo);
    expect(cliente.from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("si una pestaña anterior alcanza esta acción, recibe un error en su contrato y no llega a SQL", async () => {
    const { cliente, rpc } = fixture();
    const desdePestanaAnterior = registrar as unknown as (id: string, p: { amount: number }) => Promise<unknown>;
    expect(await desdePestanaAnterior(factura.id, { amount: 10.25 })).toMatchObject({
      resultado: "incierto", error: expect.stringContaining("Recarga y revisa el historial"),
    });
    expect(cliente.from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(io.post).not.toHaveBeenCalled();
  });

  it("consulta la constancia por GET, lee saldo aparte y conserva denegación uniforme", async () => {
    const { rpc } = fixture();
    rpc.mockResolvedValueOnce({ data: { ...creado, receipt_state: "voided" } });
    expect(await lectura(identidad, intento.clave, factura)).toEqual({ ...base, receipt_state: "voided" });
    expect(await saldo(identidad, factura.id)).toEqual({ factura, saldo: 590, moneda: "VES", tasa: 40 });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("constancia_cobro_manual", {
      p_module: modulo, p_request_id: intento.clave.id, p_invoice_id: factura.id,
    }, { get: true });
    rpc.mockResolvedValueOnce({ error: { code: "42501", message: "PAYMENT_CONSTANCIA_UNAVAILABLE" } });
    expect(await lectura(identidad, intento.clave, factura)).toBeNull();
    rpc.mockResolvedValueOnce({ error: { code: "PGRST202", message: "Sin RPC en el catálogo" } });
    expect(await lectura(identidad, intento.clave, factura)).toBeNull();
    expect(await lectura({ ...identidad, tenant: "ajeno" }, intento.clave, factura)).toBeNull();
    expect(rpc.mock.calls.every(([nombre, , opciones]) => nombre === "constancia_cobro_manual" && opciones.get)).toBe(true);
    expect(io.post).not.toHaveBeenCalled();
    expect(io.revalidate).not.toHaveBeenCalled();
  });

  it.each([
    { error: { code: "PGRST202", message: "Sin RPC" } },
    { error: { code: "23505", message: "PAYMENT_REQUEST_CONFLICT" } },
    { data: { ...creado, invoice_code: "OTRA" } },
    { data: { ...creado, receipt_code: "INVALIDO" } },
  ])("mantiene incertidumbre ante fallo de catálogo, conflicto o vínculo inválido %#", async (respuesta) => {
    const { rpc } = fixture();
    rpc.mockResolvedValueOnce(respuesta);
    expect(await registrar(identidad, intento)).toEqual({ resultado: "incierto" });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(io.post).not.toHaveBeenCalled();
  });
});
