// @vitest-environment node
/**
 * SDD-0687 fase 5b · Las cifras de los mensajes que salen del sistema.
 *
 * Decisión de Sam (2026-12-01): «Todo a 1.234,50», también correos, WhatsApp,
 * Telegram y recordatorios. Aquí se miran los avisos al equipo (correo y
 * Telegram del estimado web y del packing list), el brief del CEO sin LLM y el
 * mensaje del presupuesto de agentes. Los textos de WhatsApp del estimado, del
 * cotizador de fletes, la invitación de referidos y las variables de correo de
 * la factura tienen sus pruebas en sus propios archivos.
 *
 * Cada caso usa cifras con miles y centavos: con `toFixed` o el `$` a mano
 * salían `1234.5`, `1234.50` o `1,234.50`; ninguna de esas formas puede volver.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const correos: { subject: string; html: string }[] = [];
const telegramas: string[] = [];

vi.mock("@/lib/studio/mail/send-email", () => ({
  sendEmail: vi.fn(async (_db: unknown, _t: string, input: { subject: string; html: string }) => {
    correos.push({ subject: input.subject, html: input.html });
    return { ok: true };
  }),
}));

vi.mock("@/lib/studio/alerts/dispatch-alert", () => ({
  dispatchAlert: vi.fn(
    async (_db: unknown, _t: string, _c: string, payload: { telegramText: string }) => {
      telegramas.push(payload.telegramText);
      return { canal: "telegram", intentados: 1, sent: 1, failed: 0 };
    },
  ),
  sendDiscordCategoryAlert: vi.fn(),
}));

vi.mock("@/lib/studio/new-client-notify", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/studio/new-client-notify")>();
  return { ...real, resolveAdminEntries: vi.fn(async () => []) };
});

import { notifyEstimadoLeadToAdmin } from "@/lib/studio/estimado-lead-notify";
import { notifyPackingListToAdmin } from "@/lib/studio/packing-list-notify";
import { generateBriefText, type CeoBriefKpis } from "@/lib/news/ceo-brief";
import { BudgetExceededError } from "@/lib/studio/agents/runtime/errors";

const db = {} as SupabaseClient;

/** Una cifra en el formato viejo: `1,234.5` o `1234.50` / `1234.5`. */
const FORMATO_VIEJO = /\d,\d{3}\.\d|\b\d{4,}\.\d/;

beforeEach(() => {
  correos.length = 0;
  telegramas.length = 0;
});

describe("aviso del estimado web (correo y Telegram al equipo)", () => {
  it("total, volumen y peso salen en formato venezolano", async () => {
    await notifyEstimadoLeadToAdmin(db, "t1", {
      prospectName: "Prospecto de prueba",
      prospectWhatsapp: "04121234567",
      prospectEmail: null,
      nota: null,
      calc: "lcl",
      origin: "Yiwu",
      destination: "Caracas",
      cbm: 12.3456,
      weightKg: 1500.5,
      totalUsd: 1234.5,
    });

    expect(correos.length).toBeGreaterThan(0);
    const { subject, html } = correos[0];
    expect(subject).toBe("Nuevo estimado web — Prospecto de prueba ($1.234,50)");
    expect(html).toContain("$1.234,50");
    expect(html).toContain("12,3456 m³ · 1.500,5 kg");
    expect(html).not.toMatch(FORMATO_VIEJO);

    expect(telegramas).toHaveLength(1);
    expect(telegramas[0]).toContain("Nuevo estimado web · $1.234,50");
    expect(telegramas[0]).toContain("12,3456 m³ · 1.500,5 kg");
    expect(telegramas[0]).not.toMatch(FORMATO_VIEJO);
  });
});

describe("aviso del packing list del proveedor (correo y Telegram al equipo)", () => {
  it("total declarado y cajas salen en formato venezolano", async () => {
    await notifyPackingListToAdmin(db, "t1", {
      folio: "DTD-PL-2026-0001",
      versionNo: 1,
      code: "DTD-0001-1-1",
      markbox: "DTD-0001",
      supplierCompany: "Proveedor de prueba",
      supplierContact: null,
      supplierEmail: null,
      supplierWechat: null,
      supplierPhone: null,
      currency: "USD",
      totalAmount: 12345.6,
      totalCtns: 1200,
    });

    const { html } = correos[0];
    expect(html).toContain("USD 12.345,60");
    expect(html).toContain(">1.200<");
    expect(html).not.toMatch(FORMATO_VIEJO);
    expect(telegramas[0]).toContain("Total: USD 12.345,60 · 1.200 cajas");
  });
});

describe("brief del CEO sin LLM (Telegram)", () => {
  const previa = process.env.ANTHROPIC_API_KEY;
  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });
  afterEach(() => {
    if (previa === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = previa;
  });

  it("gastos en dólares enteros con punto de miles y CBM con coma", async () => {
    const kpis: CeoBriefKpis = {
      tenant_id: "t1",
      date_iso: "2026-12-01",
      receipts_cn_count: 3,
      receipts_cn_cbm: 12.75,
      receipts_cn_incidents: 0,
      od_creada: 0,
      od_cargando: 0,
      od_lista: 1,
      od_en_ruta: 2,
      od_entregada: 3,
      od_cancelada: 0,
      expenses_total_usd: 1234.6,
      expenses_count: 4,
      incidents_open: 0,
    };
    const texto = await generateBriefText(kpis, null);
    expect(texto).toContain("• CN: 3 recepciones (12,75 CBM)");
    expect(texto).toContain("• Gastos: $1.235 (4 cargados)");
    expect(texto).not.toContain("$1235");
  });
});

describe("presupuesto de agentes excedido", () => {
  it("lo gastado con 4 decimales y el tope con 2, en formato venezolano", () => {
    const e = new BudgetExceededError(1234.56789, 1000);
    expect(e.message).toBe(
      "Presupuesto mensual excedido: $1.234,5679 / $1.000,00. El agent se pausó automáticamente.",
    );
  });
});
