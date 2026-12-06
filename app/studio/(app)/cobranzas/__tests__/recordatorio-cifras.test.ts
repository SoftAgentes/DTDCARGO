// @vitest-environment node
/**
 * SDD-0687 fase 5b · El `total_usd` del correo `invoice_overdue` (recordatorio
 * de cobranza) lo lee el cliente: sale `1.234.567,89`, no `1234567.89`.
 *
 * Sin base de datos: la cola, el contexto y la selección se sustituyen por
 * dobles; lo que se mira es la variable que recibe `fireMailEvent`.
 */

import { describe, expect, it, vi } from "vitest";

const disparados: { event: string; vars: Record<string, string> }[] = [];

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditDenial: vi.fn(async () => null),
  moduleViewDenial: vi.fn(async () => null),
}));
vi.mock("@/lib/studio/mail/mail-rule-engine", () => ({
  fireMailEvent: vi.fn(async (_db: unknown, _t: string, e: { event: string; vars: Record<string, string> }) => {
    disparados.push({ event: e.event, vars: e.vars });
  }),
}));

const fila = {
  invoice: {
    id: "i1",
    tenant_id: "t1",
    invoice_code: "F-2026-0001",
    client_name: "Importadora de Prueba",
    client_markbox: "DTD-0001",
    due_date: "2026-11-01",
  },
  balance: 1234567.891,
  daysOverdue: 30,
};

vi.mock("@/lib/studio/payment-queries", () => ({ receivablesQueue: vi.fn(async () => [fila]) }));
vi.mock("@/lib/studio/collections/recordatorios-queries", () => ({
  contextoDeEnvio: vi.fn(async () => ({})),
}));
vi.mock("@/lib/studio/collections/recordatorios", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/studio/collections/recordatorios")>();
  return {
    ...real,
    seleccionarParaRecordatorio: vi.fn(() => ({ aEnviar: [fila] })),
    intersectarPedido: vi.fn((aEnviar: unknown[]) => aEnviar),
  };
});

import { enviarRecordatorios } from "../actions";

describe("enviarRecordatorios · cifras del correo", () => {
  it("el saldo sale en formato venezolano, sin símbolo (la plantilla lo pone)", async () => {
    const r = await enviarRecordatorios(["F-2026-0001"]);
    expect(r).toMatchObject({ ok: true, enviados: 1 });
    expect(disparados).toHaveLength(1);
    expect(disparados[0].event).toBe("invoice_overdue");
    expect(disparados[0].vars.total_usd).toBe("1.234.567,89");
    expect(disparados[0].vars.days_overdue).toBe("30");
  });
});
